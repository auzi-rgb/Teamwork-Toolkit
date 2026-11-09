# Hosting Teamwork Toolkit on a computer (and moving it to another)

Everything the app needs lives in two places: **the code** (this repository) and **one SQL Server database**. Moving it is: set up the new computer, restore the database, start the app.

## Easiest way: let Claude Code do it

`CLAUDE.md` in this repo tells Claude Code how to set this up. On the new computer, open Claude Code in an empty folder and paste:

> Clone https://github.com/auzi-rgb/Teamwork-Toolkit.git, check out the nextjs-azure-ready branch, read CLAUDE.md and HOSTING.md, and set Teamwork Toolkit up on this computer following the new-host steps. Check prerequisites first and tell me what is missing. Show me the nginx change before you make it.

To bring the data over, first ask Claude Code on the old computer: *"Make a backup of the Teamwork database with scripts\backup.ps1 and tell me the file path."* Copy that `.bak` file to the new computer and add this to the prompt above: *"Restore the data from <path to .bak>."*

The manual steps below do the same thing.

## What the new computer needs

1. **Node 22 or newer** (https://nodejs.org; Azure runs 22, newer versions are fine for a local host). Check with `node --version`.
2. **pnpm**: run `corepack enable` once.
3. **SQL Server** (Express is fine) with TCP/IP enabled on port 1433, and the SQL command-line tools (`sqlcmd`). You need to be a SQL Server administrator while setting up.
4. **Git**, to download the code (or copy the project folder).

## First install (empty system)

```powershell
git clone https://github.com/auzi-rgb/Teamwork-Toolkit.git
cd Teamwork-Toolkit
git checkout nextjs-azure-ready
.\scripts\setup-host.ps1
pnpm start:local
```

`setup-host.ps1` creates the database and two SQL logins, writes `.env.local` with random passwords and a random sign-in key, creates the tables, installs packages and builds the app. Open http://localhost:3200 and choose **Create account** as a supervisor to start.

**The site administrator.** Create one with a temporary password (read from an environment variable, so it is not left in shell history or a file). They must choose their own at first sign-in:

```powershell
$env:ADMIN_PASSWORD = '<temporary password>'
node scripts/create-admin.mjs --email admin@example.gov
Remove-Item Env:\ADMIN_PASSWORD
```

For a forgotten administrator password, run the same command with `--reset` (it works only on an administrator account). The administrator creates supervisors and standard users, can switch public supervisor sign-up off, and edits page text. Page text edits are stored in the database (`content_overrides`), so they move with the backup.

If SQL Server is a named instance other than `.\SQLEXPRESS`, or a remote server, use `-SqlInstance` (how the script reaches it) and `-SqlHost` (how the app reaches it). `.\scripts\setup-host.ps1 -?` lists every option.

## Keep it running

In a PowerShell window **opened as administrator**:

```powershell
.\scripts\install-service.ps1 -OpenFirewall
```

This registers a Windows scheduled task that starts the app at boot and restarts it if it stops (log: `logs\app.log`). `-Remove` undoes it. After updating the code: `git pull`, `pnpm install`, `pnpm db:migrate:dev` (see below), `pnpm build`, then restart the task (`Restart-ScheduledTask`, or stop and start it).

## Use a real address and HTTPS

People should reach it by a name such as `https://teamwork.<your-domain>`, not `localhost:3200`. Put a reverse proxy in front (IIS with URL Rewrite, nginx, or whatever the City already uses for internal sites) that terminates HTTPS and forwards to port 3200. Then set `AUTH_URL=https://teamwork.<your-domain>` in `.env.local` (or pass `-PublicUrl` to `setup-host.ps1`) and restart. Until that is set, the sign-in cookie is not marked Secure.

## Moving to another computer

On the **old** computer:

```powershell
.\scripts\backup.ps1
```

It writes one `.bak` file (by default into SQL Server's own Backup folder, and prints the path) holding every team, person, lesson record and result. Copy that file to the new computer, somewhere SQL Server can read (its own Backup folder is simplest).

On the **new** computer, install the prerequisites, get the code, then:

```powershell
.\scripts\setup-host.ps1 -RestoreFrom "D:\SqlBackups\teamwork-2026-10-29-1030.bak"
pnpm start:local
```

The database comes back with all its data, new database logins are created, and a new `.env.local` is written. Everyone's accounts still work: passwords are stored as hashes inside the database. Everyone is asked to sign in again, because the sign-in key is new. Then run `install-service.ps1`, point the web address at the new computer, and turn the old one off.

Make `backup.ps1` a regular scheduled task (daily is plenty) and copy the files off the computer.

## Updating the database design

Schema changes are numbered files in `migrations/`. After pulling new code, run `pnpm db:migrate:dev`; it applies only the ones not yet applied. Take a backup first.

## If something goes wrong

- **Cannot connect to the database:** SQL Server needs TCP/IP enabled (SQL Server Configuration Manager, restart the service) and the `SQL_*` values in `.env.local` must match. `sqlcmd -S localhost,1433 -U <SQL_USER> -P <password> -d <database> -Q "select 1"` tests them.
- **Everyone is signed out after a restart:** that happens only if `AUTH_SECRET` changed. Keep `.env.local` safe and back it up with the database.
- **A forgotten supervisor password:** another supervisor can reset it only for members. For a supervisor, set a new password directly in the database with a bcrypt hash, or ask whoever manages the server; there is no email reset by design.
- **Moving to Azure later:** see [AZURE.md](AZURE.md).
