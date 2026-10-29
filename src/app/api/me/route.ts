import { route } from '@server/http';
import { getCurrentUser, publicUser } from '@server/session';

export const GET = route(async () => {
  const u = await getCurrentUser();
  return { user: u ? publicUser(u) : null };
});
