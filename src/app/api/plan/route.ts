import { body, route } from '@server/http';
import { planFor, savePlan } from '@server/learning';
import { requireManager, requireUser } from '@server/session';

export const GET = route(async () => ({ plan: await planFor((await requireUser()).teamId) }));

export const POST = route(async (req) => {
  const user = await requireManager();
  const b = await body(req);
  await savePlan(user.teamId, Array.isArray(b.modules) ? b.modules.map(String) : []);
  return { plan: await planFor(user.teamId) };
});
