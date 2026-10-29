<#
.SYNOPSIS
  Sets up Teamwork Toolkit on a new computer: database, logins, .env.local, tables, build.

.DESCRIPTION
  Run from the project folder in PowerShell, as a Windows user who is an administrator (sysadmin) of the SQL Server.
  Needs Node 22, pnpm and a SQL Server (Express is fine) with TCP enabled. It creates the database and two SQL logins
  (app: read/write; migrate: schema changes), writes a new .env.local with random passwords and a random sign-in key,
  creates the tables, and builds the app.

  To move an existing installation, take a backup on the old computer (scripts\backup.ps1), copy the .bak file over,
  and pass it here with -RestoreFrom. The tables and all data come from the backup instead of being created empty.

.EXAMPLE
  .\scripts\setup-host.ps1
.EXAMPLE
  .\scripts\setup-host.ps1 -RestoreFrom C:\temp\teamwork-2026-10-29.bak -PublicUrl https://teamwork.city.example
#>
[CmdletBinding()]
param(
  [string]$SqlInstance = '.\SQLEXPRESS',  # how this script reaches SQL Server (Windows sign-in)
  [string]$SqlHost = 'localhost',         # how the app reaches it (TCP)
  [int]$SqlPort = 1433,
  [string]$Database = 'teamwork',
  [string]$LoginPrefix = 'tw',            # logins are <prefix>_app and <prefix>_migrator
  [int]$Port = 3200,                      # port the web app listens on
  [string]$PublicUrl = '',                # https://... address people will use, if it is served over HTTPS
  [string]$EnvFile = '.env.local',
  [string]$RestoreFrom = '',
  [switch]$SkipInstall,
  [switch]$SkipBuild,
  [switch]$Force                          # overwrite an existing env file
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

foreach ($v in @($Database, $LoginPrefix)) { if ($v -notmatch '^[A-Za-z0-9_]+$') { throw "'$v' may only contain letters, numbers and underscores." } }
if ((Test-Path $EnvFile) -and -not $Force) { throw "$EnvFile already exists. Use -Force to replace it (this makes new passwords, so the old ones stop working)." }
function Test-Visible([string]$p) { try { Test-Path $p -ErrorAction Stop } catch { $false } }
if ($RestoreFrom -and -not (Test-Visible $RestoreFrom)) { Write-Warning "Cannot see $RestoreFrom from this account; continuing, because SQL Server (not you) reads the file." }

# --- prerequisites ---
$nodeMajor = [int]((node --version) -replace '^v(\d+)\..*', '$1')
if ($nodeMajor -lt 22) { throw "Node 22 or newer is required (found $(node --version))." }
if ($nodeMajor -gt 22) { Write-Warning "Node $(node --version) is newer than the Node 22 that Azure App Service runs. It should work; do a final check on Node 22 before deploying to Azure." }
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) { throw 'pnpm is not installed. Run: corepack enable' }
if (-not (Get-Command sqlcmd -ErrorAction SilentlyContinue)) { throw 'sqlcmd is not installed (SQL Server command line tools).' }

function Invoke-Sql([string]$Query, [string]$Db = 'master') {
  sqlcmd -S $SqlInstance -E -C -b -d $Db -Q $Query
  if ($LASTEXITCODE -ne 0) { throw "SQL command failed: $Query" }
}
function New-Secret([int]$n) { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count $n | ForEach-Object { [char]$_ }) }

$app = "${LoginPrefix}_app"; $mig = "${LoginPrefix}_migrator"
$appPw = New-Secret 28; $migPw = New-Secret 28

# --- database ---
if ($RestoreFrom) {
  Write-Host "Restoring $Database from $RestoreFrom ..."
  $bak = [System.IO.Path]::GetFullPath($RestoreFrom)
  $files = sqlcmd -S $SqlInstance -E -C -b -h -1 -W -s '|' -Q "SET NOCOUNT ON; RESTORE FILELISTONLY FROM DISK = N'$bak'"
  if ($LASTEXITCODE -ne 0) { throw 'Could not read the backup file. SQL Server must be able to read it (copy it to a folder SQL Server can access, e.g. its Backup folder).' }
  $dir = (sqlcmd -S $SqlInstance -E -C -h -1 -W -Q "SET NOCOUNT ON; SELECT CAST(SERVERPROPERTY('InstanceDefaultDataPath') AS nvarchar(260))" | Select-Object -First 1).Trim()
  $move = @(); $i = 0
  foreach ($line in $files) {
    $c = $line -split '\|'
    if ($c.Count -lt 3) { continue }
    $ext = if ($c[2] -eq 'L') { 'ldf' } else { 'mdf' }
    $move += "MOVE N'$($c[0])' TO N'$dir${Database}_$i.$ext'"; $i++
  }
  Invoke-Sql "RESTORE DATABASE [$Database] FROM DISK = N'$bak' WITH REPLACE, $($move -join ', ')"
} else {
  Invoke-Sql "IF DB_ID(N'$Database') IS NULL CREATE DATABASE [$Database]"
}

# --- logins and users (passwords are always set fresh) ---
foreach ($l in @(@($app, $appPw), @($mig, $migPw))) {
  Invoke-Sql "IF SUSER_ID(N'$($l[0])') IS NULL CREATE LOGIN [$($l[0])] WITH PASSWORD = N'$($l[1])', CHECK_POLICY = OFF ELSE ALTER LOGIN [$($l[0])] WITH PASSWORD = N'$($l[1])'"
}
$users = @"
IF USER_ID(N'$app') IS NULL CREATE USER [$app] FOR LOGIN [$app] ELSE ALTER USER [$app] WITH LOGIN = [$app];
IF USER_ID(N'$mig') IS NULL CREATE USER [$mig] FOR LOGIN [$mig] ELSE ALTER USER [$mig] WITH LOGIN = [$mig];
ALTER ROLE db_datareader ADD MEMBER [$app];
ALTER ROLE db_datawriter ADD MEMBER [$app];
ALTER ROLE db_owner ADD MEMBER [$mig];
"@
Invoke-Sql $users $Database

# --- env file ---
$secret = [Convert]::ToBase64String([byte[]](1..32 | ForEach-Object { Get-Random -Maximum 256 }))
$lines = @(
  "PORT=$Port",
  "SQL_SERVER=$SqlHost", "SQL_PORT=$SqlPort", "SQL_DATABASE=$Database",
  "SQL_USER=$app", "SQL_PASSWORD=$appPw",
  'SQL_ENCRYPT=false', 'SQL_TRUST_CERT=true',
  "SQL_USER_MIGRATE=$mig", "SQL_PASSWORD_MIGRATE=$migPw",
  "AUTH_SECRET=$secret"
)
if ($PublicUrl) { $lines += "AUTH_URL=$PublicUrl" }
Set-Content -Path $EnvFile -Value $lines -Encoding ascii
Write-Host "Wrote $EnvFile"

# --- tables, dependencies, build ---
if (-not $SkipInstall) { pnpm install --frozen-lockfile; if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed' } }
node scripts/migrate.mjs --target dev --expect-database $Database --env $EnvFile
if ($LASTEXITCODE -ne 0) { throw 'Migration failed' }
if (-not $SkipBuild) { pnpm build; if ($LASTEXITCODE -ne 0) { throw 'Build failed' } }

Write-Host ''
Write-Host "Done. Start it with: pnpm start:local   (then open http://localhost:$Port)"
Write-Host 'To keep it running after a restart: run scripts\install-service.ps1 as administrator.'
