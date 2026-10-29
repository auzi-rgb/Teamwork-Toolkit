import { body, route, str } from '@server/http';
import { addMember, checkNewPerson } from '@server/people';
import { tempPassword } from '@server/password';
import { requireManager } from '@server/session';

export const POST = route(async (req) => {
  const user = await requireManager();
  const b = await body(req);
  const password = str(b.password).trim() || tempPassword();
  const person = checkNewPerson({ name: str(b.name), email: str(b.email), password });
  const id = await addMember(user.teamId, person);
  return { member: { id, name: person.name, email: person.email }, password };
});
