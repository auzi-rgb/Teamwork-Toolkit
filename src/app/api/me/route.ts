import { route } from '@server/http';
import { getCurrentUser, publicUser } from '@server/session';
import { supervisorSignupOpen } from '@server/site';

// `signup.supervisor` lets the login page hide "I'm a supervisor" when an administrator has switched it off.
export const GET = route(async () => {
  const u = await getCurrentUser();
  return { user: u ? publicUser(u) : null, signup: { supervisor: await supervisorSignupOpen() } };
});
