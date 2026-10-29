import { db } from '@server/db';
import { ApiError, body, route } from '@server/http';
import { inviteCode } from '@server/password';
import { requireManager, userById } from '@server/session';

async function settingsFor(userId: number) {
  const u = (await userById(userId))!;
  return { teamName: u.teamName, inviteCode: u.inviteCode, allowSignup: u.allowSignup, gateEnabled: u.gateEnabled };
}

export const GET = route(async () => settingsFor((await requireManager()).id));

export const POST = route(async (req) => {
  const user = await requireManager();
  const b = await body(req);
  if (typeof b.teamName === 'string') {
    const name = b.teamName.trim();
    if (!name) throw new ApiError(400, 'Team name cannot be empty.');
    await db.query('UPDATE teams SET name = ? WHERE id = ?', [name, user.teamId]);
  }
  if (typeof b.allowSignup === 'boolean') await db.query('UPDATE teams SET allow_signup = ? WHERE id = ?', [b.allowSignup, user.teamId]);
  if (typeof b.gateEnabled === 'boolean') await db.query('UPDATE teams SET gate_enabled = ? WHERE id = ?', [b.gateEnabled, user.teamId]);
  if (b.regenerateCode === true) await db.query('UPDATE teams SET invite_code = ? WHERE id = ?', [inviteCode(), user.teamId]);
  return settingsFor(user.id);
});
