# Teamwork Toolkit

Web version of the TEAMWORK presentation and guide, styled after the guide (Tahoma, dark red bars, the guide's graphics).
Supervisors work through the lessons, then the team takes three assessments (Five Dysfunctions, Ideal Team Player, Languages of Appreciation), and the supervisor gets a combined report and builds an agenda for the team.

Built on the same stack as A3 Online so it can move to Azure App Service with configuration changes only. See [AZURE.md](AZURE.md).

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript, Node 22 |
| UI | Fluent UI, TanStack Query, plain REST API routes under `src/app/api` |
| Database | SQL Server through the `mssql` driver, hand-written T-SQL, no ORM |
| Migrations | Numbered `.sql` files in `migrations/`, applied by `scripts/migrate.mjs` |
| Sign-in | Auth.js (next-auth v5), Credentials provider today, Entra ID later |

## Run it locally

Needs Node 22, pnpm, and a SQL Server (Express is fine).

1. `pnpm install`
2. Create a database and two logins (an app login with read/write, a migration login with db_owner), then copy `.env.example` to `.env.local` and fill it in.
3. `pnpm db:migrate:dev` to create the tables.
4. `pnpm dev` and open http://localhost:3200

For a production-style run: `pnpm build` then `pnpm start:local`.

Setting this up on another computer, keeping it running, and moving it later are covered in [HOSTING.md](HOSTING.md) (`scripts/setup-host.ps1`, `install-service.ps1`, `backup.ps1`).

Put it behind HTTPS (IIS, nginx, or any reverse proxy) before real use, and set `AUTH_URL` to the public address so the session cookie is marked Secure. Run it as a service (Task Scheduler, NSSM, or PM2) so it restarts after a reboot.

## What each person sees

**Supervisor:** left menu with Home (learning dashboard plus who on the team has signed in and what they have done), Overview, Learn (13 lessons and 2 exercises), Assessments, My team (combined report per assessment with high and low points and an appreciation-language summary, plus each person's results), Build agenda, and Settings (team name, invite code, sign-up switch, lesson gate, create accounts, reset passwords, remove people).
Assessments and exercises unlock after all lessons are finished (switchable in Settings).

**Team member:** lands on a simple Overview of the three books, then Home shows the three assessments and when each was finished. Finished assessments go to the supervisor. Members get the same class but never have to finish it.

**Site administrator:** belongs to no team and sees only the admin area: People (create supervisors, each with a new team of their own, and standard users on an existing team; reset anyone's password), Site settings (switch public supervisor sign-up on or off), and Page text (open a lesson, the overview or an assessment drawn exactly as people see it, and click the pencil by any text to edit it; it saves as you type and when you close the box. Images, scoring and the dimension and language names are fixed, and every edit can be reset to the original. Text that is not drawn on the page, such as image descriptions and result advice, is listed under the page). Create the first administrator with `scripts/create-admin.mjs` (see [HOSTING.md](HOSTING.md)).

Accounts created or reset by a supervisor or the administrator have a temporary password that must be changed at first sign-in. The email address is the user name; no verification email is sent.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on :3200 |
| `pnpm check` | Type check |
| `pnpm test` | Unit tests (no database needed) |
| `pnpm test:api` | 47-check end-to-end test against a running server (`BASE=http://localhost:3200`, start the server with `AUTH_ATTEMPTS=1000`) |
| `pnpm db:migrate` | Validate migration files offline |
| `pnpm db:migrate:dev` | Apply pending migrations to the database in `.env.local` |

After a change: `pnpm check && pnpm test && pnpm build`.

## Where things are

- `src/server/db.ts` the only code that talks to SQL Server (`query`, `tx`)
- `src/server/auth.ts` and `session.ts` Auth.js setup and `getCurrentUser()`, the single place that knows who is signed in
- `src/server/*.ts` the rules: people, lessons and the gate, results and the team report
- `src/shared/` lessons, exercises, assessment questions and scoring (used by both server and UI)
- `src/app/api/` REST routes, `src/app/(app)/` the signed-in pages, `src/app/login/`
- `migrations/` the database schema, one numbered file per change

## Adding a schema change

Add `migrations/0001_short_name.sql` (next number), run `pnpm db:migrate`, then `pnpm db:migrate:dev`. Never edit a migration that has been applied.
