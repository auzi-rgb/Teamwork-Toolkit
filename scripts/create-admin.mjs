// Creates (or, with --reset, resets the password of) the site administrator account.
//
//   $env:ADMIN_PASSWORD = '<temporary password>'
//   node scripts/create-admin.mjs --email admin@example.gov [--name "Site Administrator"] [--env .env.local]
//   node scripts/create-admin.mjs --email admin@example.gov --reset      (forgotten password: set a new temporary one)
//
// The password is read from ADMIN_PASSWORD, never from the command line, so it does not end up in shell
// history or a process list. The administrator must choose a new password at first sign-in. An administrator
// belongs to no team and can create supervisors and standard users, change site settings and edit page text.
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import sql from 'mssql';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const die = (m) => { console.error(m); process.exit(1); };

const envFile = flag('--env') ?? '.env.local';
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const email = (flag('--email') ?? '').trim().toLowerCase();
const name = (flag('--name') ?? 'Site Administrator').trim();
const password = process.env.ADMIN_PASSWORD ?? '';
const reset = args.includes('--reset');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) die('Pass --email <address>.');
if (password.length < 8) die('Set ADMIN_PASSWORD to a temporary password of at least 8 characters.');

const pool = await new sql.ConnectionPool({
  server: process.env.SQL_SERVER, port: Number(process.env.SQL_PORT) || 1433, database: process.env.SQL_DATABASE,
  user: process.env.SQL_USER, password: process.env.SQL_PASSWORD_B64 ? Buffer.from(process.env.SQL_PASSWORD_B64, 'base64').toString('utf8') : process.env.SQL_PASSWORD,
  options: { encrypt: process.env.SQL_ENCRYPT !== 'false', trustServerCertificate: process.env.SQL_TRUST_CERT === 'true' },
}).connect();

try {
  const hash = await bcrypt.hash(password, 12);
  const existing = (await pool.request().input('e', sql.NVarChar, email).query('SELECT id, role FROM users WHERE email = @e')).recordset[0];
  if (existing && !reset) die(`${email} already exists. Use --reset to set a new temporary password.`);
  if (existing) {
    if (existing.role !== 'admin') die(`${email} is not an administrator account; refusing to reset it.`);
    await pool.request().input('h', sql.NVarChar, hash).input('id', sql.Int, existing.id)
      .query('UPDATE users SET pw_hash = @h, must_change = 1, auth_version = auth_version + 1 WHERE id = @id');
    console.log(`Reset the password for ${email}. They must choose a new one at next sign-in.`);
  } else {
    await pool.request().input('n', sql.NVarChar, name).input('e', sql.NVarChar, email).input('h', sql.NVarChar, hash)
      .query("INSERT INTO users (team_id, name, email, pw_hash, role, must_change) VALUES (NULL, @n, @e, @h, 'admin', 1)");
    console.log(`Created administrator ${email}. They must choose a new password at first sign-in.`);
  }
} finally {
  await pool.close();
}
