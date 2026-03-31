[CmdletBinding()]
param(
    [string]$RemoteHost = "142.93.157.121",
    [string]$User = "root",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$RemoteScriptPath = "/tmp/hermes-install-shopify-plugin.sh",
    [string]$RemotePluginArchive = "/tmp/hermes-shopify-broker-plugin.tar"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptPath = Join-Path $PSScriptRoot "install-hermes-shopify-plugin.sh"

if (-not (Test-Path -LiteralPath $scriptPath)) {
    throw "Missing script: $scriptPath"
}

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "Missing SSH key: $KeyPath"
}

$repoRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
$pluginSource = Join-Path $repoRoot "runtime\hermes\plugins\shopify_broker"
if (-not (Test-Path -LiteralPath $pluginSource)) {
    throw "Missing plugin source: $pluginSource"
}

$scpArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$sshArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$remoteTarget = "$User@$RemoteHost"

Push-Location $repoRoot
$tempArchive = Join-Path $env:TEMP "hermes-shopify-broker-plugin-$PID.tar"

try {
    & tar -cf $tempArchive -C (Split-Path -Parent $pluginSource) (Split-Path -Leaf $pluginSource)
    if ($LASTEXITCODE -ne 0) {
        throw "plugin archive creation failed"
    }

    & scp @scpArgs $scriptPath "${remoteTarget}:$RemoteScriptPath"
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }

    & scp @scpArgs $tempArchive "${remoteTarget}:$RemotePluginArchive"
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }

    $remoteCommand = @(
        "set -euo pipefail",
        "remote_plugin_dir=/tmp/hermes-shopify-broker-plugin-$PID",
        'rm -rf "$remote_plugin_dir"',
        'mkdir -p "$remote_plugin_dir"',
        "tr -d '\r' < $RemoteScriptPath > ${RemoteScriptPath}.lf && mv ${RemoteScriptPath}.lf $RemoteScriptPath",
        ("tar -xf $RemotePluginArchive -C " + '"$remote_plugin_dir"'),
        "chmod +x $RemoteScriptPath",
        ('PLUGIN_SOURCE_DIR="$remote_plugin_dir/shopify_broker" bash "' + $RemoteScriptPath + '"'),
        'rm -rf "$remote_plugin_dir"',
        "rm -f $RemotePluginArchive"
    ) -join "`n"

    & ssh @sshArgs $remoteTarget $remoteCommand
    $exitCode = $LASTEXITCODE
}
finally {
    if (Test-Path -LiteralPath $tempArchive) {
        Remove-Item -LiteralPath $tempArchive -Force
    }
    Pop-Location
}
& ssh @sshArgs $remoteTarget "rm -f $RemoteScriptPath"
exit $exitCode
