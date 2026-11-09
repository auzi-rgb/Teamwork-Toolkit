// Site-wide switches, kept in the site_settings table (one row per switch). These belong to the
// whole site and are changed only by the administrator, unlike the per-team settings on teams.
import { db } from './db';

const SUPERVISOR_SIGNUP = 'supervisor_signup';

/** Whether anyone may create a supervisor account (and a team) from the login page. On unless an admin turned it off. */
export async function supervisorSignupOpen(): Promise<boolean> {
  const [r] = await db.query<{ value: string }>('SELECT value FROM site_settings WHERE [key] = ?', [SUPERVISOR_SIGNUP]);
  return r ? r.value === '1' : true;
}

export async function setSupervisorSignup(open: boolean) {
  const v = open ? '1' : '0';
  await db.query(
    `IF EXISTS (SELECT 1 FROM site_settings WHERE [key] = ?) UPDATE site_settings SET value = ?, updated_at = SYSUTCDATETIME() WHERE [key] = ?
     ELSE INSERT INTO site_settings ([key], value) VALUES (?, ?)`,
    [SUPERVISOR_SIGNUP, v, SUPERVISOR_SIGNUP, SUPERVISOR_SIGNUP, v]);
}
