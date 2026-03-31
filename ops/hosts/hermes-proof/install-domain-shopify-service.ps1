[CmdletBinding()]
param(
    [string]$RemoteHost = "142.93.157.121",
    [string]$User = "root",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$RemoteScriptPath = "/tmp/hermes-install-domain-shopify-service.sh"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptPath = Join-Path $PSScriptRoot "install-domain-shopify-service.sh"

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

& ssh @sshArgs $remoteTarget "tr -d '\r' < $RemoteScriptPath > ${RemoteScriptPath}.lf && mv ${RemoteScriptPath}.lf $RemoteScriptPath && chmod +x $RemoteScriptPath && bash $RemoteScriptPath"
$exitCode = $LASTEXITCODE
& ssh @sshArgs $remoteTarget "rm -f $RemoteScriptPath"
exit $exitCode
