[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("create", "approve", "update", "smoke", "remove")]
    [string]$Action,

    [string]$Tenant,
    [string]$Store,
    [string]$StoreDomain,
    [string]$Timezone,
    [string]$DeliveryChannel,
    [string]$DeliveryTo,
    [int]$HostPort,
    [string]$ShopifyTokenFile,
    [string]$RemoteShopifyTokenPath,
    [string]$TelegramBotTokenFile,
    [string]$WebhookSecretFile,
    [string]$WebhookPublicUrl,
    [string]$OllamaApiKeyFile,
    [string]$OllamaModelId = "glm-5:cloud",
    [string]$OllamaBaseUrl = "https://ollama.com",
    [string]$GoogleWorkspaceCredentialsFile,
    [switch]$DeleteData,
    [switch]$Yes,
    [string]$SshTarget = "root@143.110.219.117",
    [string]$SshKeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$RemoteRepoPath = "/root/openclaw_assistant_business",
    [string]$RepoRoot
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $RepoRoot) {
    $RepoRoot = Split-Path -Parent $PSScriptRoot
}

$sshCommonArgs = @("-F", "NUL", "-i", $SshKeyPath)
$script:remoteTempDir = $null

function Fail($Message) {
    throw $Message
}

function Assert-CommandExists([string]$CommandName) {
    if (-not (Get-Command $CommandName -ErrorAction SilentlyContinue)) {
        Fail "required command not found: $CommandName"
    }
}

function Assert-FileExists([string]$PathValue, [string]$Label) {
    if (-not $PathValue) {
        Fail "$Label is required"
    }
    if (-not (Test-Path -LiteralPath $PathValue -PathType Leaf)) {
        Fail "$Label not found: $PathValue"
    }
}

function Quote-RemoteArg([string]$Value) {
    if ($null -eq $Value) {
        return "''"
    }
    return "'" + ($Value -replace "'", "'""'""'") + "'"
}

function Update-RemoteTenantEnvValue {
    param(
        [Parameter(Mandatory = $true)]
        [string]$EnvFile,
        [Parameter(Mandatory = $true)]
        [string]$Key,
        [Parameter(Mandatory = $true)]
        [string]$Value
    )

    $quotedEnvFile = Quote-RemoteArg $EnvFile
    $quotedKey = Quote-RemoteArg $Key
    $quotedValue = Quote-RemoteArg $Value
    $script = @"
python3 - <<'PY'
from pathlib import Path

env_file = Path($quotedEnvFile)
key = $quotedKey
value = $quotedValue

lines = env_file.read_text(encoding="utf-8").splitlines()
updated = False
result = []
for line in lines:
    if line.startswith(f"{key}="):
        result.append(f"{key}={value}")
        updated = True
    else:
        result.append(line)
if not updated:
    result.append(f"{key}={value}")
env_file.write_text("\n".join(result) + "\n", encoding="utf-8")
PY
"@
    Invoke-Ssh $script
}

function Invoke-Ssh {
    param(
        [Parameter(Mandatory = $true)]
        [string]$RemoteCommand
    )

    & ssh @sshCommonArgs $SshTarget $RemoteCommand
    if ($LASTEXITCODE -ne 0) {
        Fail "remote command failed: $RemoteCommand"
    }
}

function Invoke-SshCapture {
    param(
        [Parameter(Mandatory = $true)]
        [string]$RemoteCommand
    )

    $output = & ssh @sshCommonArgs $SshTarget $RemoteCommand
    if ($LASTEXITCODE -ne 0) {
        Fail "remote command failed: $RemoteCommand"
    }
    return ($output | Out-String).Trim()
}

function Copy-ToRemote {
    param(
        [Parameter(Mandatory = $true)]
        [string]$LocalPath,
        [Parameter(Mandatory = $true)]
        [string]$RemotePath
    )

    & scp @sshCommonArgs $LocalPath "${SshTarget}:$RemotePath"
    if ($LASTEXITCODE -ne 0) {
        Fail "scp failed: $LocalPath -> $RemotePath"
    }
}

function Sync-RepoWorkingTree {
    Write-Host "Syncing current working tree to $SshTarget ..."
    Push-Location $RepoRoot
    $tempArchive = Join-Path $env:TEMP "openclaw-working-tree-$PID.tar"
    $remoteArchive = "/tmp/openclaw-working-tree-$PID.tar"
    try {
        & tar -cf $tempArchive --exclude=.git --exclude=tmp/runtime-research/repos --exclude=ops/__pycache__ .
        if ($LASTEXITCODE -ne 0) {
            Fail "working-tree archive creation failed"
        }

        Copy-ToRemote -LocalPath $tempArchive -RemotePath $remoteArchive

        $remoteSync = @(
            "rm -rf $RemoteRepoPath",
            "mkdir -p $RemoteRepoPath",
            "tar -xf $remoteArchive -C $RemoteRepoPath",
            "rm -f $remoteArchive",
            "chmod +x $RemoteRepoPath/ops/tenant-common.sh",
            "chmod +x $RemoteRepoPath/ops/tenant-create.sh",
            "chmod +x $RemoteRepoPath/ops/approve-onboarding.sh",
            "chmod +x $RemoteRepoPath/ops/tenant-update.sh",
            "chmod +x $RemoteRepoPath/ops/tenant-remove.sh",
            "chmod +x $RemoteRepoPath/ops/tenant-smoke.sh",
            "chmod +x $RemoteRepoPath/ops/onboarding/attach-tenant-network.sh",
            "chmod +x $RemoteRepoPath/ops/onboarding/deploy.sh",
            "chmod +x $RemoteRepoPath/ops/onboarding/rotate-shopify-app.sh",
            "chmod +x $RemoteRepoPath/ops/containers/openclaw-tenant/entrypoint.sh"
        ) -join " && "

        Invoke-Ssh $remoteSync
    }
    finally {
        if (Test-Path -LiteralPath $tempArchive) {
            Remove-Item -LiteralPath $tempArchive -Force
        }
        Pop-Location
    }
}

function New-RemoteTempDir {
    $dir = Invoke-SshCapture "umask 077 && mktemp -d /tmp/provision-secrets-XXXXXXXX"
    if (-not $dir) {
        Fail "failed to create remote temp directory"
    }
    return $dir
}

function Remove-RemoteTempDir {
    if ($script:remoteTempDir) {
        try {
            & ssh @sshCommonArgs $SshTarget "rm -rf $(Quote-RemoteArg $script:remoteTempDir)" | Out-Null
        }
        catch {
            Write-Warning "failed to remove remote temp dir $script:remoteTempDir"
        }
        finally {
            $script:remoteTempDir = $null
        }
    }
}

function Build-RemoteHostScriptPath([string]$ScriptName) {
    return "$RemoteRepoPath/ops/$ScriptName"
}

function Invoke-HostScript {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ScriptName,
        [string[]]$Arguments = @()
    )

    $quotedArgs = $Arguments | ForEach-Object { Quote-RemoteArg $_ }
    $parts = @(
        "cd $(Quote-RemoteArg $RemoteRepoPath)",
        "&&",
        "bash",
        (Quote-RemoteArg (Build-RemoteHostScriptPath $ScriptName))
    ) + $quotedArgs
    Invoke-Ssh ($parts -join " ")
}

function Stage-SecretFile {
    param(
        [Parameter(Mandatory = $true)]
        [string]$LocalPath,
        [Parameter(Mandatory = $true)]
        [string]$RemoteFileName
    )

    if (-not $script:remoteTempDir) {
        $script:remoteTempDir = New-RemoteTempDir
    }

    $remotePath = "$script:remoteTempDir/$RemoteFileName"
    Copy-ToRemote -LocalPath $LocalPath -RemotePath $remotePath
    return $remotePath
}

function Assert-ActionParameters {
    switch ($Action) {
        "approve" {
            if (-not $Store) {
                Fail "-Store is required for approve"
            }
        }
        default {
            if (-not $Tenant) {
                Fail "-Tenant is required for $Action"
            }
            if ($Store) {
                Fail "-Store applies only to approve"
            }
        }
    }

    if ($DeliveryChannel -eq "telegram" -and -not $TelegramBotTokenFile) {
        Fail "-TelegramBotTokenFile is required when -DeliveryChannel telegram is used"
    }

    if ($WebhookSecretFile -and -not $WebhookPublicUrl) {
        Fail "-WebhookPublicUrl is required when -WebhookSecretFile is provided"
    }

    if ($GoogleWorkspaceCredentialsFile) {
        Assert-FileExists -PathValue $GoogleWorkspaceCredentialsFile -Label "-GoogleWorkspaceCredentialsFile"
    }
}

Assert-CommandExists ssh
Assert-CommandExists scp
Assert-CommandExists tar
Assert-ActionParameters

switch ($Action) {
    "create" {
        if ($ShopifyTokenFile -and $RemoteShopifyTokenPath) {
            Fail "-ShopifyTokenFile and -RemoteShopifyTokenPath are mutually exclusive"
        }
        if (-not $ShopifyTokenFile -and -not $RemoteShopifyTokenPath) {
            Fail "-ShopifyTokenFile or -RemoteShopifyTokenPath is required for create"
        }
        if ($ShopifyTokenFile) {
            Assert-FileExists -PathValue $ShopifyTokenFile -Label "-ShopifyTokenFile"
        }
        if (-not $StoreDomain) {
            Fail "-StoreDomain is required for create"
        }

        Sync-RepoWorkingTree

        try {
            $shopifyRemote = $RemoteShopifyTokenPath
            if ($ShopifyTokenFile) {
                $shopifyRemote = Stage-SecretFile -LocalPath $ShopifyTokenFile -RemoteFileName "shopify-token.txt"
            }
            $commandArgs = @("--tenant", $Tenant, "--store-domain", $StoreDomain, "--shopify-token-file", $shopifyRemote)

            if ($Timezone) { $commandArgs += @("--timezone", $Timezone) }
            if ($DeliveryChannel) { $commandArgs += @("--delivery-channel", $DeliveryChannel) }
            if ($DeliveryTo) { $commandArgs += @("--delivery-to", $DeliveryTo) }
            if ($HostPort) { $commandArgs += @("--host-port", $HostPort.ToString()) }
            if ($TelegramBotTokenFile) {
                $telegramRemote = Stage-SecretFile -LocalPath $TelegramBotTokenFile -RemoteFileName "telegram-bot-token.txt"
                $commandArgs += @("--telegram-bot-token-file", $telegramRemote)
            }
            if ($WebhookSecretFile) {
                $webhookRemote = Stage-SecretFile -LocalPath $WebhookSecretFile -RemoteFileName "webhook-secret.txt"
                $commandArgs += @("--webhook-secret-file", $webhookRemote, "--webhook-public-url", $WebhookPublicUrl)
            }
            if ($OllamaApiKeyFile) {
                $ollamaRemote = Stage-SecretFile -LocalPath $OllamaApiKeyFile -RemoteFileName "ollama-api-key.txt"
                $commandArgs += @("--ollama-api-key-file", $ollamaRemote)
                if ($OllamaModelId) { $commandArgs += @("--ollama-model-id", $OllamaModelId) }
                if ($OllamaBaseUrl) { $commandArgs += @("--ollama-base-url", $OllamaBaseUrl) }
            }
            if ($GoogleWorkspaceCredentialsFile) {
                $gwsRemote = Stage-SecretFile -LocalPath $GoogleWorkspaceCredentialsFile -RemoteFileName "google-workspace-credentials.json"
                $commandArgs += @("--google-workspace-credentials-file", $gwsRemote)
            }

            Invoke-HostScript -ScriptName "tenant-create.sh" -Arguments $commandArgs
        }
        finally {
            Remove-RemoteTempDir
        }
    }
    "approve" {
        Sync-RepoWorkingTree

        try {
            $commandArgs = @("--store", $Store)

            if ($Tenant) { $commandArgs += @("--tenant", $Tenant) }
            if ($Timezone) { $commandArgs += @("--timezone", $Timezone) }
            if ($DeliveryChannel) { $commandArgs += @("--delivery-channel", $DeliveryChannel) }
            if ($DeliveryTo) { $commandArgs += @("--delivery-to", $DeliveryTo) }
            if ($HostPort) { $commandArgs += @("--host-port", $HostPort.ToString()) }
            if ($TelegramBotTokenFile) {
                Assert-FileExists -PathValue $TelegramBotTokenFile -Label "-TelegramBotTokenFile"
                $telegramRemote = Stage-SecretFile -LocalPath $TelegramBotTokenFile -RemoteFileName "telegram-bot-token.txt"
                $commandArgs += @("--telegram-bot-token-file", $telegramRemote)
            }
            if ($WebhookSecretFile) {
                Assert-FileExists -PathValue $WebhookSecretFile -Label "-WebhookSecretFile"
                $webhookRemote = Stage-SecretFile -LocalPath $WebhookSecretFile -RemoteFileName "webhook-secret.txt"
                $commandArgs += @("--webhook-secret-file", $webhookRemote, "--webhook-public-url", $WebhookPublicUrl)
            }
            if ($OllamaApiKeyFile) {
                Assert-FileExists -PathValue $OllamaApiKeyFile -Label "-OllamaApiKeyFile"
                $ollamaRemote = Stage-SecretFile -LocalPath $OllamaApiKeyFile -RemoteFileName "ollama-api-key.txt"
                $commandArgs += @("--ollama-api-key-file", $ollamaRemote)
                if ($OllamaModelId) { $commandArgs += @("--ollama-model-id", $OllamaModelId) }
                if ($OllamaBaseUrl) { $commandArgs += @("--ollama-base-url", $OllamaBaseUrl) }
            }
            if ($GoogleWorkspaceCredentialsFile) {
                $gwsRemote = Stage-SecretFile -LocalPath $GoogleWorkspaceCredentialsFile -RemoteFileName "google-workspace-credentials.json"
                $commandArgs += @("--google-workspace-credentials-file", $gwsRemote)
            }

            Invoke-HostScript -ScriptName "approve-onboarding.sh" -Arguments $commandArgs
        }
        finally {
            Remove-RemoteTempDir
        }
    }
    "update" {
        Sync-RepoWorkingTree
        $remoteEnvFile = "/srv/openclaw-tenants/$Tenant/.env"
        $existingOllamaCloudKey = Invoke-SshCapture "python3 - <<'PY'
from pathlib import Path
env_file = Path('$remoteEnvFile')
values = {}
for raw in env_file.read_text(encoding='utf-8').splitlines():
    if '=' not in raw:
        continue
    key, value = raw.split('=', 1)
    values[key] = value
print(values.get('OLLAMA_API_KEY') or values.get('OLLAMA_CLOUD_API_KEY') or '')
PY"
        if ($existingOllamaCloudKey) {
            Update-RemoteTenantEnvValue -EnvFile $remoteEnvFile -Key "OPENAI_API_KEY" -Value $existingOllamaCloudKey
            Update-RemoteTenantEnvValue -EnvFile $remoteEnvFile -Key "OLLAMA_API_KEY" -Value $existingOllamaCloudKey
            Update-RemoteTenantEnvValue -EnvFile $remoteEnvFile -Key "OLLAMA_CLOUD_API_KEY" -Value $existingOllamaCloudKey
        }
        if ($OllamaModelId) {
            Update-RemoteTenantEnvValue -EnvFile $remoteEnvFile -Key "OLLAMA_MODEL_ID" -Value $OllamaModelId
        }
        if ($OllamaBaseUrl) {
            Update-RemoteTenantEnvValue -EnvFile $remoteEnvFile -Key "OLLAMA_BASE_URL" -Value $OllamaBaseUrl
        }
        $updateArgs = @("--tenant", $Tenant)
        try {
            if ($GoogleWorkspaceCredentialsFile) {
                $script:remoteTempDir = New-RemoteTempDir
                $gwsRemote = Stage-SecretFile -LocalPath $GoogleWorkspaceCredentialsFile -RemoteFileName "google-workspace-credentials.json"
                $updateArgs += @("--google-workspace-credentials-file", $gwsRemote)
            }
            Invoke-HostScript -ScriptName "tenant-update.sh" -Arguments $updateArgs
        }
        finally {
            Remove-RemoteTempDir
        }
    }
    "smoke" {
        Invoke-HostScript -ScriptName "tenant-smoke.sh" -Arguments @("--tenant", $Tenant)
    }
    "remove" {
        $commandArgs = @("--tenant", $Tenant)
        if ($DeleteData) { $commandArgs += "--delete-data" }
        if ($Yes) { $commandArgs += "--yes" }
        Invoke-HostScript -ScriptName "tenant-remove.sh" -Arguments $commandArgs
    }
    default {
        Fail "unsupported action: $Action"
    }
}
