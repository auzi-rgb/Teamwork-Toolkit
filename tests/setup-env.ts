// Loads .env.local so integration-style tests see the same SQL_* settings as the app.
import fs from 'node:fs';

if (fs.existsSync('.env.local')) {
  try { process.loadEnvFile('.env.local'); } catch { /* ignore */ }
}
