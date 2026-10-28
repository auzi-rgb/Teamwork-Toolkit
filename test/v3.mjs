// End-to-end API test. Usage: PORT=3113 DB_FILE=<temp.db> node server.js, then BASE=http://localhost:3113 node test/v3.mjs
const B = process.env.BASE || 'http://localhost:3113';
const mk = () => { let c = ''; return async (p, body) => { const r = await fetch(B + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie: c }, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) c = sc.split(';')[0]; return { s: r.status, j: await r.json().catch(() => ({})) }; }; };
let fails = 0;
const ok = (n, c) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', n); };
const lik = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, f(i + 1)]));
const rank = (o) => { const g = {}; for (let k = 1; k <= 5; k++) g[k] = o; return g; };

const sup = mk();
let r = await sup('/api/signup', { name: 'Sam Sup', email: 'sam@x.gov', password: 'password1', mode: 'create', teamName: 'Streets' });
const code = r.j.user.inviteCode;
r = await mk()('/api/signup', { name: 'Dup', email: 'SAM@x.gov', password: 'password1', mode: 'create', teamName: 'Orphan' });
ok('duplicate email gives 409', r.s === 409);

r = await sup('/api/members', { name: 'Ann', email: 'ann@x.gov', password: '' });
ok('create account with generated password', r.s === 200 && r.j.password.length === 10);
const annPw = r.j.password, annId = r.j.member.id;
r = await sup('/api/members', { name: 'Bob', email: 'bob@x.gov', password: 'bobpass99' });
ok('create account with chosen password', r.s === 200 && r.j.password === 'bobpass99');
const bobId = r.j.member.id;
r = await sup('/api/members', { name: 'Bad', email: 'notanemail', password: '' });
ok('invalid email rejected', r.s === 400);

const ann = mk();
r = await ann('/api/login', { email: 'ann@x.gov', password: annPw });
ok('new member logs in with email, must change password', r.s === 200 && r.j.user.mustChange === true);
r = await ann('/api/password', { current: 'nope', password: 'newpass123' });
ok('wrong current password rejected', r.s === 400);
await ann('/api/password', { current: annPw, password: 'newpass123' });
r = await ann('/api/me');
ok('password changed, flag cleared', r.j.user.mustChange === false);
r = await ann('/api/members', { name: 'x', email: 'x@x.gov' });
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
await bob('/api/login', { email: 'bob@x.gov', password: 'bobpass99' });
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
r = await mk()('/api/login', { email: 'ann@x.gov', password: 'newpass123' });
ok('old password no longer works', r.s === 401);
const ann2 = mk();
r = await ann2('/api/login', { email: 'ann@x.gov', password: pw2 });
ok('temporary password works and must be changed', r.s === 200 && r.j.user.mustChange === true);
r = await sup('/api/members/99999/reset', {});
ok('reset unknown person is 404', r.s === 404);

const other = mk();
await other('/api/signup', { name: 'Other', email: 'o@x.gov', password: 'password1', mode: 'create', teamName: 'Other' });
r = await other(`/api/members/${annId}/reset`, {});
ok("cannot reset another team's member", r.s === 404);
r = await other(`/api/team/member/${annId}`);
ok("cannot view another team's member", r.s === 404);

await sup('/api/settings', { allowSignup: false });
r = await mk()('/api/signup', { name: 'J', email: 'j@x.gov', password: 'password1', mode: 'join', code });
ok('sign-up off blocks joining', r.s === 403);
r = await sup('/api/settings', { allowSignup: true, regenerateCode: true });
ok('invite code regenerated', r.j.inviteCode !== code);
r = await mk()('/api/signup', { name: 'J', email: 'j@x.gov', password: 'password1', mode: 'join', code });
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

for (const f of ['/img/teamwork_banner.jpg', '/img/the-ideal-team-the-pawn.jpg', '/img/overcoming-the-5-team-dysfunctions_5-elements.png', '/style.css']) {
  const x = await fetch(B + f);
  ok(`static ${f} (${x.headers.get('content-type')})`, x.status === 200);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
