import { signIn } from '@server/auth';
import { ApiError, body, route, str } from '@server/http';
import { checkNewPerson, createTeamWithManager, joinTeam } from '@server/people';
import { publicUser, userById } from '@server/session';
import { supervisorSignupOpen } from '@server/site';
import { throttle } from '@server/throttle';

export const POST = route(async (req) => {
  throttle(req);
  const b = await body(req);
  if (b.mode === 'create' && !(await supervisorSignupOpen())) {
    throw new ApiError(403, 'Supervisor sign-up is turned off. Ask the site administrator to create your account.');
  }
  const person = checkNewPerson({ name: str(b.name), email: str(b.email), password: str(b.password) });
  const id = b.mode === 'create' ? await createTeamWithManager(str(b.teamName), person) : await joinTeam(str(b.code), person);
  await signIn('credentials', { email: person.email, password: person.password, redirect: false });
  return { user: publicUser((await userById(id))!) };
});
