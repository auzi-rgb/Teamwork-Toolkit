// The only place that knows how to reach the database. Everything else calls query()/tx().
// Local: SQL Server Express. Azure: Azure SQL. The only difference is the SQL_* environment
// variables (Azure SQL needs SQL_ENCRYPT unset/true and no SQL_TRUST_CERT).
import sql from 'mssql';

export type Param = string | number | boolean | Date | null;

export interface Db {
  /** `?` placeholders, positional params. Returns the rows (empty array for statements with no result set). */
  query<T = Record<string, unknown>>(text: string, params?: Param[]): Promise<T[]>;
}

const g = globalThis as unknown as { __twPool?: Promise<sql.ConnectionPool> };

function password(): string {
  // base64 form survives dotenv-expand and special characters, same convention as A3 Online.
  return process.env.SQL_PASSWORD_B64
    ? Buffer.from(process.env.SQL_PASSWORD_B64, 'base64').toString('utf8')
    : (process.env.SQL_PASSWORD ?? '');
}

function getPool(): Promise<sql.ConnectionPool> {
  if (!g.__twPool) {
    g.__twPool = new sql.ConnectionPool({
      server: process.env.SQL_SERVER ?? '',
      port: Number(process.env.SQL_PORT) || 1433,
      database: process.env.SQL_DATABASE,
      user: process.env.SQL_USER,
      password: password(),
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
      options: {
        // Azure SQL requires an encrypted, trusted connection. Opt out only for local SQL Server.
        encrypt: process.env.SQL_ENCRYPT !== 'false',
        trustServerCertificate: process.env.SQL_TRUST_CERT === 'true',
      },
    })
      .connect()
      .catch((e) => { g.__twPool = undefined; throw e; });
  }
  return g.__twPool;
}

function typeOf(v: Param) {
  if (v instanceof Date) return sql.DateTime2(3);
  if (typeof v === 'number') return Number.isInteger(v) ? sql.Int : sql.Float;
  if (typeof v === 'boolean') return sql.Bit;
  if (typeof v === 'string' && v.length > 4000) return sql.NVarChar(sql.MAX);
  return sql.NVarChar(4000);
}

async function run<T>(req: sql.Request, text: string, params: Param[]): Promise<T[]> {
  let i = 0;
  const named = text.replace(/\?/g, () => `@p${i++}`);
  if (i !== params.length) throw new Error(`query has ${i} placeholders but ${params.length} params`);
  params.forEach((v, n) => req.input(`p${n}`, typeOf(v), v));
  const result = await req.query(named);
  return (result.recordset ?? []) as T[];
}

export const db: Db = {
  async query<T>(text: string, params: Param[] = []) {
    return run<T>((await getPool()).request(), text, params);
  },
};

/** Run several statements atomically. Rolls back if the callback throws. */
export async function tx<T>(fn: (d: Db) => Promise<T>): Promise<T> {
  const t = new sql.Transaction(await getPool());
  await t.begin();
  try {
    const out = await fn({ query: <R>(text: string, params: Param[] = []) => run<R>(new sql.Request(t), text, params) });
    await t.commit();
    return out;
  } catch (e) {
    await t.rollback().catch(() => {});
    throw e;
  }
}

export const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(',');
export const ms = (d: Date | null | undefined) => (d ? d.getTime() : null);

/** SQL Server unique-constraint violations (2627 / 2601). */
export const isDuplicate = (e: unknown) => {
  const n = (e as { number?: number })?.number;
  return n === 2627 || n === 2601;
};
