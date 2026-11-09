import { ApiError, body, route, str } from '@server/http';
import { MIN_PASSWORD, tempPassword } from '@server/password';
import { resetPassword, userRow } from '@server/people';
import { requireAdmin } from '@server/session';

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const u = await userRow(Number((await ctx.params).id));
  if (u.id === admin.id) throw new ApiError(400, 'Use Change password for your own account.');
  const password = str((await body(req)).password).trim() || tempPassword();
  if (password.length < MIN_PASSWORD) throw new ApiError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  await resetPassword(u.id, password);
  return { user: u, password };
});
