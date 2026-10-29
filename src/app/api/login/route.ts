import { signIn } from '@server/auth';
import { ApiError, body, route, str } from '@server/http';
import { db } from '@server/db';
import { publicUser, userById } from '@server/session';

export const POST = route(async (req) => {
  const b = await body(req);
  const email = str(b.email).trim().toLowerCase();
  try {
    await signIn('credentials', { email, password: str(b.password), redirect: false });
  } catch (e) {
    if ((e as { code?: string }).code === 'throttled') throw new ApiError(429, 'Too many attempts. Try again in a few minutes.');
    throw new ApiError(401, 'Incorrect email or password.');
  }
  const [row] = await db.query<{ id: number }>('SELECT id FROM users WHERE email = ?', [email]);
  return { user: publicUser((await userById(row.id))!) };
});
