import { MODULES } from '@shared/content';
import { db, placeholders, tx } from './db';
import { ApiError } from './http';
import type { CurrentUser } from './session';

const LESSON_IDS = MODULES.filter((m) => m.kind !== 'exercise').map((m) => m.id);

export async function doneModules(userId: number): Promise<Set<string>> {
  const rows = await db.query<{ module: string }>('SELECT module FROM progress WHERE user_id = ?', [userId]);
  return new Set(rows.map((r) => r.module));
}

// Supervisors finish every lesson before the assessments and exercises unlock (unless turned off in Settings).
// Team members are never gated: they can open the whole class but are not required to finish it.
export async function gateFor(user: CurrentUser) {
  const done = await doneModules(user.id);
  const finished = LESSON_IDS.filter((id) => done.has(id)).length;
  const applies = user.role === 'manager' && user.gateEnabled;
  return { locked: applies && finished < LESSON_IDS.length, done: finished, total: LESSON_IDS.length };
}

export async function lessonCounts(userIds: number[]): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  if (!userIds.length) return out;
  const rows = await db.query<{ user_id: number; module: string }>(
    `SELECT user_id, module FROM progress WHERE user_id IN (${placeholders(userIds.length)})`, userIds);
  for (const r of rows) if (LESSON_IDS.includes(r.module)) out.set(r.user_id, (out.get(r.user_id) ?? 0) + 1);
  return out;
}

export const LESSON_TOTAL = LESSON_IDS.length;

export async function markModule(user: CurrentUser, id: string, complete: boolean) {
  const mod = MODULES.find((m) => m.id === id);
  if (!mod) throw new ApiError(404, 'Unknown lesson.');
  if (mod.kind === 'exercise' && (await gateFor(user)).locked) throw new ApiError(403, 'Finish all of the lessons first.');
  if (complete) {
    await tx(async (d) => {
      await d.query('DELETE FROM progress WHERE user_id = ? AND module = ?', [user.id, id]);
      await d.query('INSERT INTO progress (user_id, module) VALUES (?, ?)', [user.id, id]);
    });
  } else {
    await db.query('DELETE FROM progress WHERE user_id = ? AND module = ?', [user.id, id]);
  }
}

export async function planFor(teamId: number): Promise<string[]> {
  const rows = await db.query<{ module: string }>('SELECT module FROM team_plan WHERE team_id = ? ORDER BY position', [teamId]);
  return rows.map((r) => r.module);
}

export async function savePlan(teamId: number, ids: string[]) {
  if (ids.some((id) => !MODULES.some((m) => m.id === id))) throw new ApiError(400, 'Unknown lesson in agenda.');
  await tx(async (d) => {
    await d.query('DELETE FROM team_plan WHERE team_id = ?', [teamId]);
    let i = 0;
    for (const id of new Set(ids)) await d.query('INSERT INTO team_plan (team_id, module, position) VALUES (?, ?, ?)', [teamId, id, i++]);
  });
}
