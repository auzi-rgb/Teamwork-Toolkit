# Changelog

What changed in Teamwork Toolkit and on the host it runs on: code, database schema, accounts, deploy steps.
Newest first. How nginx serves the app (routes, ports, certs, config) is **not** recorded here; that is
`C:\APPS\NGINX.md` on the host. Keep the two apart: nginx facts there, everything else here.

## 2026-12-31: semver 7.8.6

semver 7.8.5 -> 7.8.6 (node-semver ReDoS in range parsing, medium on george / apps). Lockfile only: it comes in through
jsonwebtoken and sharp. Checked on a clone: typecheck, 21 tests, next build, `pnpm audit` clean.

## 2026-12-15: mssql 12 (tedious fix)

george / apps flagged a high advisory in tedious, the SQL Server driver under mssql: "Infinite Loop in
OutgoingMessageStream via ENVCHANGE PACKET_SIZE" (GHSA-2mw9-3rwf-qwcg), fixed only in tedious 20.4.1 and later.
mssql 11 pins tedious 18, so mssql `^11.0.1` → `^12.8.4` (and dev `@types/mssql` `^9.1.7` → `^12.3.2`); the
lockfile now has one tedious, 20.4.4. mssql 12's one breaking change (config objects are no longer cloned) and
tedious 20's (Node 22 or newer) don't affect this app: `src/server/db.ts` never changes its config after use, and
the host runs Node 24. No code changes. Tested on a clone: type check clean, 21 unit tests pass, migrations
check, audit clean, `next build` gives the same 40 routes, the /teamwork smoke test answers as before, and the new
driver reaches the local SQL Server and gets "Login failed" for a made-up login, both encrypted and not.
Deploy: `C:\APPS\teamwork-mssql12-20261215.ps1` (admin; rebuilds in place, down about 2 minutes; rolls back
unless `/api/me`, which reads the database, answers 200).

## 2026-12-14: minor and patch updates

george / apps' package health showed 1 minor and 4 patch updates behind; all are in: @fluentui/react-components
9.75.3, @fluentui/react-icons 2.0.348, @tanstack/react-query 5.108.7, and (dev) @types/react 19.3.3, tsx 4.23.16.
No code changes. Tested on a clone: type check clean, 21 unit tests pass, audit clean, and `next build` gives the
same 40 routes. The old and new builds, started side by side with /teamwork and no database, answered the same
(login, sign-in providers, csrf, CSS and script 200; `/api/me` 500 without a database; 404 for a missing page).
Deploy: `C:\APPS\teamwork-update-deps-20261214.ps1` (admin; rebuilds in place, down about 2 minutes).

## 2026-12-14: vite 7.3.8 (tests only)

vitest 4 brought in vite 7.3.7, which has CVE-2026-140097 (GHSA-p4f5-76q4-ffq7): a flaw in Vite's development
server, added to CISA's actively-exploited list on 2026-12-11. `pnpm audit` doesn't report it yet; george / apps
flagged it from CISA's list. A pnpm override (`vite: ^7.3.8` in `pnpm-workspace.yaml`) lifts it to 7.3.8. vite is
used only by vitest here, and Teamwork never runs a Vite development server, so the site was not exposed.
Lockfile: vite and its own entries only. Tested on a clone: type check clean, 21 unit tests pass, audit clean.

## 2026-12-11: vitest 4 (tests only)

`pnpm audit`: 3 moderate → none. vitest `^3.0.0` → `^4.1.12` (devDependency; fixes GHSA-82fw-gwwq-j7x9 and
GHSA-qxg6-89mg-rqv8 in vitest and @vitest/mocker). vitest 4 no longer uses tinypool, so the `tinypool` override in
`pnpm-workspace.yaml` is removed. The lockfile changes only vitest and its own helpers; next and the app's runtime
packages are unchanged, so the running site is not affected.

Tested on a clone: type check clean, the same 21 unit tests pass on vitest 4 as on vitest 3, `next build` compiles.
Nothing to deploy.

## 2026-12-09 (2): Next.js 15.5.29

`pnpm audit`: 6 moderate → 3, all vitest (tests only; fixed in vitest 4, a major upgrade not done yet). Lockfile only:
next and its `@next/*` packages 15.5.28 → 15.5.29, inside the existing `^15.5.26` range. Fixes three Next.js
advisories: the SVG check in image optimization, HttpOnly cookies on Edge routes, and cross-client response injection
when forwarding fetched responses.

Tested on a clone against the previous build: type check, 21 unit tests, build (same 40 routes), and `next start`
under `/teamwork` with no database answering the same. (A clone has no `.env.local`, so `NEXT_PUBLIC_BASE_PATH`
must also be set when **starting** it, not only when building: `next start` re-reads `next.config.js`.) Deployed
the same day with `C:\APPS\teamwork-update-deps-20261209b.ps1`; backup in
`C:\APPS\teamwork-backup-deps-20261209-161445`. Checked after: `/teamwork/login` 200, `/api/me` 200.

## 2026-12-09: Dependency security update

`pnpm audit`: 2 critical / 3 high → 0 / 0 (6 moderate left). `package.json` is unchanged; only the lockfile and
`pnpm-workspace.yaml` (two `overrides`):

- `next>postcss: ^8.5.18`. Next 15 pins postcss to exactly 8.4.31; Next 16 uses 8.5 itself, so **drop this override
  when upgrading Next**.
- `tinypool: ^2.1.2` (vitest 3, tests only).
- `@azure/identity` 4.14.1 within its range (under mssql → tedious), so `@azure/msal-node` 7.2.

Tested on a clone against the previous build: type check, 21 unit tests, build (same 40 routes), and `next start`
with an unreachable database answering the same (pages, assets, auth providers, a refused sign-in). Deployed the same
day with `C:\APPS\teamwork-update-deps.ps1` (stop task, install, rebuild in place, start; about 44 s down). Backup in
`C:\APPS\teamwork-backup-deps-20261209-130648`. No migration. Checked after: `/teamwork/login` 200, `/api/me` 200.
The machine's Node went from 24.16.0 to 24.23.0 the same day.

## 2026-11-09 (4): Page text is edited on the page itself

Replaces the field-by-field form in the admin "Page text" editor. The admin now sees the page exactly as people see
it, with a small pencil by each piece of text.

- **Click a pencil** to open a small box with that text. Typing **saves automatically** (about 0.7 s after the last
  keystroke) and closing the box (the X, Escape, or clicking away) saves at once, so nothing typed is lost. The page
  updates live as you type. Each box has "Reset to original". The bar above shows "Saving..." / "All changes saved",
  and there is a "Show pencils" switch and "Reset page".
- **Same code as the user pages.** The lesson, overview, assessment and list-card layouts moved into
  `src/components/views.tsx` and both the user pages and the editor render them, so the preview cannot drift from
  what people see. Editable text is marked with `<T path="...">` (`src/components/editable.tsx`); for everyone but the
  admin editor `<T>` renders just its text, so the user pages are unchanged. List keys changed from the text itself to
  the index, so editing a line does not remount it.
- Each lesson and assessment also shows how it appears in the class / assessments list. Text that is not drawn on
  the page (image descriptions, result advice, language descriptions) stays editable under "Other text for this page".
- The three answer labels (Usually / Sometimes / Rarely) get pencils only under the first question; they are one
  text each and repeat under every question.
- `GET /api/admin/content/doc` now also returns `content`, the page with edits applied.
- Checked: type check, build, 21 unit tests, `tests/api.mjs` 81 checks, and in a browser: autosave without any click,
  save when closing straight after typing, links in the preview do not leave the editor, and the lesson, class list,
  overview and assessment pages as a standard user (structure, answers, edited text shown, no editor markup).
- Lesson: this test run touched the live database (the tests share it with the real admin), which is why
  `tests/api.mjs` now warns that its admin section flips the sign-up switch and edits page text.

## 2026-11-09 (3): Site administrator (`874b5ef`)

A new `admin` role that belongs to no team and runs the site.

- **People** (`/admin/users`): create a supervisor (with a new team they can rename and invite people to) or a
  standard user on an existing team; reset anyone's password. Everyone created or reset must choose a new password
  at first sign-in.
- **Site settings** (`/admin/settings`): switch public supervisor sign-up off. On by default. Enforced on the
  server; the login page hides the option (`/api/me` now returns `signup.supervisor`).
- **Page text** (`/admin/content`): edit the wording of the lessons, exercises, overview and assessment questions.
  Edits are `{ "path": "text" }` per document in the `content_overrides` table, laid over the built-in text by
  `src/server/content.ts`, so any edit can be reset. Only text fields are editable (`src/shared/textedit.ts`):
  ids, image files, scoring and the number of items cannot change, and dimension and language names are fixed
  because they are stored inside each person's results. A unit test rewrites every editable field of every
  assessment and checks the scoring comes out identical.
- **Schema, `migrations/0001_admin_role_site_settings_content.sql`:** `users.role` gains `admin`; `users.team_id`
  becomes nullable (still required for every role except admin); new tables `site_settings` and
  `content_overrides`. Additive: the previous build keeps working until redeployed.
- **Server:** `session.ts` gains `requireAnyUser`, `requireAdmin` and a `TeamUser` type. `requireUser` now refuses
  an admin (no team). `/api/password` accepts any signed-in user.
- **`scripts/create-admin.mjs`:** creates the first administrator (temporary password read from `ADMIN_PASSWORD`,
  never the command line) and can `--reset` an administrator's forgotten password.
- **Tests:** 21 unit tests (11 new); `tests/api.mjs` has 38 new admin checks (run with a throwaway admin, see the
  warning in the file); browser check of the admin pages.
- **Not built:** a "default role" setting (not needed), removing users from the admin page, creating more admins
  from the page.

Deployed on the host the same day: backup taken first (`teamwork-2026-11-09-1110.bak`), migration `0001` applied,
app rebuilt, the **Teamwork Toolkit** scheduled task restarted by an administrator. The new code was confirmed live
because `/api/me` returns the `signup` field. The first administrator was created with `create-admin.mjs`; test
data from verification was deleted.

## 2026-11-09 (2): Serve under a base path, and scope the cookies (`002f55b`)

So the app can sit at a path such as `/teamwork/` next to other apps on one address.

- `next.config.js` sets `basePath` from `NEXT_PUBLIC_BASE_PATH`. It is read at **build** time, so rebuild after
  changing it. Unset means the site root, as before (so Azure is unaffected).
- `src/lib/base.ts` (`BASE`, `withBase`) adds the prefix where Next does not: the `fetch()` in `src/lib/api.ts` and
  the plain `<img src>` tags. Next's own `<Link>`, router calls and `/_next/` assets add it automatically.
- The Auth.js session and callback-url cookies are scoped to the base path (`Path=/teamwork`) so they are not sent
  to other apps on the same origin. Name, `HttpOnly`, `Secure` and `SameSite` keep their defaults. Checked on the
  live HTTPS address: sign-up sets both cookies with `Path=/teamwork; Secure; HttpOnly; SameSite=lax`, and sign-out
  clears the session cookie with the same path.
- `scripts/install-service.ps1` starts `next start` with `-H 127.0.0.1`, so the port is closed to the network and
  only the reverse proxy can reach it.
- `.env.local` on the host: `NEXT_PUBLIC_BASE_PATH=/teamwork`, `AUTH_URL=https://192.168.44.128` (origin only; the
  path comes from the base path).

## 2026-11-09 (1): Hosting on TSTPHYAT

- Runs as the scheduled task **Teamwork Toolkit** (SYSTEM, boot trigger, restart on failure), not as an NSSM service
  like the other apps on the host. Port 3201, bound to `127.0.0.1`. Log: `logs\app.log`.
- Database `teamwork` on SQL Server Express (`.\SQLEXPRESS`, TCP 1433, mixed-mode sign-in). It was restored from
  `teamwork_dev-2026-10-29-1136.bak`, which held one empty team (id 8, "Move test") and no users.
- Reboot survival of the task has not been tried.

## 2026-10-29: First setup on this host

- Node 24 accepted for the temporary host (`f3fe921`); pnpm 12.16.1 reinstalled at user level; SQL Server Express
  installed; `scripts\setup-host.ps1` run with the restore above.
