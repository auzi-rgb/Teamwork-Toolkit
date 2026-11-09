import type { Test } from '@shared/assessments';
import { getTests } from '@server/content';
import { route } from '@server/http';
import { gateFor } from '@server/learning';
import { latestResponses } from '@server/results';
import { requireUser } from '@server/session';

export const GET = route(async () => {
  const user = await requireUser();
  const done = Object.fromEntries((await latestResponses([user.id])).map((r) => [r.test, r.created_at]));
  const gate = await gateFor(user);
  // A locked supervisor gets titles only, not the questions.
  const view = (a: Test) => gate.locked
    ? { key: a.key, title: a.title, blurb: a.blurb, scope: a.scope, type: a.type, locked: true, completedAt: done[a.key] ?? null }
    : { ...a, band: undefined, completedAt: done[a.key] ?? null };
  return { gate, assessments: Object.values((await getTests()).tests).map(view) };
});
