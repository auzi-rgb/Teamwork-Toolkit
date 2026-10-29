import { route } from '@server/http';
import { memberDetail } from '@server/results';
import { requireManager } from '@server/session';

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireManager();
  return memberDetail(user, Number((await ctx.params).id));
});
