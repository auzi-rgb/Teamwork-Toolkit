// Teamwork Toolkit front end. Plain DOM, no build step. All text goes through textContent, so user input is never parsed as HTML.
const app = document.getElementById('app');
const state = { user: null, modules: null, books: null, plan: [], assessments: null, gate: { locked: false, done: 0, total: 0 } };
let retaking = null;

// ---------- helpers ----------

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}

async function api(path, body) {
  const res = await fetch('/api' + path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && state.user && path !== '/password') { state.user = null; route(); }
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

const STATUS_LABEL = { strong: 'Strength', watch: 'Watch', work: 'Needs work' };
const chip = (status) => h('span', { class: `chip ${status}` }, STATUS_LABEL[status] || status);
const isSup = () => state.user.role === 'manager';
const fmtDate = (t) => new Date(t).toLocaleDateString();
const fmtWhen = (t) => (t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');
const LANG = { A: 'Words of Affirmation', B: 'Acts of Service', C: 'Gifts', D: 'Quality Time', E: 'Physical Touch' };

async function loadShared() {
  const [m, p, a] = await Promise.all([api('/learn'), api('/plan'), api('/assessments')]);
  state.modules = m.modules; state.books = m.books; state.plan = p.plan; state.assessments = a.assessments; state.gate = m.gate;
}

const modById = (id) => state.modules.find((m) => m.id === id);
const lessonsOnly = () => state.modules.filter((m) => m.kind !== 'exercise');
const testTitle = (key) => (state.assessments.find((a) => a.key === key) || {}).title || key;

function barRow(name, score, max, status, extra) {
  return h('div', { class: 'dim' },
    h('div', { class: 'row' }, h('b', null, name), h('span', null, `${score} / ${max} `, chip(status))),
    h('div', { class: `bar ${status}`, role: 'img', 'aria-label': `${name}: ${score} of ${max}` },
      h('i', { style: `width:${Math.round((score / max) * 100)}%` })),
    extra);
}

function progressBar(done, total, status = 'strong') {
  return h('div', { class: `bar ${status}`, role: 'img', 'aria-label': `${done} of ${total}` }, h('i', { style: `width:${total ? Math.round((done / total) * 100) : 0}%` }));
}

// ---------- layout ----------

function shell(active, ...content) {
  const links = isSup()
    ? [['#/', 'Home'], ['#/overview', 'Overview'], ['#/learn', 'Learn'], ['#/assess', 'Assessments'], ['#/team', 'My team'], ['#/agenda', 'Build agenda'], ['#/settings', 'Settings']]
    : [['#/overview', 'Overview'], ['#/', 'Home'], ['#/learn', 'Class'], ['#/results', 'My results']];
  return h('div', { class: 'layout' },
    h('aside', { class: 'side' },
      h('a', { class: 'brand', href: isSup() ? '#/' : '#/overview' }, h('small', null, 'Attributes of a Team'), 'TEAMWORK'),
      h('div', { class: 'who' }, state.user.name, h('br'), isSup() ? `Supervisor, ${state.user.team}` : `Team: ${state.user.team}`),
      h('nav', { 'aria-label': 'Main' }, links.map(([href, label]) => h('a', { href, class: active === href ? 'on' : '' }, label))),
      h('div', { class: 'spacer' }),
      h('nav', null, h('a', { href: '#/account', class: active === '#/account' ? 'on' : '' }, 'Change password')),
      h('button', { class: 'secondary', onclick: async () => { await api('/logout', {}); state.user = null; state.modules = null; route(); } }, 'Sign out')),
    h('main', { class: 'content' }, h('div', { class: 'wrap' }, content)));
}

function lockBanner(what) {
  const g = state.gate;
  return h('div', { class: 'card' }, h('h3', null, `Finish the lessons to unlock ${what}`),
    h('p', null, `Review all of the material first so you understand it. You have finished ${g.done} of ${g.total} lessons.`),
    progressBar(g.done, g.total, 'watch'),
    h('p', { style: 'margin-top:12px' }, h('a', { class: 'btn', href: '#/learn' }, g.done ? 'Continue the lessons' : 'Start the lessons')));
}

// ---------- auth ----------

function authView() {
  let mode = 'login', joinMode = 'create', error = '';
  const draw = () => {
    const f = {};
    const field = (key, label, type = 'text', extra = {}) => [h('label', { for: key }, label), (f[key] = h('input', { id: key, type, required: true, ...extra }))];
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault();
      try {
        const v = (k) => (f[k] ? f[k].value : undefined);
        const out = mode === 'login'
          ? await api('/login', { email: v('email'), password: v('password') })
          : await api('/signup', { name: v('name'), email: v('email'), password: v('password'), mode: joinMode, teamName: v('teamName'), code: v('code') });
        state.user = out.user; await loadShared(); location.hash = out.user.role === 'manager' ? '#/' : '#/overview'; route();
      } catch (err) { error = err.message; draw(); }
    } },
      mode === 'signup' && field('name', 'Your name', 'text', { autocomplete: 'name' }),
      field('email', 'Email (this is your user name)', 'email', { autocomplete: 'email' }),
      field('password', 'Password', 'password', { autocomplete: mode === 'login' ? 'current-password' : 'new-password', minlength: mode === 'signup' ? 8 : 0 }),
      mode === 'signup' && h('div', { class: 'tabs', style: 'margin-top:14px' },
        h('button', { type: 'button', class: joinMode === 'create' ? '' : 'secondary', onclick: () => { joinMode = 'create'; draw(); } }, "I'm a supervisor"),
        h('button', { type: 'button', class: joinMode === 'join' ? '' : 'secondary', onclick: () => { joinMode = 'join'; draw(); } }, "I'm on a team")),
      mode === 'signup' && joinMode === 'create' && field('teamName', 'Team name'),
      mode === 'signup' && joinMode === 'join' && [field('code', 'Team invite code from your supervisor'), h('p', { class: 'note' }, 'Or ask your supervisor to create your account for you.')],
      error && h('div', { class: 'error', role: 'alert' }, error),
      h('p', null, h('button', { type: 'submit', style: 'margin-top:16px;width:100%' }, mode === 'login' ? 'Sign in' : 'Create account')));
    app.replaceChildren(h('div', { class: 'wrap auth' },
      banner('TEAMWORK', 'Attributes of a Team'),
      h('p', { class: 'muted', style: 'margin-top:12px' }, 'Humble, Hungry and Smart. Appreciation. The Five Dysfunctions. Learn the tools, assess your team, and plan what to work on.'),
      h('div', { class: 'card' },
        h('div', { class: 'tabs' },
          h('button', { class: mode === 'login' ? '' : 'secondary', onclick: () => { mode = 'login'; error = ''; draw(); } }, 'Sign in'),
          h('button', { class: mode === 'signup' ? '' : 'secondary', onclick: () => { mode = 'signup'; error = ''; draw(); } }, 'Create account')),
        form)));
  };
  draw();
}

function accountView(forced) {
  const msg = h('div', { role: 'status' });
  const f = {};
  const inp = (key, label, auto) => [h('label', { for: key }, label), (f[key] = h('input', { id: key, type: 'password', required: true, autocomplete: auto, minlength: key === 'next' ? 8 : 0 }))];
  const form = h('form', { onsubmit: async (e) => {
    e.preventDefault();
    try {
      await api('/password', { current: f.cur.value, password: f.next.value });
      state.user.mustChange = false;
      if (forced) { location.hash = isSup() ? '#/' : '#/overview'; route(); return; }
      msg.replaceChildren(h('div', { class: 'chip strong' }, 'Password changed.')); form.reset();
    } catch (err) { msg.replaceChildren(h('div', { class: 'error', role: 'alert' }, err.message)); }
  } }, inp('cur', 'Current password', 'current-password'), inp('next', 'New password (at least 8 characters)', 'new-password'),
    h('p', null, h('button', { type: 'submit', style: 'margin-top:12px' }, 'Change password')), msg);
  const card = h('div', { class: 'card', style: 'max-width:440px' }, h('h1', null, forced ? 'Choose a new password' : 'Change password'),
    forced && h('p', { class: 'muted' }, 'Your supervisor gave you a temporary password. Please choose your own before continuing.'), form);
  return forced ? h('div', { class: 'wrap auth' }, card) : shell('#/account', card);
}

// Page title bar in the style of the guide: red band, white Tahoma text, banner photo above.
function banner(title, kicker) {
  return h('div', { class: 'banner' }, h('img', { src: '/img/teamwork_banner.jpg', alt: '' }),
    h('div', { class: 'bar-title' }, kicker && h('small', null, kicker), h('h1', null, title)));
}

// ---------- overview (three books) ----------

function overviewView() {
  const b = state.books;
  return shell('#/overview',
    banner('Overview', 'Teamwork'),
    h('p', null, b.intro),
    h('div', { class: 'grid', style: 'margin:16px 0' }, b.books.map((bk) => {
      const first = bk.lessons[0];
      return h('div', { class: 'card book' },
        h('img', { class: 'cover', src: bk.cover, alt: `Cover of ${bk.title}` }),
        h('div', { class: 'muted' }, `${bk.part}: ${bk.subtitle}`),
        h('h3', null, bk.title),
        h('div', { class: 'note' }, `by ${bk.author}`),
        h('p', { style: 'margin-top:8px' }, bk.summary),
        h('a', { href: `#/learn/${first}` }, 'Start this part'));
    })),
    h('div', { class: 'card' }, h('h3', null, 'How they fit together'), h('p', null, b.together)));
}

// ---------- home ----------

function statusTags(a) {
  return Object.keys(a).map((k) => h('span', { class: `tag ${a[k] ? 'done' : ''}`, title: testTitle(k) }, `${{ dysfunctions: 'Dysfunctions', teamplayer: 'Team player', appreciation: 'Appreciation' }[k]}: ${a[k] ? 'done' : 'not yet'}`));
}

async function homeView() {
  if (!isSup()) return memberHome();
  const { members } = await api('/team');
  const lessons = lessonsOnly(), exercises = state.modules.filter((m) => m.kind === 'exercise');
  const done = lessons.filter((m) => m.completed), left = lessons.filter((m) => !m.completed);
  const exDone = exercises.filter((m) => m.completed).length;
  const finished = left.length === 0;
  const state_ = finished ? 'Finished' : done.length ? 'In progress' : 'Not started';
  const signed = members.filter((m) => m.lastLogin).length;

  const learning = h('div', { class: 'card' },
    h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, 'Your learning'), h('span', { class: `chip ${finished ? 'strong' : done.length ? 'watch' : 'todo'}` }, state_)),
    h('div', { class: 'stat', style: 'margin:12px 0' },
      h('div', null, h('div', { class: 'big' }, `${done.length}/${lessons.length}`), h('div', { class: 'muted' }, 'lessons finished')),
      h('div', null, h('div', { class: 'big' }, left.length), h('div', { class: 'muted' }, 'lessons left')),
      h('div', null, h('div', { class: 'big' }, `${exDone}/${exercises.length}`), h('div', { class: 'muted' }, 'exercises done'))),
    progressBar(done.length, lessons.length, finished ? 'strong' : 'watch'),
    finished
      ? h('p', { style: 'margin-top:12px' }, 'You have finished all of the lessons. The assessments and exercises are unlocked.')
      : h('div', { style: 'margin-top:12px' }, h('b', null, 'Still to go'), h('ul', null, left.map((m) => h('li', null, h('a', { href: `#/learn/${m.id}` }, m.title))))),
    h('a', { class: 'btn', href: finished ? '#/team' : `#/learn/${(left[0] || {}).id || ''}` }, finished ? 'Review your team' : done.length ? 'Continue learning' : 'Start learning'));

  const team = h('div', { class: 'card' },
    h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, 'Your team'), h('span', { class: 'muted' }, `${signed} of ${members.length} have signed in`)),
    h('p', { class: 'note' }, 'Invite code: ', h('b', { class: 'invite', style: 'font-size:1rem' }, state.user.inviteCode), '. You can also create accounts for people in Settings.'),
    h('div', { style: 'overflow-x:auto' }, h('table', null,
      h('thead', null, h('tr', null, ['Person', 'Last sign-in', 'Class', 'Assessments'].map((x) => h('th', null, x)))),
      h('tbody', null, members.map((m) => h('tr', null,
        h('td', null, m.role === 'manager' ? h('b', null, `${m.name} (you)`) : h('a', { href: `#/team/${m.id}` }, m.name), h('div', { class: 'note' }, m.email)),
        h('td', null, fmtWhen(m.lastLogin), m.mustChange && h('div', { class: 'note' }, 'Has not changed temporary password')),
        h('td', null, `${m.lessonsDone}/${m.lessonsTotal} lessons`),
        h('td', null, statusTags(m.assessments))))))));

  return shell('#/', banner(`Welcome, ${state.user.name.split(' ')[0]}`, 'Teamwork Toolkit'), learning, team,
    h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', null, h('h3', { style: 'margin:0' }, 'Team agenda'),
      h('div', { class: 'muted' }, `${state.plan.length} lesson${state.plan.length === 1 ? '' : 's'} and exercises chosen to go over with the team.`)),
      h('a', { class: 'btn secondary', href: '#/agenda' }, 'Build agenda'))));
}

function memberHome() {
  const left = state.assessments.filter((a) => !a.completedAt).length;
  const lessons = lessonsOnly(), done = lessons.filter((m) => m.completed).length;
  const rec = state.plan.map(modById).filter(Boolean);
  return shell('#/', banner(`Welcome, ${state.user.name.split(' ')[0]}`, 'Teamwork Toolkit'),
    h('h2', null, 'Your assessments'),
    h('p', { class: 'muted' }, left ? `${3 - left} of 3 finished. Select an assessment to take it.` : 'You have finished all three assessments. Thank you. Your supervisor can see your results.'),
    h('div', { class: 'grid' }, state.assessments.map((a) => h('a', { href: `#/assess/${a.key}`, class: 'card', style: 'text-decoration:none;color:inherit;display:block' },
      h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, a.title), a.completedAt ? h('span', { class: 'chip strong' }, 'Finished') : h('span', { class: 'chip todo' }, 'Not taken')),
      h('p', { class: 'muted', style: 'margin:8px 0 0' }, a.blurb),
      h('p', { class: 'note', style: 'margin:8px 0 0' }, a.completedAt ? `Finished ${fmtDate(a.completedAt)}. Select to see your results.` : 'Select to start.')))),
    rec.length ? h('div', { class: 'card' }, h('h3', null, 'Recommended by your supervisor'),
      h('ul', null, rec.map((m) => h('li', null, h('a', { href: `#/learn/${m.id}` }, m.title), m.completed && ' (done)')))) : null,
    h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', null, h('h3', { style: 'margin:0' }, 'The class (optional)'),
      h('div', { class: 'muted' }, `You have access to the same lessons and exercises as your supervisor. ${done} of ${lessons.length} lessons finished. There is no deadline.`)),
      h('a', { class: 'btn secondary', href: '#/learn' }, 'Open the class'))));
}

// ---------- learn ----------

function lessonList() {
  const mods = state.modules;
  const parts = [...new Set(mods.map((m) => m.part))];
  const rec = !isSup() ? state.plan.map(modById).filter(Boolean) : [];
  const card = (m) => h('a', { href: `#/learn/${m.id}`, class: 'card', style: 'display:block;text-decoration:none;color:inherit' },
    h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, m.title),
      h('span', null, m.kind === 'exercise' && h('span', { class: 'chip todo' }, m.locked ? 'Exercise (locked) ' : 'Exercise '), ' ',
        state.plan.includes(m.id) && h('span', { class: 'chip watch' }, isSup() ? 'On agenda ' : 'Recommended '), ' ',
        m.completed ? h('span', { class: 'chip strong' }, 'Done') : h('span', { class: 'muted' }, `${m.minutes} min`))),
    h('p', { class: 'muted', style: 'margin:6px 0 0' }, m.summary));
  return shell('#/learn', h('h1', null, isSup() ? 'Learn' : 'The class'),
    isSup() && state.gate.locked && lockBanner('the assessments and exercises'),
    !isSup() && h('p', { class: 'muted' }, 'The same lessons and exercises your supervisor works through. Read what helps; nothing here is required.'),
    rec.length ? h('div', null, h('h2', null, 'Recommended by your supervisor'), rec.map(card)) : null,
    parts.map((part) => h('div', null, h('h2', null, part), mods.filter((m) => m.part === part).map(card))));
}

const figure = (src, alt) => h('figure', { class: 'fig' }, h('img', { src, alt, loading: 'lazy' }));

function sectionEl(s) {
  return h('div', { class: 'sec' },
    h('h3', null, s.h),
    (s.p || []).map((t) => h('p', null, t)),
    (s.img || []).map((i) => figure(i.src, i.alt)),
    s.list && h('ul', null, s.list.map((t) => h('li', null, t))),
    (s.items || []).map((i) => h('div', { class: 'item' }, h('b', null, i.t), i.d, i.img && figure(i.img, i.alt))));
}

function orderedPlan(ids) { return state.modules.map((m) => m.id).filter((id) => ids.includes(id)); }

function lessonView(id) {
  const mods = state.modules;
  const m = mods.find((x) => x.id === id);
  if (!m) return shell('#/learn', h('div', { class: 'card' }, 'That lesson is not available.'), h('a', { href: '#/learn' }, 'Back'));
  if (m.locked) return shell('#/learn', h('p', null, h('a', { href: '#/learn' }, '< All lessons')), h('h1', null, m.title), lockBanner('the exercises'));
  const next = mods[mods.indexOf(m) + 1];
  const toggle = h('button', { onclick: async () => {
    await api(`/learn/${m.id}/${m.completed ? 'reset' : 'complete'}`, {});
    await loadShared(); route();
  } }, m.completed ? 'Mark as not done' : 'Mark as done');
  return shell('#/learn',
    h('p', null, h('a', { href: '#/learn' }, '< All lessons')),
    h('div', { class: 'muted' }, m.part + (m.kind === 'exercise' ? ` · about ${m.minutes} minutes` : ` · ${m.minutes} min read`)),
    h('h1', null, m.title),
    state.plan.includes(m.id) && !isSup() && h('p', null, h('span', { class: 'chip watch' }, 'Recommended by your supervisor')),
    h('div', { class: 'card lesson' }, m.sections.map(sectionEl)),
    h('div', { class: 'row' },
      h('div', null, toggle, ' ', m.tool && !state.gate.locked && h('a', { class: 'btn secondary', href: `#/assess/${m.tool}` }, 'Go to the related assessment'), ' ',
        isSup() && h('button', { class: 'secondary', onclick: async () => {
          const plan = state.plan.includes(m.id) ? state.plan.filter((x) => x !== m.id) : [...state.plan, m.id];
          state.plan = (await api('/plan', { modules: orderedPlan(plan) })).plan; route();
        } }, state.plan.includes(m.id) ? 'Remove from team agenda' : 'Add to team agenda')),
      next && h('a', { class: 'btn', href: `#/learn/${next.id}` }, 'Next: ' + next.title)));
}

// ---------- agenda builder (supervisor) ----------

async function agendaView() {
  const report = await api('/team/report');
  const suggested = suggestions(report);
  const picked = new Set(state.plan);
  const boxes = {};
  const parts = [...new Set(state.modules.map((m) => m.part))];
  const status = h('span', { class: 'muted', role: 'status' });
  const save = async () => {
    const ids = state.modules.map((m) => m.id).filter((id) => boxes[id].checked);
    state.plan = (await api('/plan', { modules: ids })).plan;
    status.textContent = `Saved. ${ids.length} on the agenda.`;
  };
  const row = (m) => {
    const cb = (boxes[m.id] = h('input', { type: 'checkbox', id: `p-${m.id}`, style: 'width:auto', checked: picked.has(m.id) || null, onchange: save }));
    return h('div', { class: 'row', style: 'padding:6px 0;justify-content:flex-start;align-items:flex-start;flex-wrap:nowrap' }, cb,
      h('label', { for: `p-${m.id}`, style: 'font-weight:400;margin:0;flex:1' }, h('b', null, m.title + ' '), m.kind === 'exercise' && h('span', { class: 'chip todo' }, 'Exercise '), suggested.has(m.id) && h('span', { class: 'chip watch' }, 'Suggested '),
        h('div', { class: 'muted' }, m.summary + (suggested.get(m.id) ? ` Why: ${suggested.get(m.id)}` : ''))));
  };
  return shell('#/agenda',
    h('h1', null, 'Build the team agenda'),
    h('p', { class: 'muted' }, 'Pick the lessons and exercises you want to go over with your team. Team members can open the whole class, and will see your picks highlighted as recommended. Changes save as you tick.'),
    h('div', { class: 'card' }, h('div', { class: 'row' },
      h('div', null, h('b', null, `${suggested.size} suggested from your team's results`), h('div', { class: 'muted' }, suggested.size ? 'Based on the combined team results so far.' : 'Suggestions appear once team members have taken the assessments.')),
      suggested.size ? h('button', { onclick: async () => { suggested.forEach((_, id) => { boxes[id].checked = true; }); await save(); } }, 'Tick the suggested ones') : null)),
    status,
    parts.map((p) => h('div', { class: 'card' }, h('h3', null, p), state.modules.filter((m) => m.part === p).map(row))));
}

function suggestions(report) {
  const out = new Map();
  const add = (id, why) => { if (!out.has(id)) out.set(id, why); };
  const d = report.tests.dysfunctions;
  if (d.dimensions) {
    for (const dim of d.dimensions) if (dim.status !== 'strong') add(dim.key, `${dim.name} averaged ${dim.average} of ${dim.max}.`);
    if (d.dimensions.some((x) => x.key === 'trust' && x.status !== 'strong')) add('ex-histories', 'Trust is a low area; this is the first step.');
    if (out.size) add('fivedysfunctions', 'Gives the team the overall model first.');
  }
  const tp = report.tests.teamplayer;
  if (tp.people && tp.people.some((p) => p.dimensions.some((x) => x.status === 'work'))) add('developing', 'One or more people scored low on a virtue.');
  if (report.tests.appreciation.responded >= 2) add('appreciation', "Helps the team learn each other's languages.");
  return out;
}

// ---------- assessments ----------

function assessList() {
  return shell('#/assess', h('h1', null, 'Assessments'),
    state.gate.locked && lockBanner('the assessments'),
    h('p', { class: 'muted' }, 'Answer honestly. You can retake any of them, and your latest answers are the ones that count.'),
    h('div', { class: 'grid' }, state.assessments.map((a) =>
      h('div', { class: 'card' }, h('h3', null, a.title),
        h('p', { class: 'muted' }, a.blurb),
        h('p', { class: 'note' }, a.scope === 'team' ? 'About your team as a whole.' : 'About you.'),
        a.completedAt ? h('p', null, h('span', { class: 'chip strong' }, 'Finished'), ' ', h('span', { class: 'muted' }, fmtDate(a.completedAt))) : h('p', null, h('span', { class: 'chip todo' }, 'Not taken')),
        a.locked ? h('span', { class: 'chip todo' }, 'Locked') : h('a', { class: 'btn', href: `#/assess/${a.key}` }, a.completedAt ? 'See results' : 'Start')))));
}

function resultBlock(a, r) {
  if (r.dimensions) return r.dimensions.map((d) => barRow(d.name, d.score, d.max, d.status));
  return [
    h('p', null, h('b', null, 'Primary: '), r.languages[0].name, ' · ', h('b', null, 'Second: '), r.languages[1].name, ' · ', h('b', null, 'Blind spot: '), r.languages[r.languages.length - 1].name),
    r.languages.map((l) => barRow(l.name, l.score, l.max, l.key === r.primary ? 'strong' : l.key === r.blindSpot ? 'watch' : 'strong'))];
}

async function takeView(key) {
  const a = state.assessments.find((x) => x.key === key);
  if (!a) return shell('#/assess', h('div', { class: 'card' }, 'Unknown assessment.'));
  if (a.locked) return shell(isSup() ? '#/assess' : '#/', h('h1', null, a.title), lockBanner('the assessments'));
  const active = isSup() ? '#/assess' : '#/';

  if (a.completedAt && retaking !== key) {
    const { results, focus } = await api('/results');
    const r = results[key];
    return shell(active,
      h('p', null, h('a', { href: isSup() ? '#/assess' : '#/' }, isSup() ? '< Assessments' : '< Home')),
      h('h1', null, a.title), h('p', { class: 'muted' }, `Finished ${fmtDate(a.completedAt)}.` + (isSup() ? '' : ' Your supervisor can see these results.')),
      h('div', { class: 'card' }, resultBlock(a, r)),
      h('h2', null, 'Areas to work on'),
      focus.filter((f) => f.test === key).length ? focus.filter((f) => f.test === key).map(focusCard) : h('div', { class: 'card' }, 'Nothing flagged. Every area is a strength.'),
      h('button', { class: 'secondary', onclick: () => { retaking = key; route(); } }, 'Retake this assessment'));
  }

  const err = h('div', { class: 'error', role: 'alert', hidden: true });
  const inputs = [];
  let body;
  if (a.type === 'likert') {
    body = a.questions.map((q, i) => h('fieldset', { class: 'q', style: 'border:0;margin:0;padding:12px 0' },
      h('legend', { style: 'padding:0' }, `${i + 1}. ${q}`),
      h('div', { class: 'opts' }, a.scale.map((s) => h('label', null, h('input', { type: 'radio', name: `q${i + 1}`, value: s.value, onchange: () => { err.hidden = true; } }), s.label)))));
  } else {
    body = a.groups.map((g, gi) => h('div', { class: 'card' }, h('h3', null, `Group ${gi + 1}`),
      g.map((text, li) => {
        const sel = h('select', { 'aria-label': `Group ${gi + 1} statement ${a.letters[li]}`, 'data-g': gi + 1, 'data-l': a.letters[li] },
          h('option', { value: '' }, '-'), [5, 4, 3, 2, 1].map((n) => h('option', { value: n }, n)));
        inputs.push(sel);
        return h('div', { class: 'rank' }, sel, h('span', null, text));
      })));
  }
  const submit = async () => {
    const answers = {};
    if (a.type === 'likert') {
      for (let i = 1; i <= a.questions.length; i++) {
        const c = document.querySelector(`input[name=q${i}]:checked`);
        if (!c) { err.textContent = `Please answer question ${i}.`; err.hidden = false; return; }
        answers[i] = Number(c.value);
      }
    } else {
      for (const s of inputs) { (answers[s.dataset.g] ||= {})[s.dataset.l] = Number(s.value); }
    }
    try { await api(`/assessments/${key}`, { answers }); retaking = null; await loadShared(); route(); }
    catch (e) { err.textContent = e.message; err.hidden = false; }
  };
  return shell(active,
    h('p', null, h('a', { href: isSup() ? '#/assess' : '#/' }, isSup() ? '< Assessments' : '< Home')),
    h('h1', null, a.title), h('p', { class: 'muted' }, a.intro),
    a.type === 'likert' && h('p', { class: 'note' }, 'Usually = 3, Sometimes = 2, Rarely = 1.'),
    h('div', { class: a.type === 'likert' ? 'card' : '' }, body),
    err, h('div', { class: 'sticky' }, h('button', { onclick: submit }, 'Submit')));
}

// ---------- results ----------

function focusCard(f) {
  const lesson = state.modules.find((m) => m.id === f.learn);
  return h('div', { class: 'card' },
    h('div', { class: 'row' }, h('h3', { style: 'margin:0' }, f.name), chip(f.status)),
    h('div', { class: 'muted' }, `${f.testTitle} · ${f.score} / ${f.max}`),
    h('p', { style: 'margin-top:8px' }, f.meaning),
    h('b', null, 'What to try'), h('ul', null, f.advice.map((t) => h('li', null, t))),
    lesson && !lesson.locked && h('a', { href: `#/learn/${lesson.id}` }, `Open the lesson: ${lesson.title}`));
}

async function resultsView() {
  const { results, focus } = await api('/results');
  const cards = state.assessments.map((a) => {
    const r = results[a.key];
    if (!r) return h('div', { class: 'card' }, h('h3', null, a.title), h('p', { class: 'muted' }, 'Not taken yet.'), a.locked ? h('span', { class: 'chip todo' }, 'Locked') : h('a', { class: 'btn', href: `#/assess/${a.key}` }, 'Take it'));
    return h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', null, a.title), h('span', { class: 'muted' }, fmtDate(r.completedAt))), resultBlock(a, r));
  });
  return shell('#/results', h('h1', null, 'My results'),
    h('p', { class: 'note' }, 'The standards are high. The numbers matter less than the conversation, so look at the individual statements where you scored low.'),
    cards, h('h2', null, 'Areas to work on'),
    focus.length ? focus.map(focusCard) : h('div', { class: 'card' }, 'Take an assessment to see your focus areas.'));
}

// ---------- my team (supervisor) ----------

function listBlock(title, items, render) {
  return h('div', null, h('b', null, title), h('ul', null, items.map((i) => h('li', null, render(i)))));
}

function reportCard(t) {
  const head = h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, t.title), h('span', { class: 'muted' }, `${t.responded} of ${t.teamSize} finished`));
  if (!t.responded) return h('div', { class: 'card' }, head, h('p', { class: 'muted' }, 'No one has finished this assessment yet.'));
  const summary = h('ul', null, t.summary.map((s) => h('li', null, s)));

  if (t.dimensions) {
    return h('div', { class: 'card' }, head, h('p', { class: 'note' }, 'Combined score for everyone who finished. Out of ' + t.dimensions[0].max + ' for each area.'),
      summary,
      t.dimensions.map((d) => barRow(d.name, d.average, d.max, d.status,
        h('div', { class: 'note' }, `${d.counts.strong} strength, ${d.counts.watch} watch, ${d.counts.work} needs work`,
          d.status !== 'strong' && h('div', null, h('ul', null, d.advice.map((a) => h('li', null, a))), h('a', { href: `#/learn/${d.learn}` }, 'Open the lesson'))))),
      h('div', { class: 'grid', style: 'margin-top:12px' },
        h('div', null, listBlock('High points (highest-rated statements)', t.highPoints, (s) => `${s.text} (${s.average} of 3)`)),
        h('div', null, listBlock('Low points (lowest-rated statements)', t.lowPoints, (s) => `${s.text} (${s.average} of 3)`))),
      h('details', { style: 'margin-top:12px' }, h('summary', null, 'Each person\'s scores'),
        h('div', { style: 'overflow-x:auto' }, h('table', null,
          h('thead', null, h('tr', null, h('th', null, 'Person'), t.dimensions.map((d) => h('th', null, d.name)))),
          h('tbody', null, t.people.map((p) => h('tr', null, h('td', null, h('a', { href: `#/team/${p.id}` }, p.name)), p.dimensions.map((d) => h('td', null, `${d.score} `, chip(d.status))))))))));
  }
  return h('div', { class: 'card' }, head, summary,
    h('div', { style: 'overflow-x:auto' }, h('table', null,
      h('thead', null, h('tr', null, ['Language', 'Average points (of 25)', 'Primary for', 'Blind spot for'].map((x) => h('th', null, x)))),
      h('tbody', null, t.languages.map((l) => h('tr', null, h('td', null, h('b', null, l.name), h('div', { class: 'note' }, l.how)), h('td', null, l.averagePoints), h('td', null, `${l.primaryCount} of ${t.responded}`), h('td', null, `${l.blindSpotCount} of ${t.responded}`)))))),
    h('h3', { style: 'margin-top:16px' }, 'How each person wants to be appreciated'),
    h('div', { style: 'overflow-x:auto' }, h('table', null,
      h('thead', null, h('tr', null, ['Person', 'Primary', 'Second', 'Blind spot', 'Show it by'].map((x) => h('th', null, x)))),
      h('tbody', null, t.people.map((p) => h('tr', null, h('td', null, h('a', { href: `#/team/${p.id}` }, p.name)), h('td', null, p.primaryName), h('td', null, p.secondary), h('td', null, p.blindSpot), h('td', null, p.how)))))));
}

async function teamView() {
  const [{ members }, report] = await Promise.all([api('/team'), api('/team/report')]);
  return shell('#/team', h('h1', null, `My team: ${state.user.team}`),
    h('p', { class: 'muted' }, 'Each assessment is combined into one report with the high and low points. Select a name to see one person\'s full results.'),
    Object.values(report.tests).map(reportCard),
    h('h2', null, 'Individual results'),
    h('div', { class: 'card' }, h('div', { style: 'overflow-x:auto' }, h('table', null,
      h('thead', null, h('tr', null, ['Person', 'Last sign-in', 'Assessments'].map((x) => h('th', null, x)))),
      h('tbody', null, members.map((m) => h('tr', null, h('td', null, h('a', { href: `#/team/${m.id}` }, m.name), m.role === 'manager' && ' (you)', h('div', { class: 'note' }, m.email)), h('td', null, fmtWhen(m.lastLogin)), h('td', null, statusTags(m.assessments)))))))));
}

async function memberView(id) {
  const d = await api(`/team/member/${id}`);
  return shell('#/team', h('p', null, h('a', { href: '#/team' }, '< My team')),
    h('h1', null, d.member.name), h('p', { class: 'muted' }, d.member.email),
    state.assessments.map((a) => {
      const r = d.results[a.key];
      return h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', null, a.title), r && h('span', { class: 'muted' }, fmtDate(r.completedAt))),
        r ? resultBlock(a, r) : h('p', { class: 'muted' }, 'Not finished yet.'));
    }),
    h('h2', null, 'Areas to work on'),
    d.focus.length ? d.focus.map(focusCard) : h('div', { class: 'card' }, 'Nothing flagged yet.'),
    d.member.role === 'member' && h('a', { class: 'btn secondary', href: '#/settings' }, 'Reset password or remove (Settings)'));
}

// ---------- settings (supervisor) ----------

async function settingsView(notice) {
  const [s, { members }] = await Promise.all([api('/settings'), api('/team')]);
  const msg = h('div', { role: 'status' });
  const show = (node) => msg.replaceChildren(node);
  const credential = (who, pw, verb) => h('div', { class: 'card', style: 'border-color:var(--brand)' },
    h('b', null, `${verb} for ${who}`), h('p', null, 'Give them this temporary password. It is shown only once. They sign in with their email and will be asked to choose a new password.'),
    h('div', { class: 'pw' }, pw));
  let result = notice || null;
  const redraw = async (n) => { app.replaceChildren(await settingsView(n)); };
  const save = async (patch) => { try { await api('/settings', patch); await loadShared(); await redraw(result); } catch (e) { show(h('div', { class: 'error' }, e.message)); } };

  const nameIn = h('input', { id: 'tn', value: s.teamName });
  const f = {};
  const addForm = h('form', { onsubmit: async (e) => {
    e.preventDefault();
    try {
      const out = await api('/members', { name: f.name.value, email: f.email.value, password: f.pw.value });
      result = credential(out.member.name, out.password, 'Account created');
      await redraw(result);
    } catch (err) { show(h('div', { class: 'error', role: 'alert' }, err.message)); }
  } },
    h('div', { class: 'inline' },
      h('div', null, h('label', { for: 'an' }, 'Name'), (f.name = h('input', { id: 'an', required: true }))),
      h('div', null, h('label', { for: 'ae' }, 'Email (their user name)'), (f.email = h('input', { id: 'ae', type: 'email', required: true }))),
      h('div', null, h('label', { for: 'ap' }, 'Temporary password (optional)'), (f.pw = h('input', { id: 'ap', placeholder: 'Leave blank to generate' }))),
      h('button', { type: 'submit' }, 'Create account')),
    h('p', { class: 'note' }, 'Any valid email address works. No verification email is sent.'));

  return shell('#/settings', h('h1', null, 'Settings'), result,
    h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Team'),
      h('label', { for: 'tn' }, 'Team name'),
      h('div', { class: 'inline' }, h('div', null, nameIn), h('button', { onclick: () => save({ teamName: nameIn.value }) }, 'Save name'))),
    h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Joining and access'),
      h('div', { class: 'row' }, h('div', null, h('div', { class: 'muted' }, 'Invite code'), h('div', { class: 'invite' }, s.inviteCode)),
        h('button', { class: 'secondary', onclick: () => { if (confirm('Make a new invite code? The old one will stop working.')) save({ regenerateCode: true }); } }, 'Make a new code')),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: s.allowSignup || null, onchange: (e) => save({ allowSignup: e.target.checked }) }),
        h('span', null, h('b', null, 'Let team members sign up with the invite code'), h('div', { class: 'note' }, 'Turn this off to allow only accounts you create below.'))),
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: s.gateEnabled || null, onchange: (e) => save({ gateEnabled: e.target.checked }) }),
        h('span', null, h('b', null, 'Supervisors finish all lessons before the assessments and exercises unlock'), h('div', { class: 'note' }, 'Team members are never required to finish the class.')))),
    h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Team accounts'), msg, addForm,
      h('div', { style: 'overflow-x:auto;margin-top:12px' }, h('table', null,
        h('thead', null, h('tr', null, ['Person', 'Last sign-in', ''].map((x) => h('th', null, x)))),
        h('tbody', null, members.map((m) => h('tr', null,
          h('td', null, m.role === 'manager' ? `${m.name} (you)` : m.name, h('div', { class: 'note' }, m.email)),
          h('td', null, fmtWhen(m.lastLogin)),
          h('td', null, m.role === 'member' && h('span', null,
            h('button', { class: 'secondary', onclick: async () => {
              if (!confirm(`Reset the password for ${m.name}?`)) return;
              try { const out = await api(`/members/${m.id}/reset`, {}); result = credential(m.name, out.password, 'Password reset'); await redraw(result); }
              catch (e) { show(h('div', { class: 'error' }, e.message)); }
            } }, 'Reset password'), ' ',
            h('button', { class: 'secondary', onclick: async () => {
              if (!confirm(`Remove ${m.name} and all of their results? This cannot be undone.`)) return;
              try { await api(`/members/${m.id}/remove`, {}); result = null; await redraw(); }
              catch (e) { show(h('div', { class: 'error' }, e.message)); }
            } }, 'Remove'))))))))));
}

// ---------- router ----------

async function route() {
  if (!state.user) {
    try { state.user = (await api('/me')).user; } catch { state.user = null; }
  }
  if (!state.user) return authView();
  if (state.user.mustChange) return app.replaceChildren(accountView(true));
  const [, a, b] = location.hash.replace(/^#/, '').split('/');
  try {
    await loadShared();
    const sup = isSup();
    let view;
    if (!a) view = await homeView();
    else if (a === 'overview') view = overviewView();
    else if (a === 'learn') view = b ? lessonView(b) : lessonList();
    else if (a === 'assess') view = b ? await takeView(b) : assessList();
    else if (a === 'results') view = await resultsView();
    else if (a === 'account') view = accountView(false);
    else if (sup && a === 'team') view = b ? await memberView(b) : await teamView();
    else if (sup && a === 'agenda') view = await agendaView();
    else if (sup && a === 'settings') view = await settingsView();
    else view = await homeView();
    if (view) { app.replaceChildren(view); window.scrollTo(0, 0); }
  } catch (e) {
    if (!state.user) return authView();
    app.replaceChildren(shell('', h('div', { class: 'error' }, e.message)));
  }
}

window.addEventListener('hashchange', route);
route();
