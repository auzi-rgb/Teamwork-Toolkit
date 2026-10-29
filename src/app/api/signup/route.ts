import { signIn } from '@server/auth';
import { body, route, str } from '@server/http';
import { checkNewPerson, createTeamWithManager, joinTeam } from '@server/people';
import { publicUser, userById } from '@server/session';
import { throttle } from '@server/throttle';

export const POST = route(async (req) => {
  throttle(req);
  const b = await body(req);
  const person = checkNewPerson({ name: str(b.name), email: str(b.email), password: str(b.password) });
  const id = b.mode === 'create' ? await createTeamWithManager(str(b.teamName), person) : await joinTeam(str(b.code), person);
  await signIn('credentials', { email: person.email, password: person.password, redirect: false });
  return { user: publicUser((await userById(id))!) };
});
