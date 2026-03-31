[CmdletBinding()]
param(
    [string]$RemoteHost = "142.93.157.121",
    [string]$User = "root",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$RemoteScriptPath = "/tmp/hermes-install-refresh-schedule.sh",
    [string]$ScheduleId,
    [string]$Cron,
    [string]$Interval,
    [string]$RemainingActions,
    [string]$Timezone
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptPath = Join-Path $PSScriptRoot "install-refresh-schedule.sh"

if (-not (Test-Path -LiteralPath $scriptPath)) {
    throw "Missing script: $scriptPath"
}

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "Missing SSH key: $KeyPath"
}

$scpArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$sshArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$remoteTarget = "$User@$RemoteHost"

& scp @scpArgs $scriptPath "${remoteTarget}:$RemoteScriptPath"
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

$envParts = @()
if ($ScheduleId) { $envParts += "OWNER_REFRESH_BRIEF_SCHEDULE_ID='$ScheduleId'" }
if ($Cron) { $envParts += "OWNER_REFRESH_BRIEF_CRON='$Cron'" }
if ($Interval) { $envParts += "OWNER_REFRESH_BRIEF_INTERVAL='$Interval'" }
if ($RemainingActions) { $envParts += "OWNER_REFRESH_BRIEF_SCHEDULE_REMAINING_ACTIONS='$RemainingActions'" }
if ($Timezone) { $envParts += "OWNER_REFRESH_BRIEF_TIMEZONE='$Timezone'" }
$envPrefix = if ($envParts.Count -gt 0) { ($envParts -join " ") + " " } else { "" }

& ssh @sshArgs $remoteTarget "tr -d '\r' < $RemoteScriptPath > ${RemoteScriptPath}.lf && mv ${RemoteScriptPath}.lf $RemoteScriptPath && chmod +x $RemoteScriptPath && ${envPrefix}bash $RemoteScriptPath"
$exitCode = $LASTEXITCODE
& ssh @sshArgs $remoteTarget "rm -f $RemoteScriptPath"
exit $exitCode
