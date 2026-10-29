# Moving to Azure App Service

The app is built so that moving to Azure is configuration, not a rewrite. This is the list of what changes, in the order to do it.
A3 Online (`A3_Online/A3-Online/.claude/DEPLOY.md`) is the reference for how the City's App Service, Key Vault and pipeline are set up.

## What already matches A3 Online

| Thing | Here | A3 Online |
|---|---|---|
| Runtime | Node 22 (`.nvmrc`, `engines`) | Node 22 LTS |
| Framework | Next.js 15 App Router, React 19 | same |
| UI | Fluent UI + TanStack Query, REST routes | same |
| Package manager | pnpm (pinned in `packageManager`) | same |
| Database engine | SQL Server (`mssql`, T-SQL) | Azure SQL (`mssql`) |
| Migrations | `migrations/NNNN_name.sql` + `scripts/migrate.mjs` with `--target` and `--expect-database` guards | same pattern |
| Env check at start | `src/instrumentation.ts` | same idea |
| Auth library | Auth.js (next-auth 5 beta) | same |
| Env var names | `SQL_SERVER`, `SQL_DATABASE`, `SQL_USER`, `SQL_PASSWORD(_B64)`, `SQL_ENCRYPT`, `AUTH_SECRET` | same |

## Steps

1. **Database.** Create an Azure SQL database and a contained user for the app (`db_datareader` + `db_datawriter`, no DDL) and one for migrations (`db_owner`), as A3 does. Set `SQL_SERVER`, `SQL_DATABASE`, `SQL_USER`, `SQL_PASSWORD`, and remove `SQL_ENCRYPT` and `SQL_TRUST_CERT` (Azure SQL needs encryption and a trusted certificate). Put the passwords in Key Vault and reference them from App Settings.
2. **Schema.** Run `node scripts/migrate.mjs --target prod --expect-database <name>` with the `*_PROD` variables set, or let the pipeline do it. The same `migrations/*.sql` files apply unchanged: nothing in them is specific to SQL Server Express.
3. **Existing data** (if the local database already holds real teams). The tables copy across with `bcp` or an Azure Data Studio export. Password hashes are bcrypt and work as they are.
4. **Pipeline.** Copy A3's `azure-pipelines.yml` and change the names. The build step must set `NEXT_STANDALONE=1` (see `next.config.js`) and ship `.next/standalone` plus `.next/static` and `public`, the same as A3. Set `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.
5. **App Settings.** `AUTH_SECRET` (new random value per environment), `AUTH_URL` (the public address), the `SQL_*` values, `NODE_ENV` unset.
6. **Entra sign-in** (when it is approved). In `src/server/auth.ts` add the `MicrosoftEntraID` provider next to Credentials, using `AUTH_MICROSOFT_ENTRA_ID_ID/SECRET/ISSUER`, and a `signIn` callback that finds the `users` row by email (or creates it, joining the team by directory group). Nothing else reads Auth.js directly: pages and routes use `getCurrentUser()` in `src/server/session.ts`, so roles and teams keep working. `users.pw_hash` is already nullable for accounts that only sign in through Entra. Then hide the sign-up, password and "create account" screens the way A3 gates its break-glass password login behind an env flag.
7. **Smoke test.** Run `pnpm test:api` against the deployed dev site (set `BASE`, and `AUTH_ATTEMPTS=1000` on that dev app only).

## Known differences to check

- Throttling and sessions: the sign-in throttle is in memory, so it is per instance. Fine for one App Service instance; use a shared store if the plan scales out.
- Timestamps are stored as UTC `DATETIME2`; the API returns epoch milliseconds, so nothing depends on the server's time zone.
- Windows builds cannot create the symlinks `output: 'standalone'` needs, which is why it is opt-in. Build the artifact on the Linux pipeline agent.
