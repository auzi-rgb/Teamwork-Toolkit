import { db, isDuplicate, tx, type Db } from './db';
import { ApiError, Email } from './http';
import { MIN_PASSWORD, hashPassword, inviteCode } from './password';

export interface NewPerson { name: string; email: string; password: string }

/** Validates name, email and password and returns the cleaned values. Throws ApiError. */
export function checkNewPerson(p: NewPerson): NewPerson {
  const name = p.name.trim();
  if (!name) throw new ApiError(400, 'Please enter a name.');
  const email = Email.safeParse(p.email);
  if (!email.success) throw new ApiError(400, 'Please enter a valid email.');
  if (p.password.length < MIN_PASSWORD) throw new ApiError(400, `Password must be at least ${MIN_PASSWORD} characters.`);
  return { name, email: email.data, password: p.password };
}

const DUP = new ApiError(409, 'An account with that email already exists.');

async function insertUser(d: Db, teamId: number, p: NewPerson, role: 'manager' | 'member', mustChange: boolean) {
  const hash = await hashPassword(p.password);
  try {
    const [r] = await d.query<{ id: number }>(
      'INSERT INTO users (team_id, name, email, pw_hash, role, must_change) OUTPUT INSERTED.id VALUES (?, ?, ?, ?, ?, ?)',
      [teamId, p.name, p.email, hash, role, mustChange]);
    return r.id;
  } catch (e) {
    if (isDuplicate(e)) throw DUP;
    throw e;
  }
}

/** A supervisor creating their own team. Team and account are created together or not at all. */
export async function createTeamWithManager(teamName: string, p: NewPerson) {
  if (!teamName.trim()) throw new ApiError(400, 'Please enter a team name.');
  return tx(async (d) => {
    const [t] = await d.query<{ id: number }>('INSERT INTO teams (name, invite_code) OUTPUT INSERTED.id VALUES (?, ?)', [teamName.trim(), inviteCode()]);
    return insertUser(d, t.id, p, 'manager', false);
  });
}

export async function joinTeam(code: string, p: NewPerson) {
  const [team] = await db.query<{ id: number; allow_signup: boolean }>(
    'SELECT id, allow_signup FROM teams WHERE invite_code = ?', [code.trim().toUpperCase()]);
  if (!team) throw new ApiError(400, 'That invite code was not found.');
  if (!team.allow_signup) throw new ApiError(403, 'This team is not accepting new sign-ups. Ask your supervisor to create your account.');
  return insertUser(db, team.id, p, 'member', false);
}

/** A supervisor creating an account for someone on their team; the person must change the password at first sign-in. */
export const addMember = (teamId: number, p: NewPerson) => insertUser(db, teamId, p, 'member', true);

/**
 * The site administrator creating an account. A supervisor gets a new team of their own (named here, and they can rename it
 * and invite people to it); a standard user joins an existing team. Either way the person must change the password at first sign-in.
 */
export async function createUserByAdmin(p: NewPerson, role: 'manager' | 'member', where: { teamName?: string; teamId?: number }) {
  if (role === 'manager') {
    const teamName = (where.teamName ?? '').trim();
    if (!teamName) throw new ApiError(400, 'Please enter a team name for the new supervisor.');
    return tx(async (d) => {
      const [t] = await d.query<{ id: number }>('INSERT INTO teams (name, invite_code) OUTPUT INSERTED.id VALUES (?, ?)', [teamName, inviteCode()]);
      return insertUser(d, t.id, p, 'manager', true);
    });
  }
  if (!where.teamId) throw new ApiError(400, 'Please choose a team for this person.');
  const [team] = await db.query<{ id: number }>('SELECT id FROM teams WHERE id = ?', [where.teamId]);
  if (!team) throw new ApiError(400, 'That team was not found.');
  return insertUser(db, team.id, p, 'member', true);
}

/** Everyone on the site, with their team, for the administrator. */
export async function allUsers() {
  const rows = await db.query<{ id: number; name: string; email: string; role: string; team_id: number | null; team: string | null; last_login: Date | null; must_change: boolean }>(
    `SELECT u.id, u.name, u.email, u.role, u.team_id, t.name AS team, u.last_login, u.must_change
     FROM users u LEFT JOIN teams t ON t.id = u.team_id ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, t.name, u.name`);
  return rows.map((r) => ({ id: r.id, name: r.name, email: r.email, role: r.role, teamId: r.team_id, team: r.team ?? '', lastLogin: r.last_login ? r.last_login.getTime() : null, mustChange: r.must_change }));
}

export const allTeams = () => db.query<{ id: number; name: string }>('SELECT id, name FROM teams ORDER BY name');

export async function userRow(id: number) {
  const [u] = await db.query<{ id: number; name: string; email: string; role: string }>('SELECT id, name, email, role FROM users WHERE id = ?', [id]);
  if (!u) throw new ApiError(404, 'That person was not found.');
  return u;
}

export async function teamMember(teamId: number, id: number) {
  const [m] = await db.query<{ id: number; name: string; email: string; role: 'manager' | 'member' }>(
    'SELECT id, name, email, role FROM users WHERE id = ? AND team_id = ?', [id, teamId]);
  if (!m) throw new ApiError(404, 'That person is not on your team.');
  return m;
}

export async function resetPassword(userId: number, password: string) {
  await db.query('UPDATE users SET pw_hash = ?, must_change = 1, auth_version = auth_version + 1 WHERE id = ?', [await hashPassword(password), userId]);
}

export async function removeMember(userId: number) {
  await tx(async (d) => {
    for (const t of ['responses', 'progress']) await d.query(`DELETE FROM ${t} WHERE user_id = ?`, [userId]);
    await d.query('DELETE FROM users WHERE id = ?', [userId]);
  });
}
