import { ApiError, route } from '@server/http';
import { markModule } from '@server/learning';
import { requireUser } from '@server/session';

export const POST = route(async (_req, ctx: { params: Promise<{ id: string; action: string }> }) => {
  const user = await requireUser();
  const { id, action } = await ctx.params;
  if (action !== 'complete' && action !== 'reset') throw new ApiError(404, 'Not found.');
  await markModule(user, id, action === 'complete');
  return { ok: true };
});
