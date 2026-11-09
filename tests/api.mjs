// End-to-end API test against a running server and a SQL Server database.
// Usage: AUTH_ATTEMPTS=1000 pnpm dev (or start), then BASE=http://localhost:3200 node tests/api.mjs
// It creates its own teams (random email domain) so it can be re-run against the same database.
const B = process.env.BASE || 'http://localhost:3113';
const mk = () => {
  const jar = new Map();
  return async (p, body) => {
    const cookie = [...jar].map(([k, v]) => k + '=' + v).join('; ');
    const r = await fetch(B + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
    for (const sc of r.headers.getSetCookie()) {
      const [kv] = sc.split(';'); const i = kv.indexOf('=');
      const k = kv.slice(0, i), v = kv.slice(i + 1);
      if (v) jar.set(k, v); else jar.delete(k);
    }
    return { s: r.status, j: await r.json().catch(() => ({})) };
  };
};
const D = 'r' + Date.now().toString(36) + '.test';
let fails = 0;
const ok = (n, c) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', n); };
const lik = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, f(i + 1)]));
const rank = (o) => { const g = {}; for (let k = 1; k <= 5; k++) g[k] = o; return g; };

const sup = mk();
let r = await sup('/api/signup', { name: 'Sam Sup', email: 'sam@' + D, password: 'password1', mode: 'create', teamName: 'Streets' });
const code = r.j.user.inviteCode;
r = await mk()('/api/signup', { name: 'Dup', email: 'SAM@' + D, password: 'password1', mode: 'create', teamName: 'Orphan' });
ok('duplicate email gives 409', r.s === 409);

r = await sup('/api/members', { name: 'Ann', email: 'ann@' + D, password: '' });
ok('create account with generated password', r.s === 200 && r.j.password.length === 10);
const annPw = r.j.password, annId = r.j.member.id;
r = await sup('/api/members', { name: 'Bob', email: 'bob@' + D, password: 'bobpass99' });
ok('create account with chosen password', r.s === 200 && r.j.password === 'bobpass99');
const bobId = r.j.member.id;
r = await sup('/api/members', { name: 'Bad', email: 'notanemail', password: '' });
ok('invalid email rejected', r.s === 400);

const ann = mk();
r = await ann('/api/login', { email: 'ann@' + D, password: annPw });
ok('new member logs in with email, must change password', r.s === 200 && r.j.user.mustChange === true);
r = await ann('/api/password', { current: 'nope', password: 'newpass123' });
ok('wrong current password rejected', r.s === 400);
await ann('/api/password', { current: annPw, password: 'newpass123' });
r = await ann('/api/me');
ok('password changed, flag cleared', r.j.user.mustChange === false);
r = await ann('/api/members', { name: 'x', email: 'x@' + D });
ok('member cannot create accounts', r.s === 403);
r = await ann('/api/team');
ok('member cannot read team', r.s === 403);
r = await ann('/api/settings');
ok('member cannot read settings', r.s === 403);

r = await ann('/api/learn');
ok('member sees all 15 modules, exercises unlocked', r.j.modules.length === 15 && r.j.modules.filter((m) => m.kind === 'exercise').every((m) => !m.locked && m.sections.length));
ok('books overview served', r.j.books.books.length === 3 && r.j.books.books.every((b) => b.cover));
r = await ann('/api/learn/trust/complete', {});
ok('member can mark a lesson done', r.s === 200);

r = await ann('/api/assessments/dysfunctions', { answers: lik(15, (q) => (q % 5 === 0 ? 1 : 3)) });
ok('member submits', r.s === 200);
await ann('/api/assessments/teamplayer', { answers: lik(18, (q) => (q <= 6 ? 1 : 3)) });
await ann('/api/assessments/appreciation', { answers: rank({ A: 5, B: 4, C: 3, D: 2, E: 1 }) });
const bob = mk();
await bob('/api/login', { email: 'bob@' + D, password: 'bobpass99' });
await bob('/api/assessments/dysfunctions', { answers: lik(15, () => 2) });
await bob('/api/assessments/appreciation', { answers: rank({ A: 1, B: 2, C: 3, D: 4, E: 5 }) });

r = await sup('/api/assessments/dysfunctions', { answers: lik(15, () => 3) });
ok('supervisor gated until lessons done', r.s === 403);
r = await sup('/api/settings', { gateEnabled: false });
ok('gate can be turned off in settings', r.j.gateEnabled === false);
r = await sup('/api/assessments/dysfunctions', { answers: lik(15, () => 3) });
ok('supervisor ungated after setting', r.s === 200);

r = await sup('/api/team');
ok('team list has 3 people', r.j.members.length === 3);
const a = r.j.members.find((m) => m.name === 'Ann'), b = r.j.members.find((m) => m.name === 'Bob');
ok('activity: last sign-in, assessments, lessons', a.lastLogin > 0 && a.assessments.teamplayer > 0 && a.lessonsDone === 1);
ok('shows who has not done what', b.assessments.teamplayer === null && b.assessments.dysfunctions > 0);

r = await sup('/api/team/report');
const t = r.j.tests;
ok('dysfunctions combined across 3 people', t.dysfunctions.responded === 3 && t.dysfunctions.dimensions.length === 5);
console.log('   ', t.dysfunctions.dimensions.map((d) => `${d.name} ${d.average}`).join(' | '));
ok('high and low statements', t.dysfunctions.highPoints.length === 3 && t.dysfunctions.lowPoints.length === 3);
ok('team player summary names flagged person', t.teamplayer.summary.some((s) => s.includes('Ann')));
ok('appreciation summary and people', t.appreciation.responded === 2 && t.appreciation.people.length === 2 && t.appreciation.languages.length === 5);
console.log('   ', t.appreciation.summary[0]);
r = await sup(`/api/team/member/${annId}`);
ok('member detail has results and focus areas', Object.keys(r.j.results).length === 3 && r.j.focus.length > 0);

r = await sup(`/api/members/${annId}/reset`, {});
ok('reset returns a temporary password', r.s === 200 && r.j.password.length === 10);
const pw2 = r.j.password;
r = await ann('/api/me');
ok('reset signs the member out', r.j.user === null);
r = await mk()('/api/login', { email: 'ann@' + D, password: 'newpass123' });
ok('old password no longer works', r.s === 401);
const ann2 = mk();
r = await ann2('/api/login', { email: 'ann@' + D, password: pw2 });
ok('temporary password works and must be changed', r.s === 200 && r.j.user.mustChange === true);
r = await sup('/api/members/99999/reset', {});
ok('reset unknown person is 404', r.s === 404);

const other = mk();
await other('/api/signup', { name: 'Other', email: 'o@' + D, password: 'password1', mode: 'create', teamName: 'Other' });
r = await other(`/api/members/${annId}/reset`, {});
ok("cannot reset another team's member", r.s === 404);
r = await other(`/api/team/member/${annId}`);
ok("cannot view another team's member", r.s === 404);

await sup('/api/settings', { allowSignup: false });
r = await mk()('/api/signup', { name: 'J', email: 'j@' + D, password: 'password1', mode: 'join', code });
ok('sign-up off blocks joining', r.s === 403);
r = await sup('/api/settings', { allowSignup: true, regenerateCode: true });
ok('invite code regenerated', r.j.inviteCode !== code);
r = await mk()('/api/signup', { name: 'J', email: 'j@' + D, password: 'password1', mode: 'join', code });
ok('old invite code rejected', r.s === 400);
r = await sup('/api/settings', { teamName: 'Streets Dept' });
ok('rename team', r.j.teamName === 'Streets Dept');

await sup('/api/plan', { modules: ['trust', 'ex-histories'] });
r = await ann2('/api/plan');
ok('member reads agenda', r.j.plan.length === 2);

r = await sup(`/api/members/${bobId}/remove`, {});
ok('remove member', r.s === 200);
r = await sup('/api/team');
ok('team now has 2', r.j.members.length === 2);
r = await sup(`/api/members/${r.j.members.find((m) => m.role === 'manager').id}/remove`, {});
ok('cannot remove the supervisor', r.s === 400);

for (const f of ['/img/teamwork_banner.jpg', '/img/the-ideal-team-the-pawn.jpg', '/img/overcoming-the-5-team-dysfunctions_5-elements.png']) {
  const x = await fetch(B + f);
  ok(`static ${f} (${x.headers.get('content-type')})`, x.status === 200);
}
// ---- site administrator (optional) ----
// Needs an administrator account (scripts/create-admin.mjs) with a TEMPORARY password:
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node tests/api.mjs
// WARNING: this signs in as that administrator and changes the account's password, so use a throwaway admin, not the real one.
// It also switches the site-wide "supervisor sign-up" setting off and back ON, and edits and resets page text (the first lesson's
// title and the first Five Dysfunctions question). On a database with real settings or edits that can overwrite them, so run it
// against a development database, or check those settings afterwards.
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  const adm = mk();
  r = await adm('/api/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  ok('admin signs in with the temporary password, has no team, must change it', r.s === 200 && r.j.user.role === 'admin' && r.j.user.mustChange === true && r.j.user.team === '');
  const adminId = r.j.user.id;
  await adm('/api/password', { current: process.env.ADMIN_PASSWORD, password: 'adminpass99' });
  r = await adm('/api/me');
  ok('admin changed password, flag cleared, still admin', r.j.user.mustChange === false && r.j.user.role === 'admin');
  r = await adm('/api/learn');
  ok('admin has no team: team pages refused', r.s === 403);
  ok('supervisor cannot use the admin API', (await sup('/api/admin/users')).s === 403);
  ok('signed-out visitor cannot use the admin API', (await mk()('/api/admin/users')).s === 401);

  r = await adm('/api/admin/users', { role: 'manager', name: 'Pat Sup', email: 'pat@' + D, teamName: 'Admin Made' });
  ok('admin creates a supervisor with a new team', r.s === 200 && r.j.password.length === 10);
  const patPw = r.j.password;
  ok('duplicate email gives 409', (await adm('/api/admin/users', { role: 'manager', name: 'Pat', email: 'PAT@' + D, teamName: 'x' })).s === 409);
  ok('a supervisor needs a team name', (await adm('/api/admin/users', { role: 'manager', name: 'No Team', email: 'nt@' + D })).s === 400);
  ok('admins cannot be created from the page', (await adm('/api/admin/users', { role: 'admin', name: 'Eve', email: 'eve@' + D, password: 'password1' })).s === 400);
  const pat = mk();
  r = await pat('/api/login', { email: 'pat@' + D, password: patPw });
  ok('new supervisor must choose a password, and has the team', r.s === 200 && r.j.user.role === 'manager' && r.j.user.mustChange === true && r.j.user.team === 'Admin Made');
  // The supervisor the admin made can invite their own people with their team's invite code.
  await pat('/api/password', { current: patPw, password: 'patpass99' });
  r = await pat('/api/me');
  const patCode = r.j.user.inviteCode;
  ok('the new supervisor has their own team invite code', typeof patCode === 'string' && patCode.length === 8);
  r = await adm('/api/admin/users');
  const teamId = r.j.teams.find((t) => t.name === 'Admin Made').id;
  ok('admin sees every user and team', r.j.users.some((u) => u.role === 'admin') && r.j.users.length >= 4 && r.j.teams.length >= 2);

  r = await adm('/api/admin/users', { role: 'member', name: 'Quinn', email: 'quinn@' + D, teamId });
  ok('admin creates a standard user on that team', r.s === 200);
  const quinnId = r.j.user.id;
  ok('a standard user needs a team', (await adm('/api/admin/users', { role: 'member', name: 'Lost', email: 'lost@' + D })).s === 400);
  const quinn = mk();
  r = await quinn('/api/login', { email: 'quinn@' + D, password: (await adm(`/api/admin/users/${quinnId}/reset`, {})).j.password });
  ok('admin resets a password; the person signs in and must change it', r.s === 200 && r.j.user.role === 'member' && r.j.user.mustChange === true);
  await quinn('/api/password', { current: 'x', password: 'quinnpass1' });
  r = await quinn('/api/me');
  ok('wrong current password did not change anything', r.j.user.mustChange === true);
  ok('standard user cannot use the admin API', (await quinn('/api/admin/settings')).s === 403);
  ok('admin cannot reset their own password here', (await adm(`/api/admin/users/${adminId}/reset`, {})).s === 400);

  // site setting: public supervisor sign-up
  r = await adm('/api/admin/settings', { supervisorSignup: false });
  ok('admin switches supervisor sign-up off', r.s === 200 && r.j.supervisorSignup === false);
  ok('the login page is told', (await mk()('/api/me')).j.signup.supervisor === false);
  ok('public supervisor sign-up is refused', (await mk()('/api/signup', { name: 'Late', email: 'late@' + D, password: 'password1', mode: 'create', teamName: 'Late' })).s === 403);
  ok('joining a team with an invite code still works', (await mk()('/api/signup', { name: 'Joiner', email: 'join@' + D, password: 'password1', mode: 'join', code: patCode })).s === 200);
  await adm('/api/admin/settings', { supervisorSignup: true });
  ok('switched back on: supervisor sign-up allowed again', (await mk()('/api/signup', { name: 'Back', email: 'back@' + D, password: 'password1', mode: 'create', teamName: 'Back' })).s === 200);

  // page text
  const member = mk();
  const mpw = (await adm(`/api/admin/users/${quinnId}/reset`, {})).j.password;
  await member('/api/login', { email: 'quinn@' + D, password: mpw });
  await member('/api/password', { current: mpw, password: 'quinnpass2' });
  r = await adm('/api/admin/content');
  const docs = r.j.docs;
  ok('admin lists the editable pages', r.s === 200 && docs.some((d) => d.key === 'books') && docs.some((d) => d.key.startsWith('module:')) && docs.some((d) => d.key === 'test:dysfunctions'));
  const modKey = docs.find((d) => d.key.startsWith('module:') && d.group === 'Lessons').key, modId = modKey.slice(7);
  r = await adm(`/api/admin/content/doc?key=${encodeURIComponent(modKey)}`);
  ok('editable fields are text only (no ids, keys or image files)', r.j.fields.length > 3 && r.j.fields.every((f) => !/(^|\.)(id|key|src|img|cover)$/.test(f.path)));
  const origTitle = r.j.fields.find((f) => f.path === 'title').value;
  r = await adm('/api/admin/content/doc', { key: modKey, set: { title: 'Edited by test' } });
  ok('admin edits a lesson title', r.s === 200 && r.j.fields.find((f) => f.path === 'title').edited === true);
  ok('the editor gets the whole page with the edit applied, to draw it as people see it', r.j.content.title === 'Edited by test' && Array.isArray(r.j.content.sections) && r.j.content.id === modId);
  r = await member('/api/learn');
  ok('the edited title shows to people', r.j.modules.find((m) => m.id === modId).title === 'Edited by test');
  ok('the lesson id and structure are unchanged', r.j.modules.find((m) => m.id === modId).sections.length > 0);
  r = await adm('/api/admin/content/doc', { key: modKey, set: {}, reset: ['title'] });
  ok('reset restores the original title', r.j.fields.find((f) => f.path === 'title').value === origTitle && (await member('/api/learn')).j.modules.find((m) => m.id === modId).title === origTitle);

  r = await adm('/api/admin/content/doc?key=test:dysfunctions');
  const origQ = r.j.fields.find((f) => f.path === 'questions.0').value;
  await adm('/api/admin/content/doc', { key: 'test:dysfunctions', set: { 'questions.0': 'Edited question for the test.' } });
  r = await member('/api/assessments');
  const dys = r.j.assessments.find((a) => a.key === 'dysfunctions');
  ok('an edited question shows in the assessment', dys.questions[0] === 'Edited question for the test.' && dys.questions.length === 15);
  r = await member('/api/assessments/dysfunctions', { answers: lik(15, () => 2) });
  ok('the edited assessment still scores', r.s === 200 && r.j.result.dimensions.length === 5);
  await adm('/api/admin/content/doc', { key: 'test:dysfunctions', set: {}, reset: ['questions.0'] });
  ok('question restored', (await member('/api/assessments')).j.assessments.find((a) => a.key === 'dysfunctions').questions[0] === origQ);

  ok('ids are not editable', (await adm('/api/admin/content/doc', { key: modKey, set: { id: 'hacked' } })).s === 400);
  ok('image files are not editable', (await adm('/api/admin/content/doc', { key: 'books', set: { 'books.0.cover': '/x.png' } })).s === 400);
  ok('empty text is refused', (await adm('/api/admin/content/doc', { key: modKey, set: { title: '  ' } })).s === 400);
  ok('unknown page gives 404', (await adm('/api/admin/content/doc?key=module:nope')).s === 404);
  ok('supervisor cannot edit page text', (await sup('/api/admin/content/doc', { key: modKey, set: { title: 'x' } })).s === 403);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
