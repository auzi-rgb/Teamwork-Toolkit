import { body, route } from '@server/http';
import { requireAdmin } from '@server/session';
import { setSupervisorSignup, supervisorSignupOpen } from '@server/site';

const view = async () => ({ supervisorSignup: await supervisorSignupOpen() });

export const GET = route(async () => { await requireAdmin(); return view(); });

export const POST = route(async (req) => {
  await requireAdmin();
  const b = await body(req);
  if (typeof b.supervisorSignup === 'boolean') await setSupervisorSignup(b.supervisorSignup);
  return view();
});
