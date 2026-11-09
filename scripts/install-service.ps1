<#
.SYNOPSIS
  Keeps Teamwork Toolkit running: starts it when the computer starts and restarts it if it stops.

.DESCRIPTION
  Registers a Windows scheduled task (no extra software needed). Run in an administrator PowerShell, after
  scripts\setup-host.ps1 has built the app. Logs go to logs\app.log.

.EXAMPLE
  .\scripts\install-service.ps1 -OpenFirewall
.EXAMPLE
  .\scripts\install-service.ps1 -Remove
#>
[CmdletBinding()]
param(
  [string]$Name = 'Teamwork Toolkit',
  [string]$EnvFile = '.env.local',
  [switch]$OpenFirewall,
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { throw 'Run this in a PowerShell window opened as administrator.' }

if ($Remove) {
  Stop-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $Name -Confirm:$false -ErrorAction SilentlyContinue
  Remove-NetFirewallRule -DisplayName $Name -ErrorAction SilentlyContinue
  Write-Host "Removed '$Name'."
  return
}

if (-not (Test-Path (Join-Path $root '.next'))) { throw 'The app is not built yet. Run scripts\setup-host.ps1 (or pnpm build) first.' }
if (-not (Test-Path $EnvFile)) { throw "$EnvFile not found." }
$port = ((Get-Content $EnvFile | Where-Object { $_ -match '^PORT=' }) -replace '^PORT=', '' | Select-Object -First 1)
if (-not $port) { $port = '3200' }
$node = (Get-Command node).Source
New-Item -ItemType Directory -Force -Path (Join-Path $root 'logs') | Out-Null

$cmd = "`"$node`" node_modules\next\dist\bin\next start -H 127.0.0.1 -p $port >> logs\app.log 2>&1"
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c $cmd" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $Name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
if ($OpenFirewall) {
  Remove-NetFirewallRule -DisplayName $Name -ErrorAction SilentlyContinue
  New-NetFirewallRule -DisplayName $Name -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow | Out-Null
}
Start-ScheduledTask -TaskName $Name
Write-Host "Installed '$Name' on port $port. It starts at boot. Logs: $root\logs\app.log"
Write-Host 'Remove it with: .\scripts\install-service.ps1 -Remove'
