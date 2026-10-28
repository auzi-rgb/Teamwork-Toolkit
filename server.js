// Teamwork assessment web app. No dependencies: Node 22+ (node:sqlite, node:http, node:crypto).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { MODULES, BOOKS } = require('./content');
const { ASSESSMENTS, validate, score, focusAreas, LANGUAGES } = require('./assessments');

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'teamwork.db');
const PUBLIC = path.join(__dirname, 'public');
const SESSION_DAYS = 14;

const db = new DatabaseSync(DB_FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, invite_code TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id),
    name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, pw_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('member','manager'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS responses (
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
    test TEXT NOT NULL, answers TEXT NOT NULL, result TEXT NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS progress (
    user_id INTEGER NOT NULL REFERENCES users(id), module TEXT NOT NULL, completed_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, module)
  );
  CREATE TABLE IF NOT EXISTS team_plan (
    team_id INTEGER NOT NULL REFERENCES teams(id), module TEXT NOT NULL, position INTEGER NOT NULL,
    PRIMARY KEY (team_id, module)
  );
  CREATE INDEX IF NOT EXISTS responses_user_test ON responses(user_id, test, created_at);
`);

function addColumn(table, col, def) {
  if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}
addColumn('users', 'last_login', 'INTEGER');
addColumn('users', 'login_count', 'INTEGER NOT NULL DEFAULT 0');
addColumn('users', 'must_change', 'INTEGER NOT NULL DEFAULT 0');
addColumn('users', 'created_at', 'INTEGER');
addColumn('teams', 'allow_signup', 'INTEGER NOT NULL DEFAULT 1');
addColumn('teams', 'gate_enabled', 'INTEGER NOT NULL DEFAULT 1');

// ---------- helpers ----------

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}

function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const got = crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64);
  return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex'));
}

function tempPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(10), (b) => chars[b % chars.length]).join('');
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(token, maxAge) {
  return `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

const USER_SELECT = `SELECT u.id, u.name, u.email, u.role, u.team_id, u.must_change, t.name AS team_name, t.invite_code,
  t.allow_signup, t.gate_enabled FROM users u JOIN teams t ON t.id = u.team_id`;

function currentUser(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  return db.prepare(`${USER_SELECT} JOIN sessions s ON s.user_id = u.id WHERE s.token = ? AND s.expires_at > ?`).get(token, Date.now());
}

function userById(id) {
  return db.prepare(`${USER_SELECT} WHERE u.id = ?`).get(id);
}

function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(token, userId, Date.now() + SESSION_DAYS * 86400000);
  db.prepare('UPDATE users SET last_login = ?, login_count = login_count + 1 WHERE id = ?').run(Date.now(), userId);
  res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DAYS * 86400));
}

// crude per-IP throttle on auth endpoints: 10 attempts / 15 min (AUTH_ATTEMPTS overrides, used by the tests)
const MAX_AUTH_ATTEMPTS = Number(process.env.AUTH_ATTEMPTS) || 10;
const attempts = new Map();
function throttle(req) {
  const ip = req.socket.remoteAddress;
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60000);
  if (list.length >= MAX_AUTH_ATTEMPTS) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
  list.push(now);
  attempts.set(ip, list);
}

function latestResponses(userIds) {
  if (!userIds.length) return [];
  const marks = userIds.map(() => '?').join(',');
  return db.prepare(`
    SELECT r.user_id, r.test, r.answers, r.result, r.created_at FROM responses r
    WHERE r.user_id IN (${marks}) AND r.id = (
      SELECT MAX(id) FROM responses WHERE user_id = r.user_id AND test = r.test)`)
    .all(...userIds).map((r) => ({ ...r, answers: JSON.parse(r.answers), result: JSON.parse(r.result) }));
}

function inviteCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, team: u.team_name, mustChange: !!u.must_change,
    inviteCode: u.role === 'manager' ? u.invite_code : undefined };
}

function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function needUser(user) { if (!user) throw new HttpError(401, 'Please sign in.'); }
function needManager(user) {
  needUser(user);
  if (user.role !== 'manager') throw new HttpError(403, 'Only the supervisor can do that.');
}

function teamMember(user, id) {
  const m = db.prepare('SELECT id, name, email, role FROM users WHERE id = ? AND team_id = ?').get(Number(id), user.team_id);
  if (!m) throw new HttpError(404, 'That person is not on your team.');
  return m;
}

// Supervisors finish every lesson before the assessments and exercises unlock (unless turned off in Settings).
// Team members are never gated: they can open the whole class but are not required to finish it.
function gateFor(user) {
  const lessons = MODULES.filter((m) => m.kind !== 'exercise').map((m) => m.id);
  const done = new Set(db.prepare('SELECT module FROM progress WHERE user_id = ?').all(user.id).map((r) => r.module));
  const finished = lessons.filter((id) => done.has(id)).length;
  const applies = user.role === 'manager' && user.gate_enabled;
  return { locked: applies && finished < lessons.length, done: finished, total: lessons.length };
}

// ---------- team views ----------

function memberList(user) {
  const users = db.prepare('SELECT id, name, email, role, last_login, login_count, must_change FROM users WHERE team_id = ? ORDER BY role DESC, name').all(user.team_id);
  const rows = latestResponses(users.map((u) => u.id));
  const lessons = MODULES.filter((m) => m.kind !== 'exercise').map((m) => m.id);
  const prog = db.prepare(`SELECT user_id, module FROM progress WHERE user_id IN (${users.map(() => '?').join(',')})`).all(...users.map((u) => u.id));
  return users.map((u) => ({
    id: u.id, name: u.name, email: u.email, role: u.role, lastLogin: u.last_login, loginCount: u.login_count, mustChange: !!u.must_change,
    assessments: Object.fromEntries(Object.keys(ASSESSMENTS).map((k) => [k, (rows.find((r) => r.user_id === u.id && r.test === k) || {}).created_at || null])),
    lessonsDone: prog.filter((p) => p.user_id === u.id && lessons.includes(p.module)).length, lessonsTotal: lessons.length,
  }));
}

const round1 = (n) => Math.round(n * 10) / 10;

// Combine everyone's latest answers into one report per assessment: combined scores, high and low points,
// and for the appreciation assessment a language summary.
function teamReport(user) {
  const users = db.prepare('SELECT id, name, role FROM users WHERE team_id = ? ORDER BY name').all(user.team_id);
  const rows = latestResponses(users.map((u) => u.id));
  const nameOf = (id) => users.find((u) => u.id === id).name;
  const tests = {};

  for (const [key, test] of Object.entries(ASSESSMENTS)) {
    const mine = rows.filter((r) => r.test === key);
    const n = mine.length;
    const entry = { key, title: test.title, scope: test.scope, responded: n, teamSize: users.length };
    if (!n) { tests[key] = entry; continue; }

    if (test.type === 'likert') {
      entry.dimensions = test.dimensions.map((d) => {
        const per = mine.map((r) => r.result.dimensions.find((x) => x.key === d.key));
        const avg = round1(per.reduce((s, x) => s + x.score, 0) / n);
        const status = test.band(avg);
        const counts = { strong: 0, watch: 0, work: 0 };
        per.forEach((x) => { counts[x.status]++; });
        return { key: d.key, name: d.name, average: avg, max: test.max, status, counts, meaning: d.meaning,
          advice: status === 'strong' ? [] : d.advice, learn: key === 'dysfunctions' ? d.key : 'developing' };
      });
      // statement-level high and low points
      const stmts = test.questions.map((text, i) => ({
        number: i + 1, text, average: round1(mine.reduce((s, r) => s + r.answers[i + 1], 0) / n),
      }));
      const sorted = [...stmts].sort((a, b) => a.average - b.average);
      entry.lowPoints = sorted.slice(0, 3);
      entry.highPoints = sorted.slice(-3).reverse();
      const byScore = [...entry.dimensions].sort((a, b) => a.average / a.max - b.average / b.max);
      entry.people = mine.map((r) => ({ id: r.user_id, name: nameOf(r.user_id), dimensions: r.result.dimensions }));
      entry.weakest = byScore[0].name; entry.strongest = byScore[byScore.length - 1].name;
      entry.summary = [
        `Strongest area: ${entry.strongest} (${byScore[byScore.length - 1].average} of ${test.max}).`,
        `Area to work on first: ${entry.weakest} (${byScore[0].average} of ${test.max}).`,
      ];
      if (key === 'teamplayer') {
        const flagged = mine.filter((r) => r.result.dimensions.some((d) => d.status === 'work')).map((r) => nameOf(r.user_id));
        if (flagged.length) entry.summary.push(`Worth a one-on-one conversation: ${flagged.join(', ')} (at least one virtue scored in the needs-work range).`);
      }
    } else {
      const prim = {}, blind = {}, points = {};
      test.letters.forEach((l) => { prim[l] = 0; blind[l] = 0; points[l] = 0; });
      mine.forEach((r) => {
        prim[r.result.primary]++; blind[r.result.blindSpot]++;
        r.result.languages.forEach((l) => { points[l.key] += l.score; });
      });
      entry.languages = test.letters.map((l) => ({ key: l, name: LANGUAGES[l].name, how: LANGUAGES[l].how,
        primaryCount: prim[l], blindSpotCount: blind[l], averagePoints: round1(points[l] / n), max: 25 }))
        .sort((a, b) => b.averagePoints - a.averagePoints);
      entry.people = mine.map((r) => ({ id: r.user_id, name: nameOf(r.user_id), primary: r.result.primary, primaryName: LANGUAGES[r.result.primary].name,
        secondary: r.result.languages[1].name, blindSpot: LANGUAGES[r.result.blindSpot].name, how: LANGUAGES[r.result.primary].how }));
      const top = entry.languages[0], low = entry.languages[entry.languages.length - 1];
      entry.summary = [
        `The team as a whole values ${top.name} most (${top.averagePoints} of 25 on average) and ${low.name} least (${low.averagePoints} of 25).`,
        `${top.primaryCount} of ${n} ${n === 1 ? 'person has' : 'people have'} ${top.name} as their primary language.`,
        `Because the team's lowest-valued language is ${low.name}, supervisors who lean on ${top.name} should still ask individuals how they like to be appreciated.`,
      ];
    }
    tests[key] = entry;
  }
  return { tests };
}

function memberDetail(user, id) {
  const m = teamMember(user, id);
  const rows = latestResponses([m.id]);
  const byTest = Object.fromEntries(rows.map((r) => [r.test, r.result]));
  return { member: m, results: Object.fromEntries(rows.map((r) => [r.test, { ...r.result, completedAt: r.created_at }])), focus: focusAreas(byTest) };
}

// ---------- routes ----------

function checkNewUser(name, email, password) {
  if (!name) throw new HttpError(400, 'Please enter a name.');
  if (!validEmail(email)) throw new HttpError(400, 'Please enter a valid email.');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'An account with that email already exists.');
}

function newMember(teamId, name, email, password, role, mustChange) {
  checkNewUser(name, email, password);
  return Number(db.prepare('INSERT INTO users (team_id, name, email, pw_hash, role, must_change, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(teamId, name, email, hashPassword(password), role, mustChange ? 1 : 0, Date.now()).lastInsertRowid);
}

const routes = {
  'POST /api/signup': (req, res, body) => {
    throttle(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    let teamId, role;
    if (body.mode === 'create') {
      const teamName = String(body.teamName || '').trim();
      if (!teamName) throw new HttpError(400, 'Please enter a team name.');
      checkNewUser(name, email, password);
      teamId = Number(db.prepare('INSERT INTO teams (name, invite_code) VALUES (?, ?)').run(teamName, inviteCode()).lastInsertRowid);
      role = 'manager';
    } else {
      const team = db.prepare('SELECT id, allow_signup FROM teams WHERE invite_code = ?').get(String(body.code || '').trim().toUpperCase());
      if (!team) throw new HttpError(400, 'That invite code was not found.');
      if (!team.allow_signup) throw new HttpError(403, 'This team is not accepting new sign-ups. Ask your supervisor to create your account.');
      teamId = team.id;
      role = 'member';
    }
    const id = newMember(teamId, name, email, password, role, false);
    startSession(res, id);
    return { user: publicUser(userById(id)) };
  },

  'POST /api/login': (req, res, body) => {
    throttle(req);
    const row = db.prepare('SELECT id, pw_hash FROM users WHERE email = ?').get(String(body.email || '').trim().toLowerCase());
    if (!row || !checkPassword(String(body.password || ''), row.pw_hash)) throw new HttpError(401, 'Incorrect email or password.');
    startSession(res, row.id);
    return { user: publicUser(userById(row.id)) };
  },

  'POST /api/logout': (req, res) => {
    const token = parseCookies(req).sid;
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    return { ok: true };
  },

  'POST /api/password': (req, res, body, user) => {
    needUser(user);
    throttle(req);
    const row = db.prepare('SELECT pw_hash FROM users WHERE id = ?').get(user.id);
    if (!checkPassword(String(body.current || ''), row.pw_hash)) throw new HttpError(400, 'Your current password is not correct.');
    const next = String(body.password || '');
    if (next.length < 8) throw new HttpError(400, 'New password must be at least 8 characters.');
    db.prepare('UPDATE users SET pw_hash = ?, must_change = 0 WHERE id = ?').run(hashPassword(next), user.id);
    return { ok: true };
  },

  'GET /api/me': (req, res, body, user) => ({ user: user ? publicUser(user) : null }),

  'GET /api/assessments': (req, res, body, user) => {
    needUser(user);
    const done = Object.fromEntries(latestResponses([user.id]).map((r) => [r.test, r.created_at]));
    const gate = gateFor(user);
    // A locked supervisor gets titles only, not the questions.
    const view = (a) => gate.locked
      ? { key: a.key, title: a.title, blurb: a.blurb, scope: a.scope, type: a.type, locked: true, completedAt: done[a.key] || null }
      : { ...a, band: undefined, completedAt: done[a.key] || null };
    return { gate, assessments: Object.values(ASSESSMENTS).map(view) };
  },

  'GET /api/learn': (req, res, body, user) => {
    needUser(user);
    const done = new Set(db.prepare('SELECT module FROM progress WHERE user_id = ?').all(user.id).map((r) => r.module));
    const gate = gateFor(user);
    return { gate, books: BOOKS, modules: MODULES.map((m) => (gate.locked && m.kind === 'exercise'
      ? { ...m, sections: [], locked: true, completed: false }
      : { ...m, completed: done.has(m.id) })) };
  },

  'GET /api/plan': (req, res, body, user) => {
    needUser(user);
    return { plan: planFor(user.team_id) };
  },

  'POST /api/plan': (req, res, body, user) => {
    needManager(user);
    const ids = Array.isArray(body.modules) ? body.modules.map(String) : [];
    if (ids.some((id) => !MODULES.some((m) => m.id === id))) throw new HttpError(400, 'Unknown lesson in agenda.');
    db.prepare('DELETE FROM team_plan WHERE team_id = ?').run(user.team_id);
    const ins = db.prepare('INSERT INTO team_plan (team_id, module, position) VALUES (?, ?, ?)');
    [...new Set(ids)].forEach((id, i) => ins.run(user.team_id, id, i));
    return { plan: planFor(user.team_id) };
  },

  'GET /api/results': (req, res, body, user) => {
    needUser(user);
    const rows = latestResponses([user.id]);
    const results = Object.fromEntries(rows.map((r) => [r.test, { ...r.result, completedAt: r.created_at }]));
    return { results, focus: focusAreas(Object.fromEntries(rows.map((r) => [r.test, r.result]))) };
  },

  // supervisor only
  'GET /api/team': (req, res, body, user) => { needManager(user); return { members: memberList(user) }; },
  'GET /api/team/report': (req, res, body, user) => { needManager(user); return teamReport(user); },

  'POST /api/members': (req, res, body, user) => {
    needManager(user);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim() || tempPassword();
    const id = newMember(user.team_id, name, email, password, 'member', true);
    return { member: { id, name, email }, password };
  },

  'GET /api/settings': (req, res, body, user) => {
    needManager(user);
    return settingsFor(user.id);
  },

  'POST /api/settings': (req, res, body, user) => {
    needManager(user);
    if (typeof body.teamName === 'string') {
      const name = body.teamName.trim();
      if (!name) throw new HttpError(400, 'Team name cannot be empty.');
      db.prepare('UPDATE teams SET name = ? WHERE id = ?').run(name, user.team_id);
    }
    if (typeof body.allowSignup === 'boolean') db.prepare('UPDATE teams SET allow_signup = ? WHERE id = ?').run(body.allowSignup ? 1 : 0, user.team_id);
    if (typeof body.gateEnabled === 'boolean') db.prepare('UPDATE teams SET gate_enabled = ? WHERE id = ?').run(body.gateEnabled ? 1 : 0, user.team_id);
    if (body.regenerateCode === true) db.prepare('UPDATE teams SET invite_code = ? WHERE id = ?').run(inviteCode(), user.team_id);
    return settingsFor(user.id);
  },
};

function settingsFor(userId) {
  const u = userById(userId);
  return { teamName: u.team_name, inviteCode: u.invite_code, allowSignup: !!u.allow_signup, gateEnabled: !!u.gate_enabled };
}

function planFor(teamId) {
  return db.prepare('SELECT module FROM team_plan WHERE team_id = ? ORDER BY position').all(teamId).map((r) => r.module);
}

function markModule(user, id, complete) {
  needUser(user);
  if (!MODULES.some((m) => m.id === id)) throw new HttpError(404, 'Unknown lesson.');
  if (gateFor(user).locked && MODULES.find((m) => m.id === id).kind === 'exercise') throw new HttpError(403, 'Finish all of the lessons first.');
  if (complete) {
    db.prepare('INSERT OR REPLACE INTO progress (user_id, module, completed_at) VALUES (?, ?, ?)').run(user.id, id, Date.now());
  } else {
    db.prepare('DELETE FROM progress WHERE user_id = ? AND module = ?').run(user.id, id);
  }
  return { ok: true };
}

function submit(req, res, body, user, key) {
  needUser(user);
  const test = ASSESSMENTS[key];
  if (!test) throw new HttpError(404, 'Unknown assessment.');
  if (gateFor(user).locked) throw new HttpError(403, 'Finish all of the lessons first. The assessments unlock after that.');
  const problem = validate(test, body.answers);
  if (problem) throw new HttpError(400, problem);
  const result = score(test, body.answers);
  db.prepare('INSERT INTO responses (user_id, test, answers, result, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(user.id, key, JSON.stringify(body.answers), JSON.stringify(result), Date.now());
  return { result };
}

// routes with a path parameter: [method, pattern, handler(req, res, body, user, ...captures)]
const dynamic = [
  ['POST', /^\/api\/assessments\/(\w+)$/, (req, res, body, user, key) => submit(req, res, body, user, key)],
  ['POST', /^\/api\/learn\/(\w+)\/(complete|reset)$/, (req, res, body, user, id, act) => markModule(user, id, act === 'complete')],
  ['GET', /^\/api\/team\/member\/(\d+)$/, (req, res, body, user, id) => { needManager(user); return memberDetail(user, id); }],
  ['POST', /^\/api\/members\/(\d+)\/reset$/, (req, res, body, user, id) => {
    needManager(user);
    const m = teamMember(user, id);
    if (m.role === 'manager') throw new HttpError(400, 'Use Change password for your own account.');
    const password = String(body.password || '').trim() || tempPassword();
    if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
    db.prepare('UPDATE users SET pw_hash = ?, must_change = 1 WHERE id = ?').run(hashPassword(password), m.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(m.id);
    return { member: m, password };
  }],
  ['POST', /^\/api\/members\/(\d+)\/remove$/, (req, res, body, user, id) => {
    needManager(user);
    const m = teamMember(user, id);
    if (m.role === 'manager') throw new HttpError(400, 'You cannot remove a supervisor account.');
    for (const t of ['sessions', 'responses', 'progress']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(m.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(m.id);
    return { ok: true };
  }],
];

// ---------- server ----------

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) { reject(new HttpError(413, 'Request too large.')); req.destroy(); } });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new HttpError(400, 'Invalid JSON.')); }
    });
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'");
  try {
    if (url.pathname.startsWith('/api/')) {
      const user = currentUser(req);
      if (req.method === 'POST' && !(req.headers['content-type'] || '').startsWith('application/json')) {
        throw new HttpError(415, 'JSON required.');
      }
      const body = req.method === 'POST' ? await readBody(req) : {};
      for (const [method, re, fn] of dynamic) {
        const m = req.method === method && url.pathname.match(re);
        if (m) return sendJson(res, 200, fn(req, res, body, user, ...m.slice(1)));
      }
      const handler = routes[`${req.method} ${url.pathname}`];
      if (!handler) throw new HttpError(404, 'Not found.');
      return sendJson(res, 200, handler(req, res, body, user));
    }
    // static files
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const file = path.resolve(PUBLIC, rel);
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    if (e instanceof HttpError) return sendJson(res, e.status, { error: e.message });
    console.error(e);
    sendJson(res, 500, { error: 'Something went wrong.' });
  }
});

server.listen(PORT, () => console.log(`Teamwork app running at http://localhost:${PORT}`));
