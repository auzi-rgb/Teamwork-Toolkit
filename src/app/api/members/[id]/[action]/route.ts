import { ApiError, body, route, str } from '@server/http';
import { MIN_PASSWORD, tempPassword } from '@server/password';
import { removeMember, resetPassword, teamMember } from '@server/people';
import { requireManager } from '@server/session';

export const POST = route(async (req, ctx: { params: Promise<{ id: string; action: string }> }) => {
  const user = await requireManager();
  const { id, action } = await ctx.params;
  if (action !== 'reset' && action !== 'remove') throw new ApiError(404, 'Not found.');
  const m = await teamMember(user.teamId, Number(id));
  if (action === 'remove') {
    if (m.role === 'manager') throw new ApiError(400, 'You cannot remove a supervisor account.');
    await removeMember(m.id);
    return { ok: true };
  }
  if (m.role === 'manager') throw new ApiError(400, 'Use Change password for your own account.');
  const password = str((await body(req)).password).trim() || tempPassword();
  if (password.length < MIN_PASSWORD) throw new ApiError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  await resetPassword(m.id, password);
  return { member: m, password };
});
