param(
    [string]$RemoteHost = "143.110.219.117",
    [string]$User = "root",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$RuntimeUser = "",
    [string]$RemoteScriptPath = "/tmp/check-host-viability-wp032.sh"
)

$scriptPath = Join-Path $PSScriptRoot "check-host-viability.sh"

if (-not (Test-Path $scriptPath)) {
    throw "Missing script: $scriptPath"
}

if (-not (Test-Path $KeyPath)) {
    throw "Missing SSH key: $KeyPath"
}

$scpArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$sshArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$remoteTarget = "$User@$RemoteHost"

& scp @scpArgs $scriptPath "${remoteTarget}:$RemoteScriptPath"
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

$runtimeUserPrefix = ""
if ($RuntimeUser) {
    $runtimeUserPrefix = "RUNTIME_USER=$RuntimeUser "
}

& ssh @sshArgs $remoteTarget "tr -d '\r' < $RemoteScriptPath > ${RemoteScriptPath}.lf && mv ${RemoteScriptPath}.lf $RemoteScriptPath && chmod +x $RemoteScriptPath && ${runtimeUserPrefix}bash $RemoteScriptPath"
$exitCode = $LASTEXITCODE
& ssh @sshArgs $remoteTarget "rm -f $RemoteScriptPath"
exit $exitCode
