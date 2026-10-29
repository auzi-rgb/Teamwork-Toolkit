// Fails fast at startup if required configuration is missing, same idea as A3 Online.
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV === 'test') return;
  const need = ['SQL_SERVER', 'SQL_DATABASE', 'SQL_USER', 'AUTH_SECRET'];
  const missing = need.filter((k) => !process.env[k]);
  if (!process.env.SQL_PASSWORD && !process.env.SQL_PASSWORD_B64) missing.push('SQL_PASSWORD (or SQL_PASSWORD_B64)');
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}. See .env.example.`);
}
