[CmdletBinding()]
param(
    [string]$SourceHost = "143.110.219.117",
    [string]$TargetHost = "142.93.157.121",
    [string]$KeyPath = "C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519",
    [string]$SourceEnvPath = "/srv/openclaw-tenants/proof-owner/.env",
    [string]$SourceConfigPath = "/srv/openclaw-tenants/proof-owner/home/.openclaw/openclaw.json",
    [string]$TargetHermesHome = "/home/hermes/.hermes"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Throw-IfCommandMissing([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command not found: $Name"
    }
}

Throw-IfCommandMissing ssh
Throw-IfCommandMissing scp

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "Missing SSH key: $KeyPath"
}

$repoRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
$templatePath = Join-Path $repoRoot "runtime\hermes\config.owner-template.yaml"
$soulTemplatePath = Join-Path $repoRoot "runtime\hermes\SOUL.owner-template.md"
if (-not (Test-Path -LiteralPath $templatePath)) {
    throw "Missing template: $templatePath"
}
if (-not (Test-Path -LiteralPath $soulTemplatePath)) {
    throw "Missing template: $soulTemplatePath"
}

$sshArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$scpArgs = @("-F", "NUL", "-o", "StrictHostKeyChecking=accept-new", "-i", $KeyPath)
$sourceTarget = "root@$SourceHost"
$targetTarget = "root@$TargetHost"

$tempDir = Join-Path $env:TEMP "hermes-owner-bootstrap-$PID"
New-Item -ItemType Directory -Path $tempDir | Out-Null

try {
    $sourceEnvLocal = Join-Path $tempDir "proof-owner.env"
    $sourceConfigLocal = Join-Path $tempDir "openclaw.json"
    $hermesEnvLocal = Join-Path $tempDir ".env"
    $serviceEnvLocal = Join-Path $tempDir "shopify-assistant.env"
    $serviceConfigLocal = Join-Path $tempDir "shopify-assistant.config.json"
    $policyBrokerConfigLocal = Join-Path $tempDir "policy-broker.config.json"
    $hermesSoulLocal = Join-Path $tempDir "SOUL.md"

    & scp @scpArgs "${sourceTarget}:$SourceEnvPath" $sourceEnvLocal
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy source env file" }

    & scp @scpArgs "${sourceTarget}:$SourceConfigPath" $sourceConfigLocal
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy OpenClaw config" }

    $envMap = @{}
    foreach ($line in Get-Content -LiteralPath $sourceEnvLocal) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
            $envMap[$matches[1]] = $matches[2]
        }
    }

    $openclawConfig = Get-Content -Raw -LiteralPath $sourceConfigLocal | ConvertFrom-Json
    $telegramChannel = $openclawConfig.channels.telegram
    $allowedUsers = @($telegramChannel.allowFrom)
    $allowedUsersCsv = ($allowedUsers | Where-Object { $_ } | ForEach-Object { [string]$_ }) -join ","
    $homeChannel = [string]($telegramChannel.defaultTo)

    $ollamaApiKey = [string]$envMap["OLLAMA_CLOUD_API_KEY"]
    $telegramBotToken = [string]$envMap["TELEGRAM_BOT_TOKEN"]
    $shopifyAdminToken = [string]$envMap["SHOPIFY_ADMIN_TOKEN"]

    if (-not $ollamaApiKey) { throw "Missing OLLAMA_CLOUD_API_KEY in source env" }
    if (-not $telegramBotToken) { throw "Missing TELEGRAM_BOT_TOKEN in source env" }
    if (-not $shopifyAdminToken) { throw "Missing SHOPIFY_ADMIN_TOKEN in source env" }
    if (-not $allowedUsersCsv) { throw "Missing Telegram allowlist in source config" }
    if (-not $homeChannel) { throw "Missing Telegram home channel in source config" }

    $shopifyPluginConfig =
        if ($openclawConfig.plugins.entries."shopify-assistant".config) {
            $openclawConfig.plugins.entries."shopify-assistant".config
        } elseif ($openclawConfig."shopify-assistant".config) {
            $openclawConfig."shopify-assistant".config
        } elseif ($openclawConfig."shopify-assistant") {
            $openclawConfig."shopify-assistant"
        } else {
            $null
        }
    if (-not $shopifyPluginConfig) {
        throw "Missing shopify-assistant plugin config in source OpenClaw config"
    }

    $storeDomain = [string]$shopifyPluginConfig.storeDomain
    $timezone = [string]$shopifyPluginConfig.timezone
    $deliveryChannel =
        if ([string]::IsNullOrWhiteSpace([string]$shopifyPluginConfig.delivery.channel)) {
            "telegram"
        } else {
            [string]$shopifyPluginConfig.delivery.channel
        }
    if (-not $storeDomain) { throw "Missing shopify-assistant.config.storeDomain" }
    if (-not $timezone) { throw "Missing shopify-assistant.config.timezone" }

    $soulTemplate = Get-Content -Raw -LiteralPath $soulTemplatePath
    $soulContent = $soulTemplate.
        Replace("{{STORE_DOMAIN}}", $storeDomain).
        Replace("{{TIMEZONE}}", $timezone).
        Replace("{{DELIVERY_CHANNEL}}", $deliveryChannel)
    [System.IO.File]::WriteAllText($hermesSoulLocal, $soulContent.Trim() + "`n")

    $serviceEnvContent = @"
SHOPIFY_ADMIN_TOKEN=$shopifyAdminToken
OPENCLAW_STATE_DIR=/home/hermes/.shopify-assistant-state
"@
    [System.IO.File]::WriteAllText($serviceEnvLocal, $serviceEnvContent.Trim() + "`n")

    $serviceConfigJson = $shopifyPluginConfig | ConvertTo-Json -Depth 32
    [System.IO.File]::WriteAllText($serviceConfigLocal, $serviceConfigJson.Trim() + "`n")

    $allowedSubjects = @($allowedUsers | Where-Object { $_ } | ForEach-Object { [string]$_ })
    $policyBrokerConfig = [ordered]@{
        auditDir = "/home/hermes/.policy-broker/audit"
        operations = [ordered]@{
            "shopify.status" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify status path"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.attention" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify operator attention reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.briefContext" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only latest brief continuity reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.changes" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify change tracking reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.get" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify detail lookups"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.products" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify product reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.search" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify cross-resource search"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.inventory" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify inventory reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.metrics" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify metrics reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.orders" = [ordered]@{
                decision = "allow"
                reason = "Allow owner read-only Shopify order reads"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
            "shopify.syncNow" = [ordered]@{
                decision = "pending"
                reason = "Manual refresh requires workflow mediation before execution"
                allowedChannels = @("telegram")
                allowedSubjects = $allowedSubjects
            }
        }
    }
    [System.IO.File]::WriteAllText(
        $policyBrokerConfigLocal,
        (($policyBrokerConfig | ConvertTo-Json -Depth 16).Trim() + "`n")
    )

    $hermesEnvContent = @"
OPENAI_API_KEY=$ollamaApiKey
OPENAI_BASE_URL=https://ollama.com/v1
TELEGRAM_BOT_TOKEN=$telegramBotToken
TELEGRAM_ALLOWED_USERS=$allowedUsersCsv
TELEGRAM_HOME_CHANNEL=$homeChannel
MESSAGING_CWD=/srv/openclaw_assistant_business
POLICY_BROKER_URL=http://127.0.0.1:8788
POLICY_BROKER_DEFAULT_CHANNEL=telegram
POLICY_BROKER_DEFAULT_SUBJECT=$($allowedSubjects[0])
WORKFLOW_SERVICE_URL=http://127.0.0.1:8789
WORKSPACE_RESEARCH_ROOT=/srv/openclaw_assistant_business
WORKSPACE_RESEARCH_ALLOWLIST=docs/engineering;docs/operations;research;.handoff/DECISIONS.md;.handoff/RELEASES.md;.handoff/BACKLOG.md;.handoff/archive;runtime/hermes;services;shared;extensions/shopify-assistant
AGENT_BROWSER_CMD=/home/hermes/.hermes/node/bin/agent-browser
PUBLIC_BROWSER_ARGS=--no-sandbox,--disable-setuid-sandbox
"@
    [System.IO.File]::WriteAllText($hermesEnvLocal, $hermesEnvContent.Trim() + "`n")

    $remoteEnv = "/tmp/hermes-owner.env"
    $remoteConfig = "/tmp/hermes-owner-config.yaml"
    $remoteSoul = "/tmp/hermes-owner-soul.md"
    $remoteServiceEnv = "/tmp/hermes-owner-shopify.env"
    $remoteServiceConfig = "/tmp/hermes-owner-shopify-config.json"
    $remotePolicyBrokerConfig = "/tmp/hermes-owner-policy-broker-config.json"

    & scp @scpArgs $hermesEnvLocal "${targetTarget}:$remoteEnv"
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy Hermes env" }

    & scp @scpArgs $templatePath "${targetTarget}:$remoteConfig"
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy Hermes config template" }

    & scp @scpArgs $hermesSoulLocal "${targetTarget}:$remoteSoul"
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy Hermes SOUL.md to target host" }

    & scp @scpArgs $serviceEnvLocal "${targetTarget}:$remoteServiceEnv"
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy Shopify service env file" }

    & scp @scpArgs $serviceConfigLocal "${targetTarget}:$remoteServiceConfig"
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy Shopify service config" }

    & scp @scpArgs $policyBrokerConfigLocal "${targetTarget}:$remotePolicyBrokerConfig"
    if ($LASTEXITCODE -ne 0) { throw "Failed to copy policy broker config" }

$remoteCommand = @"
set -euo pipefail
tr -d '\r' < $remoteEnv > ${remoteEnv}.lf && mv ${remoteEnv}.lf $remoteEnv
tr -d '\r' < $remoteConfig > ${remoteConfig}.lf && mv ${remoteConfig}.lf $remoteConfig
tr -d '\r' < $remoteSoul > ${remoteSoul}.lf && mv ${remoteSoul}.lf $remoteSoul
tr -d '\r' < $remoteServiceEnv > ${remoteServiceEnv}.lf && mv ${remoteServiceEnv}.lf $remoteServiceEnv
tr -d '\r' < $remoteServiceConfig > ${remoteServiceConfig}.lf && mv ${remoteServiceConfig}.lf $remoteServiceConfig
tr -d '\r' < $remotePolicyBrokerConfig > ${remotePolicyBrokerConfig}.lf && mv ${remotePolicyBrokerConfig}.lf $remotePolicyBrokerConfig
install -d -o hermes -g hermes -m 0700 $TargetHermesHome
install -d -o hermes -g hermes -m 0700 /home/hermes/.shopify-assistant-state
install -d -o hermes -g hermes -m 0700 /home/hermes/.policy-broker
if [ -f $TargetHermesHome/.env ]; then cp $TargetHermesHome/.env $TargetHermesHome/.env.wp032.bak && chown hermes:hermes $TargetHermesHome/.env.wp032.bak; fi
if [ -f $TargetHermesHome/config.yaml ]; then cp $TargetHermesHome/config.yaml $TargetHermesHome/config.yaml.wp032.bak && chown hermes:hermes $TargetHermesHome/config.yaml.wp032.bak; fi
if [ -f $TargetHermesHome/SOUL.md ]; then cp $TargetHermesHome/SOUL.md $TargetHermesHome/SOUL.md.wp032.bak && chown hermes:hermes $TargetHermesHome/SOUL.md.wp032.bak; fi
if [ -f $TargetHermesHome/shopify-assistant.env ]; then cp $TargetHermesHome/shopify-assistant.env $TargetHermesHome/shopify-assistant.env.wp032.bak && chown hermes:hermes $TargetHermesHome/shopify-assistant.env.wp032.bak; fi
if [ -f $TargetHermesHome/shopify-assistant.config.json ]; then cp $TargetHermesHome/shopify-assistant.config.json $TargetHermesHome/shopify-assistant.config.json.wp032.bak && chown hermes:hermes $TargetHermesHome/shopify-assistant.config.json.wp032.bak; fi
if [ -f $TargetHermesHome/policy-broker.config.json ]; then cp $TargetHermesHome/policy-broker.config.json $TargetHermesHome/policy-broker.config.json.wp032.bak && chown hermes:hermes $TargetHermesHome/policy-broker.config.json.wp032.bak; fi
install -o hermes -g hermes -m 0600 $remoteEnv $TargetHermesHome/.env
install -o hermes -g hermes -m 0644 $remoteConfig $TargetHermesHome/config.yaml
install -o hermes -g hermes -m 0644 $remoteSoul $TargetHermesHome/SOUL.md
install -o hermes -g hermes -m 0600 $remoteServiceEnv $TargetHermesHome/shopify-assistant.env
install -o hermes -g hermes -m 0644 $remoteServiceConfig $TargetHermesHome/shopify-assistant.config.json
install -o hermes -g hermes -m 0644 $remotePolicyBrokerConfig $TargetHermesHome/policy-broker.config.json
rm -f $remoteEnv $remoteConfig $remoteSoul $remoteServiceEnv $remoteServiceConfig $remotePolicyBrokerConfig
"@

    & ssh @sshArgs $targetTarget $remoteCommand
    if ($LASTEXITCODE -ne 0) { throw "Failed to install owner runtime config on target host" }
}
finally {
    if (Test-Path -LiteralPath $tempDir) {
        Remove-Item -LiteralPath $tempDir -Recurse -Force
    }
}
