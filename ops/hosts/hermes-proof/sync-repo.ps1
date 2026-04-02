[CmdletBinding()]
param(
    [string]$RemoteHost = "142.93.157.121",
    [string]$User = "root",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$RemoteRepoPath = "/srv/openclaw_assistant_business",
    [string]$RepoRoot
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $RepoRoot) {
    $RepoRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
}

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "Missing SSH key: $KeyPath"
}

$sshArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$scpArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$remoteTarget = "$User@$RemoteHost"

Push-Location $RepoRoot
$tempArchive = Join-Path $env:TEMP "hermes-proof-working-tree-$PID.tar"
$remoteArchive = "/tmp/hermes-proof-working-tree-$PID.tar"

try {
    & tar -cf $tempArchive --exclude=.git --exclude=node_modules --exclude=tmp/runtime-research/repos --exclude=ops/__pycache__ .
    if ($LASTEXITCODE -ne 0) {
        throw "working-tree archive creation failed"
    }

    & scp @scpArgs $tempArchive "${remoteTarget}:$remoteArchive"
    if ($LASTEXITCODE -ne 0) {
        throw "scp failed: $tempArchive -> $remoteArchive"
    }

    $remoteCommand = @(
        "rm -rf $RemoteRepoPath",
        "mkdir -p $RemoteRepoPath",
        "tar -xf $remoteArchive -C $RemoteRepoPath",
        "rm -f $remoteArchive",
        "chown -R hermes:hermes $RemoteRepoPath"
    ) -join " && "

    & ssh @sshArgs $remoteTarget $remoteCommand
    if ($LASTEXITCODE -ne 0) {
        throw "remote sync failed"
    }
}
finally {
    if (Test-Path -LiteralPath $tempArchive) {
        Remove-Item -LiteralPath $tempArchive -Force
    }
    Pop-Location
}
