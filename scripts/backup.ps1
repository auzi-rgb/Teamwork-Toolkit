<#
.SYNOPSIS
  Backs up the Teamwork Toolkit database to one .bak file (everything: teams, people, progress, results).

.DESCRIPTION
  Run as a Windows user who is an administrator of the SQL Server. The file is written by SQL Server itself, so the
  folder has to be one the SQL Server service can write to. By default that is SQL Server's own Backup folder.
  Restore it on this or another computer with scripts\setup-host.ps1 -RestoreFrom <file>.

.EXAMPLE
  .\scripts\backup.ps1
.EXAMPLE
  .\scripts\backup.ps1 -To D:\SqlBackups
#>
[CmdletBinding()]
param(
  [string]$SqlInstance = '.\SQLEXPRESS',
  [string]$EnvFile = '.env.local',
  [string]$Database = '',
  [string]$To = ''
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not $Database) {
  if (-not (Test-Path $EnvFile)) { throw "Pass -Database, or run from a folder with $EnvFile." }
  $Database = ((Get-Content $EnvFile | Where-Object { $_ -match '^SQL_DATABASE=' }) -replace '^SQL_DATABASE=', '' | Select-Object -First 1)
}
if ($Database -notmatch '^[A-Za-z0-9_]+$') { throw "Bad database name '$Database'." }

if (-not $To) {
  $To = (sqlcmd -S $SqlInstance -E -C -h -1 -W -Q "SET NOCOUNT ON; SELECT CAST(SERVERPROPERTY('InstanceDefaultBackupPath') AS nvarchar(260))" | Select-Object -First 1).Trim()
  if (-not $To -or $To -eq 'NULL') { throw 'Could not find the default backup folder. Pass -To <folder SQL Server can write to>.' }
}
$file = Join-Path $To ("{0}-{1}.bak" -f $Database, (Get-Date -Format 'yyyy-MM-dd-HHmm'))
sqlcmd -S $SqlInstance -E -C -b -Q "BACKUP DATABASE [$Database] TO DISK = N'$file' WITH INIT, CHECKSUM"
if ($LASTEXITCODE -ne 0) { throw 'Backup failed.' }
Write-Host "Backup written: $file"
