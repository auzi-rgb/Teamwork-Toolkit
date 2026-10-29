import { ApiError, body, route } from '@server/http';
import { gateFor } from '@server/learning';
import { submit } from '@server/results';
import { requireUser } from '@server/session';

export const POST = route(async (req, ctx: { params: Promise<{ key: string }> }) => {
  const user = await requireUser();
  const { key } = await ctx.params;
  if ((await gateFor(user)).locked) throw new ApiError(403, 'Finish all of the lessons first. The assessments unlock after that.');
  const b = await body(req);
  return submit(user, key, b.answers as Record<string, unknown> | undefined);
});
