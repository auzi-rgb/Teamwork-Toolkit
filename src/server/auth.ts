// Auth.js (next-auth v5), same library A3 Online uses for Entra ID.
//
// TODAY: a Credentials provider checking the email + password in our own users table.
// LATER (Azure): add the Microsoft Entra ID provider to `providers` and map the signed-in
// email onto a users row in a `signIn` callback. Nothing else changes: every route and page
// reads the signed-in person through getCurrentUser() in session.ts, never through Auth.js
// directly.
import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { BASE } from '../lib/base';
import { db } from './db';
import { checkPassword } from './password';
import { isThrottled } from './throttle';

export class ThrottledSignin extends CredentialsSignin {
  code = 'throttled';
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: 'jwt', maxAge: 14 * 24 * 60 * 60 },
  pages: { signIn: '/login' },
  // Under a base path, keep the cookies on that path. Other apps can share this origin (nginx serves several
  // under one address), and a cookie at "/" would be sent to all of them. Defaults (name, HttpOnly, Secure) stay.
  cookies: BASE ? { sessionToken: { options: { path: BASE } }, callbackUrl: { options: { path: BASE } } } : undefined,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials, request) {
        if (isThrottled(request)) throw new ThrottledSignin();
        const email = String(credentials?.email ?? '').trim().toLowerCase();
        const [row] = await db.query<{ id: number; pw_hash: string | null; auth_version: number }>(
          'SELECT id, pw_hash, auth_version FROM users WHERE email = ?', [email]);
        if (!row || !(await checkPassword(String(credentials?.password ?? ''), row.pw_hash))) return null;
        await db.query('UPDATE users SET last_login = SYSUTCDATETIME(), login_count = login_count + 1 WHERE id = ?', [row.id]);
        return { id: String(row.id), authVersion: row.auth_version } as { id: string; authVersion: number };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = Number(user.id);
        token.av = (user as unknown as { authVersion: number }).authVersion;
      }
      return token;
    },
    session({ session, token }) {
      return Object.assign(session, { uid: token.uid as number | undefined, av: token.av as number | undefined });
    },
  },
});
