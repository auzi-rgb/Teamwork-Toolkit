// Applies migrations/*.sql in order and records them in schema_migrations.
//
//   node scripts/migrate.mjs --check-only                       validate files offline, no connection
//   node scripts/migrate.mjs --target dev --expect-database X   apply to the database in SQL_*; refuse if it is not X
//   node scripts/migrate.mjs --target prod --expect-database X  same, reading the SQL_*_PROD set
//   add --env <file> to read a specific env file instead of .env.local / .env.production
//
// DDL needs more rights than the running app has, so SQL_USER_MIGRATE / SQL_PASSWORD_MIGRATE are used
// when set (the app login is db_datareader + db_datawriter only). Files may use GO on its own line to
// split batches.
import fs from 'node:fs';
import path from 'node:path';
import sql from 'mssql';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const checkOnly = args.includes('--check-only');
const dir = path.resolve(flag('--dir') ?? 'migrations');

for (const f of flag('--env') ? [flag('--env')] : ['.env.local', '.env.production']) {
  if (fs.existsSync(f)) { try { process.loadEnvFile(f); } catch { /* ignore */ } }
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
let bad = false;
files.forEach((f, i) => {
  const m = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(f);
  if (!m || Number(m[1]) !== i) { console.error(`Bad or out-of-sequence migration name: ${f} (expected ${String(i).padStart(4, '0')}_name.sql)`); bad = true; }
  if (!fs.readFileSync(path.join(dir, f), 'utf8').trim()) { console.error(`Empty migration: ${f}`); bad = true; }
});
if (bad) process.exit(1);
if (checkOnly) { console.log(`${files.length} migration file(s) look valid.`); process.exit(0); }

const target = flag('--target');
if (!['dev', 'prod'].includes(target ?? '')) { console.error('Pass --target dev|prod (or --check-only).'); process.exit(1); }
const sfx = target === 'prod' ? '_PROD' : '';
const env = (n) => process.env[n + sfx] ?? (target === 'prod' ? undefined : process.env[n]);
const database = env('SQL_DATABASE');
const expect = flag('--expect-database');
if (!expect || database !== expect) { console.error(`Refusing to run: target database is "${database}" but --expect-database is "${expect}".`); process.exit(1); }

const password = process.env[`SQL_PASSWORD_MIGRATE${sfx}`] ?? env('SQL_PASSWORD');
const pool = await new sql.ConnectionPool({
  server: env('SQL_SERVER'), port: Number(env('SQL_PORT')) || 1433, database,
  user: process.env[`SQL_USER_MIGRATE${sfx}`] ?? env('SQL_USER'), password,
  options: { encrypt: env('SQL_ENCRYPT') !== 'false', trustServerCertificate: env('SQL_TRUST_CERT') === 'true' },
}).connect();

await pool.request().batch(`IF OBJECT_ID('schema_migrations') IS NULL
  CREATE TABLE schema_migrations (version NVARCHAR(100) NOT NULL PRIMARY KEY, applied_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME())`);
const applied = new Set((await pool.request().query('SELECT version FROM schema_migrations')).recordset.map((r) => r.version));

let n = 0;
for (const f of files) {
  if (applied.has(f)) continue;
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    for (const batch of fs.readFileSync(path.join(dir, f), 'utf8').split(/^\s*GO\s*$/gim).filter((b) => b.trim())) {
      await new sql.Request(tx).batch(batch);
    }
    await new sql.Request(tx).input('v', sql.NVarChar, f).query('INSERT INTO schema_migrations (version) VALUES (@v)');
    await tx.commit();
    console.log(`applied ${f}`); n++;
  } catch (e) {
    await tx.rollback().catch(() => {});
    console.error(`FAILED ${f}: ${e.message}`); await pool.close(); process.exit(1);
  }
}
console.log(n ? `Done: ${n} applied.` : 'Up to date.');
await pool.close();
