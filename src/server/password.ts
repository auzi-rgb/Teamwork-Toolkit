import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';

export const MIN_PASSWORD = 8;
export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const checkPassword = (pw: string, hash: string | null) => (hash ? bcrypt.compare(pw, hash) : Promise.resolve(false));

// No look-alike characters (0/O, 1/l/I) so a temporary password can be read out loud.
const CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const tempPassword = () => Array.from({ length: 10 }, () => CHARS[randomInt(CHARS.length)]).join('');
export const inviteCode = () => Array.from({ length: 8 }, () => '0123456789ABCDEF'[randomInt(16)]).join('');
