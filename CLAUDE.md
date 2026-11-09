# CLAUDE.md

Working instructions for Claude Code in this repo. Read `README.md` first (stack and layout), then `HOSTING.md` and `AZURE.md` when moving or deploying.

## What this is

Teamwork Toolkit: a web app for City of Georgetown supervisors. Built on the same stack as A3 Online (Next.js 15, React 19, TypeScript, Fluent UI, SQL Server via `mssql`, Auth.js) so it can move to Azure App Service later. The first deployment is an internal Windows computer behind nginx.

## Commands

```
pnpm dev              dev server on :3200
pnpm check            type check
pnpm test             unit tests (no database)
pnpm test:api         end-to-end API test against a running server (set BASE, start server with AUTH_ATTEMPTS=1000)
pnpm db:migrate       validate migration files offline
pnpm db:migrate:dev   apply pending migrations to the database in .env.local
```

After a change: `pnpm check && pnpm test && pnpm build`.

## Rules

- **Never commit or print `.env.local`.** It holds the database passwords and the sign-in key. It is git-ignored; keep it that way.
- Database access goes through `src/server/db.ts` only (`query`, `tx`), parameterized with `?`. No string-built SQL.
- Whoever is signed in comes from `getCurrentUser()` in `src/server/session.ts`. Do not read Auth.js directly elsewhere (this is the seam for Entra ID later).
- Schema changes are new numbered files in `migrations/` (`0001_name.sql`, ...). Never edit one that has been applied.
- Windows cannot build the standalone bundle (symlinks), so `output: 'standalone'` is opt-in via `NEXT_STANDALONE=1`; local and temp-host builds use `next start`.
- Do not run `taskkill /IM node.exe` or anything that kills processes by name; stop only the process listening on the app's port.
- Record what you change (code, schema, accounts, deploy steps) in `CHANGELOG.md`. `C:\APPS\NGINX.md` on the host is for nginx facts only (routes, ports, certs, config); log the nginx part there and link back here for the rest.

## Setting this up on a new Windows computer (the "new host" job)

When the user asks you to set this up / install it / move it to this computer, do this in order and report what you did:

1. **Check prerequisites** and tell the user what is missing instead of guessing: `node --version` must be 22 or newer (24 is fine for the temp host; Azure runs 22), `pnpm --version` (if missing: `corepack enable`), `git --version`, `sqlcmd -?`, and that SQL Server is running (`Get-Service *SQL*`) with TCP on port 1433 (`Get-NetTCPConnection -LocalPort 1433 -State Listen`). SQL Server must be reachable by Windows sign-in as an administrator (`sqlcmd -S .\SQLEXPRESS -E -C -Q "select IS_SRVROLEMEMBER('sysadmin')"` should print 1; adjust the instance name if it is not SQLEXPRESS).
2. **Get the code** (if not already here): `git clone https://github.com/auzi-rgb/Teamwork-Toolkit.git` then `git checkout nextjs-azure-ready`. If github.com is unreachable, ask the user for a zip of the project folder.
3. **Run the setup script** from the project folder: `.\scripts\setup-host.ps1`. If the user has a database backup, add `-RestoreFrom "<path to .bak>"`. If the SQL instance is not `.\SQLEXPRESS`, pass `-SqlInstance`. If setup fails, read the error; do not retry blindly.
4. **Verify**: start it (`pnpm start:local`), open http://localhost:3200, and confirm the sign-in page loads. Stop it afterwards unless the service is being installed.
5. **nginx**: find the existing config (`Get-Command nginx`, look for `nginx.conf` next to it). Do not overwrite existing server blocks. Add a new `server` block that proxies the chosen hostname to `http://127.0.0.1:3200` (headers `Host`, `X-Forwarded-For`, `X-Forwarded-Proto`), run `nginx -t`, then reload (`nginx -s reload`). Show the user the exact block before changing the file. If HTTPS is terminated there, set `AUTH_URL=https://<hostname>` in `.env.local` and restart the app.
6. **Keep it running**: `.\scripts\install-service.ps1 -OpenFirewall` needs an administrator PowerShell. If this session is not elevated, tell the user to run that one command themselves.
7. **Do not** push anything to GitHub, change other sites' nginx config, or touch other databases on the SQL Server.

## Making a backup (the "old host" job)

Run `.\scripts\backup.ps1` and tell the user the path it prints. The `.bak` file contains every person's results; never upload it anywhere or commit it.
