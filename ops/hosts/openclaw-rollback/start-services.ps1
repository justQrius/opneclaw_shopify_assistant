[CmdletBinding()]
param(
    [string]$RemoteHost = "143.110.219.117",
    [string]$User = "root",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptPath = Join-Path $PSScriptRoot "start-services.sh"

if (-not (Test-Path -LiteralPath $scriptPath)) {
    throw "Missing script: $scriptPath"
}

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "Missing SSH key: $KeyPath"
}

$scpArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$sshArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$remoteTarget = "$User@$RemoteHost"
$remoteScriptPath = "/tmp/openclaw-rollback-start.sh"

& scp @scpArgs $scriptPath "${remoteTarget}:$remoteScriptPath"
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

& ssh @sshArgs $remoteTarget "tr -d '\r' < $remoteScriptPath > ${remoteScriptPath}.lf && mv ${remoteScriptPath}.lf $remoteScriptPath && chmod +x $remoteScriptPath && bash $remoteScriptPath"
$exitCode = $LASTEXITCODE
& ssh @sshArgs $remoteTarget "rm -f $remoteScriptPath"
exit $exitCode
