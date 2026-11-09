import { ASSESSMENTS, focusAreas, score, validate, type Answers, type Result, type Test } from '@shared/assessments';
import { getTests } from './content';
import { db, ms, placeholders } from './db';
import { ApiError } from './http';
import { lessonCounts, LESSON_TOTAL } from './learning';
import { teamMember } from './people';
import type { CurrentUser, TeamUser } from './session';

export interface Latest { user_id: number; test: string; answers: Answers; result: Result; created_at: number }

/** Each person's most recent response per assessment. */
export async function latestResponses(userIds: number[]): Promise<Latest[]> {
  if (!userIds.length) return [];
  const rows = await db.query<{ user_id: number; test: string; answers: string; result: string; created_at: Date }>(
    `SELECT r.user_id, r.test, r.answers, r.result, r.created_at FROM responses r
     WHERE r.user_id IN (${placeholders(userIds.length)}) AND r.id = (
       SELECT MAX(id) FROM responses WHERE user_id = r.user_id AND test = r.test)`, userIds);
  return rows.map((r) => ({ ...r, answers: JSON.parse(r.answers), result: JSON.parse(r.result), created_at: ms(r.created_at)! }));
}

export async function submit(user: CurrentUser, key: string, answers: Answers | undefined) {
  const test = (await getTests()).tests[key];
  if (!test) throw new ApiError(404, 'Unknown assessment.');
  const problem = validate(test, answers);
  if (problem) throw new ApiError(400, problem);
  const result = score(test, answers!);
  await db.query('INSERT INTO responses (user_id, test, answers, result) VALUES (?, ?, ?, ?)',
    [user.id, key, JSON.stringify(answers), JSON.stringify(result)]);
  return { result };
}

export async function ownResults(userId: number) {
  const rows = await latestResponses([userId]);
  const { tests, languages } = await getTests();
  return {
    results: Object.fromEntries(rows.map((r) => [r.test, { ...r.result, completedAt: r.created_at }])),
    focus: focusAreas(Object.fromEntries(rows.map((r) => [r.test, r.result])), tests, languages),
  };
}

export async function memberList(user: TeamUser) {
  const users = await db.query<{ id: number; name: string; email: string; role: string; last_login: Date | null; login_count: number; must_change: boolean }>(
    'SELECT id, name, email, role, last_login, login_count, must_change FROM users WHERE team_id = ? ORDER BY role DESC, name', [user.teamId]);
  const ids = users.map((u) => u.id);
  const rows = await latestResponses(ids);
  const lessons = await lessonCounts(ids);
  return users.map((u) => ({
    id: u.id, name: u.name, email: u.email, role: u.role, lastLogin: ms(u.last_login), loginCount: u.login_count, mustChange: u.must_change,
    assessments: Object.fromEntries(Object.keys(ASSESSMENTS).map((k) => [k, rows.find((r) => r.user_id === u.id && r.test === k)?.created_at ?? null])),
    lessonsDone: lessons.get(u.id) ?? 0, lessonsTotal: LESSON_TOTAL,
  }));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// Combine everyone's latest answers into one report per assessment: combined scores, high and low points,
// and for the appreciation assessment a language summary.
export async function teamReport(user: TeamUser) {
  const users = await db.query<{ id: number; name: string }>('SELECT id, name FROM users WHERE team_id = ? ORDER BY name', [user.teamId]);
  const rows = await latestResponses(users.map((u) => u.id));
  const nameOf = (id: number) => users.find((u) => u.id === id)!.name;
  const tests: Record<string, unknown> = {};
  const { tests: content, languages: LANGUAGES } = await getTests();

  for (const [key, test] of Object.entries(content) as [string, Test][]) {
    const mine = rows.filter((r) => r.test === key);
    const n = mine.length;
    const entry: Record<string, unknown> = { key, title: test.title, scope: test.scope, responded: n, teamSize: users.length };
    tests[key] = entry;
    if (!n) continue;

    if (test.type === 'likert') {
      const dimensions = test.dimensions.map((d) => {
        const per = mine.map((r) => r.result.dimensions.find((x) => x.key === d.key)!);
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
      const byScore = [...dimensions].sort((a, b) => a.average / a.max - b.average / b.max);
      const weakest = byScore[0], strongest = byScore[byScore.length - 1];
      const summary = [
        `Strongest area: ${strongest.name} (${strongest.average} of ${test.max}).`,
        `Area to work on first: ${weakest.name} (${weakest.average} of ${test.max}).`,
      ];
      if (key === 'teamplayer') {
        const flagged = mine.filter((r) => r.result.dimensions.some((d) => d.status === 'work')).map((r) => nameOf(r.user_id));
        if (flagged.length) summary.push(`Worth a one-on-one conversation: ${flagged.join(', ')} (at least one virtue scored in the needs-work range).`);
      }
      Object.assign(entry, {
        dimensions, lowPoints: sorted.slice(0, 3), highPoints: sorted.slice(-3).reverse(),
        people: mine.map((r) => ({ id: r.user_id, name: nameOf(r.user_id), dimensions: r.result.dimensions })),
        weakest: weakest.name, strongest: strongest.name, summary,
      });
    } else {
      const prim: Record<string, number> = {}, blind: Record<string, number> = {}, points: Record<string, number> = {};
      test.letters.forEach((l) => { prim[l] = 0; blind[l] = 0; points[l] = 0; });
      mine.forEach((r) => {
        prim[r.result.primary]++; blind[r.result.blindSpot]++;
        r.result.languages.forEach((l) => { points[l.key] += l.score; });
      });
      const languages = test.letters.map((l) => ({ key: l, name: LANGUAGES[l].name, how: LANGUAGES[l].how,
        primaryCount: prim[l], blindSpotCount: blind[l], averagePoints: round1(points[l] / n), max: 25 }))
        .sort((a, b) => b.averagePoints - a.averagePoints);
      const top = languages[0], low = languages[languages.length - 1];
      Object.assign(entry, {
        languages,
        people: mine.map((r) => ({ id: r.user_id, name: nameOf(r.user_id), primary: r.result.primary, primaryName: LANGUAGES[r.result.primary].name,
          secondary: r.result.languages[1].name, blindSpot: LANGUAGES[r.result.blindSpot].name, how: LANGUAGES[r.result.primary].how })),
        summary: [
          `The team as a whole values ${top.name} most (${top.averagePoints} of 25 on average) and ${low.name} least (${low.averagePoints} of 25).`,
          `${top.primaryCount} of ${n} ${n === 1 ? 'person has' : 'people have'} ${top.name} as their primary language.`,
          `Because the team's lowest-valued language is ${low.name}, supervisors who lean on ${top.name} should still ask individuals how they like to be appreciated.`,
        ],
      });
    }
  }
  return { tests };
}

export async function memberDetail(user: TeamUser, id: number) {
  const m = await teamMember(user.teamId, id);
  const rows = await latestResponses([m.id]);
  const { tests, languages } = await getTests();
  return {
    member: m,
    results: Object.fromEntries(rows.map((r) => [r.test, { ...r.result, completedAt: r.created_at }])),
    focus: focusAreas(Object.fromEntries(rows.map((r) => [r.test, r.result])), tests, languages),
  };
}
