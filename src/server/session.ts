// The one place that turns "whoever is signed in" into a CurrentUser. Auth.js proves who they
// are; the database says what they may do (role, team). Swapping Credentials for Entra ID
// changes how the cookie is issued, not this file.
import { auth } from './auth';
import { db } from './db';
import { ApiError } from './http';

export type Role = 'admin' | 'manager' | 'member';

export interface CurrentUser {
  id: number; name: string; email: string; role: Role; teamId: number | null; mustChange: boolean;
  teamName: string; inviteCode: string; allowSignup: boolean; gateEnabled: boolean;
}
/** Supervisors and team members always belong to a team; the site administrator does not. */
export type TeamUser = CurrentUser & { teamId: number };

interface Row {
  id: number; name: string; email: string; role: Role; team_id: number | null; must_change: boolean;
  team_name: string | null; invite_code: string | null; allow_signup: boolean | null; gate_enabled: boolean | null;
}

const USER_SELECT = `SELECT u.id, u.name, u.email, u.role, u.team_id, u.must_change, t.name AS team_name,
  t.invite_code, t.allow_signup, t.gate_enabled FROM users u LEFT JOIN teams t ON t.id = u.team_id`;

const toUser = (r: Row): CurrentUser => ({
  id: r.id, name: r.name, email: r.email, role: r.role, teamId: r.team_id, mustChange: r.must_change,
  teamName: r.team_name ?? '', inviteCode: r.invite_code ?? '', allowSignup: r.allow_signup ?? false, gateEnabled: r.gate_enabled ?? false,
});

export async function userById(id: number): Promise<CurrentUser | null> {
  const [r] = await db.query<Row>(`${USER_SELECT} WHERE u.id = ?`, [id]);
  return r ? toUser(r) : null;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const s = (await auth()) as unknown as { uid?: number; av?: number } | null;
  if (!s?.uid) return null;
  // auth_version is bumped on a password reset, which signs the person out everywhere.
  const [r] = await db.query<Row>(`${USER_SELECT} WHERE u.id = ? AND u.auth_version = ?`, [s.uid, s.av ?? 0]);
  return r ? toUser(r) : null;
}

/** Anyone signed in, including the site administrator. */
export async function requireAnyUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, 'Please sign in.');
  return u;
}

/** A signed-in supervisor or team member. The site administrator has no team, so is refused. */
export async function requireUser(): Promise<TeamUser> {
  const u = await requireAnyUser();
  if (u.role === 'admin' || u.teamId === null) throw new ApiError(403, 'The site administrator does not belong to a team.');
  return u as TeamUser;
}

export async function requireManager(): Promise<TeamUser> {
  const u = await requireUser();
  if (u.role !== 'manager') throw new ApiError(403, 'Only the supervisor can do that.');
  return u;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const u = await requireAnyUser();
  if (u.role !== 'admin') throw new ApiError(403, 'Only the site administrator can do that.');
  return u;
}

export const publicUser = (u: CurrentUser) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, team: u.teamName, mustChange: u.mustChange,
  inviteCode: u.role === 'manager' ? u.inviteCode : undefined,
});
