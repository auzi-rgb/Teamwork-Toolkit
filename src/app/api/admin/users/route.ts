import { ApiError, body, route, str } from '@server/http';
import { tempPassword } from '@server/password';
import { allTeams, allUsers, checkNewPerson, createUserByAdmin } from '@server/people';
import { requireAdmin } from '@server/session';

export const GET = route(async () => {
  await requireAdmin();
  return { users: await allUsers(), teams: await allTeams() };
});

// Create a supervisor (with a new team) or a standard user (on an existing team). The person must change the password at first sign-in.
export const POST = route(async (req) => {
  await requireAdmin();
  const b = await body(req);
  if (b.role !== 'manager' && b.role !== 'member') throw new ApiError(400, 'Choose supervisor or standard user.');
  const password = str(b.password).trim() || tempPassword();
  const person = checkNewPerson({ name: str(b.name), email: str(b.email), password });
  const id = await createUserByAdmin(person, b.role, { teamName: str(b.teamName), teamId: Number(b.teamId) || undefined });
  return { user: { id, name: person.name, email: person.email, role: b.role }, password };
});
