import { signIn } from '@server/auth';
import { db } from '@server/db';
import { ApiError, body, route, str } from '@server/http';
import { MIN_PASSWORD, checkPassword, hashPassword } from '@server/password';
import { requireAnyUser } from '@server/session';
import { throttle } from '@server/throttle';

export const POST = route(async (req) => {
  const user = await requireAnyUser();
  throttle(req);
  const b = await body(req);
  const [row] = await db.query<{ pw_hash: string | null }>('SELECT pw_hash FROM users WHERE id = ?', [user.id]);
  if (!(await checkPassword(str(b.current), row.pw_hash))) throw new ApiError(400, 'Your current password is not correct.');
  const next = str(b.password);
  if (next.length < MIN_PASSWORD) throw new ApiError(400, `New password must be at least ${MIN_PASSWORD} characters.`);
  await db.query('UPDATE users SET pw_hash = ?, must_change = 0, auth_version = auth_version + 1 WHERE id = ?', [await hashPassword(next), user.id]);
  // The change bumps auth_version, which ends every session including this one; start a fresh one.
  await signIn('credentials', { email: user.email, password: next, redirect: false });
  return { ok: true };
});
