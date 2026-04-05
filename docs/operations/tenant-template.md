# Tenant-Isolated Hosted Template

This document captures the tenant templates validated during `WP-015`,
`WP-016`, `WP-017`, `WP-019`, `WP-020`, and `WP-021`.

It is a bridge-stage hosted pattern for beta learning, not the final production
isolation model.

## Scope

This document now records two validated bridge-stage variants:

- `WP-015`: profile + user-service isolation on the current owner host
- `WP-016`: container-per-tenant isolation on a separate hardened host
- `WP-017`: host-local provisioning scripts for the hardened host
- `WP-019`: customer onboarding / store connection on the hardened host
- `WP-020`: hardened-host Control UI origin hardening
- `WP-021`: owner migration onto the hardened host with rollback standby on the learning host

Neither variant is the final production isolation model, but `WP-016` is the
first one that closes the same-user filesystem gap documented in `WP-015`.

This template is for:

- one additional tenant on the existing learning host
- one isolated OpenClaw gateway instance per tenant
- separate app copy, config, env, state, gateway token, service, and port
- scriptable deploy, update, rollback, and removal

This template does **not** yet provide full OS-level isolation between tenants.
It is the narrowest repeatable boundary the current DigitalOcean learning host
can support without root access or container runtime support.

## Variant A — Current Host Profile Boundary (`WP-015`)

### Chosen Isolation Boundary

For the current learning host, the chosen boundary is:

- one OpenClaw **named profile** per tenant
- one tenant-specific app copy under `/home/openclaw/tenants/<tenant>/app`
- one tenant-specific user `systemd` unit
- one loopback port per tenant
- one tenant-specific env file and OpenClaw config directory

Concrete validated shape for the disposable test tenant:

- tenant id: `tenant-template-test`
- profile dir: `/home/openclaw/.openclaw-tenant-template-test`
- app dir: `/home/openclaw/tenants/tenant-template-test/app`
- tmp dir: `/home/openclaw/tenants/tenant-template-test/tmp`
- releases dir: `/home/openclaw/tenants/tenant-template-test/releases`
- service unit:
  `/home/openclaw/.config/systemd/user/openclaw-gateway-tenant-template-test.service`
- gateway port: `18790`

### Why This Boundary Was Chosen

This host could not support the stronger options cleanly in `WP-015`:

- no passwordless `sudo`, so no second OS user or root-managed container setup
- no Docker/Podman already installed
- user-level `systemd` mount namespacing was not supported on this host
  (`status=226/NAMESPACE`)
- rootless `unshare --map-root-user` failed (`uid_map: Operation not permitted`)
- the host is a small `s-1vcpu-2gb` machine already running the owner tenant

Given those constraints, the lightest repeatable boundary that still produced:

- distinct gateway processes
- distinct ports
- distinct env files
- distinct config/state paths
- distinct gateway tokens
- independent deploy/update/remove operations

was the profile-plus-service pattern above.

Owner-tenant availability outranks architectural neatness. The host was **not**
resized for this packet because the test tenant was able to start, pass smoke
checks, and be removed again without degrading the owner tenant.

### Per-Tenant File Layout

Each tenant should have:

- app copy:
  `/home/openclaw/tenants/<tenant>/app`
- tmp/cache area:
  `/home/openclaw/tenants/<tenant>/tmp`
- release snapshots:
  `/home/openclaw/tenants/<tenant>/releases`
- OpenClaw profile dir:
  `/home/openclaw/.openclaw-<tenant>`

Inside the profile dir:

- env file:
  `/home/openclaw/.openclaw-<tenant>/.env`
- config file:
  `/home/openclaw/.openclaw-<tenant>/openclaw.json`
- state/memory/logs/cron:
  created by OpenClaw under that same profile directory

The owner tenant currently remains on the default profile:

- `/home/openclaw/.openclaw`

### Per-Tenant Config Template

### `.env`

Minimum shape:

```bash
OPENCLAW_GATEWAY_TOKEN=<tenant-unique-random-token>
OPENCLAW_GATEWAY_PORT=<tenant-loopback-port>
SHOPIFY_ADMIN_TOKEN=<tenant-shopify-admin-token>
OPENAI_API_KEY=<tenant-llm-key>
OLLAMA_API_KEY=<same-tenant-llm-key>
OLLAMA_CLOUD_API_KEY=<same-tenant-llm-key>
```

Optional values when the tenant has its own channel or webhook setup:

```bash
SHOPIFY_WEBHOOK_SECRET=<tenant-shopify-client-secret>
TELEGRAM_BOT_TOKEN=<tenant-bot-token>
```

Current OpenClaw cloud-model note:

- for Ollama Cloud-backed tenants, seed both `OLLAMA_API_KEY` and
  `OLLAMA_CLOUD_API_KEY` in the tenant env for compatibility
- current OpenClaw `2026.4.2` hosted tenants use Ollama Cloud through the
  OpenAI-compatible `/v1` path for live runs; the repo tenant scripts also sync
  tenant auth profiles from env-backed keys into `agents/main/agent/auth-profiles.json`

### `openclaw.json`

Required per-tenant differences:

- `gateway.auth.token`
- plugin path under the tenant app copy
- plugin `storeDomain`
- plugin `delivery`
- plugin webhook config if enabled
- any channel allowlist or model/provider settings

Recommended tenant-specific operator baseline:

```json
{
  "tools": {
    "allow": [
      "group:plugins",
      "web_search",
      "web_fetch",
      "browser"
    ],
    "deny": [
      "group:runtime",
      "group:fs",
      "gateway",
      "nodes",
      "cron",
      "canvas",
      "exec",
      "bash",
      "process",
      "read",
      "write",
      "edit",
      "apply_patch"
    ]
  },
  "browser": { "enabled": true },
  "plugins": {
    "allow": ["shopify-assistant"]
  },
  "gateway": {
    "bind": "loopback",
    "auth": {
      "mode": "token",
      "token": "<tenant-unique-random-token>"
    }
  }
}
```

For the disposable `WP-015` test tenant:

- Telegram channel config was intentionally omitted
- webhook ingress was intentionally omitted
- the same Shopify store token was duplicated into the tenant-specific env file
  only to prove the boundary shape
- smoke verification used the tenant's own gateway token and port only

### Tenant Service Unit Template

Validated pattern:

```ini
[Unit]
Description=OpenClaw Gateway (<tenant>)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
Environment=TMPDIR=/home/openclaw/tenants/<tenant>/tmp
EnvironmentFile=/home/openclaw/.openclaw-<tenant>/.env
WorkingDirectory=/home/openclaw/tenants/<tenant>
ExecStartPre=/usr/bin/mkdir -p /home/openclaw/tenants/<tenant>/tmp
ExecStartPre=/usr/bin/rm -rf /home/openclaw/tenants/<tenant>/tmp/tsx-1000
ExecStart=/usr/bin/openclaw --profile <tenant> gateway run --bind loopback --port <port> --force --verbose
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
```

This keeps:

- the service unit per tenant
- the tsx cache path separate per tenant
- the OpenClaw profile separate per tenant

### Deploy A New Tenant

1. Create tenant directories:

```bash
TENANT=<tenant>
mkdir -p /home/openclaw/tenants/$TENANT/{app,tmp,releases}
mkdir -p /home/openclaw/.openclaw-$TENANT
```

2. Push the app copy into the tenant app path:

```bash
git archive --format=tar HEAD | ssh <host> "rm -rf /home/openclaw/tenants/$TENANT/app && mkdir -p /home/openclaw/tenants/$TENANT/app && tar -xf - -C /home/openclaw/tenants/$TENANT/app"
```

3. Write tenant-specific `.env`.
4. Write tenant-specific `openclaw.json`.
5. Write tenant-specific user `systemd` unit.
6. Reload the user daemon and start the tenant:

```bash
systemctl --user daemon-reload
systemctl --user enable --now openclaw-gateway-$TENANT.service
```

7. Run the tenant smoke check:

```bash
tr -d '\r' < /home/openclaw/tenants/$TENANT/app/scripts/smoke-check.sh > /home/openclaw/tenants/$TENANT/tmp/smoke-check.sh
chmod +x /home/openclaw/tenants/$TENANT/tmp/smoke-check.sh
OPENCLAW_ENV_FILE=/home/openclaw/.openclaw-$TENANT/.env OPENCLAW_GATEWAY_HOST=127.0.0.1 OPENCLAW_GATEWAY_PORT=<port> /home/openclaw/tenants/$TENANT/tmp/smoke-check.sh
```

### Update One Tenant

Update only the target tenant app copy:

```bash
TENANT=<tenant>
tar -czf /home/openclaw/tenants/$TENANT/releases/pre-update-<stamp>.tgz -C /home/openclaw/tenants/$TENANT app
git archive --format=tar HEAD | ssh <host> "rm -rf /home/openclaw/tenants/$TENANT/app && mkdir -p /home/openclaw/tenants/$TENANT/app && tar -xf - -C /home/openclaw/tenants/$TENANT/app"
systemctl --user restart openclaw-gateway-$TENANT.service
```

Then run the tenant-only smoke check. Other tenants should not be restarted.

### Roll Back One Tenant

Restore only the target tenant app snapshot:

```bash
TENANT=<tenant>
systemctl --user stop openclaw-gateway-$TENANT.service
rm -rf /home/openclaw/tenants/$TENANT/app
tar -xzf /home/openclaw/tenants/$TENANT/releases/<known-good>.tgz -C /home/openclaw/tenants/$TENANT
systemctl --user start openclaw-gateway-$TENANT.service
```

Then run the tenant-only smoke check.

### Stop And Remove One Tenant

Validated removal pattern:

```bash
TENANT=<tenant>
systemctl --user stop openclaw-gateway-$TENANT.service
systemctl --user disable openclaw-gateway-$TENANT.service
rm -f /home/openclaw/.config/systemd/user/openclaw-gateway-$TENANT.service
rm -rf /home/openclaw/.openclaw-$TENANT /home/openclaw/tenants/$TENANT
systemctl --user daemon-reload
systemctl --user reset-failed
```

This was exercised successfully for `tenant-template-test` without affecting the
owner tenant.

### Isolation Validation Results

Validation basis: `research/09` Section 9.

### Satisfied in this template

- unique gateway auth token per tenant
- secrets injected via tenant-specific env file paths
- gateway binds loopback per tenant on distinct ports
- per-tenant OpenClaw profile/state/memory paths
- per-tenant app copy and release snapshots
- per-tenant user `systemd` unit
- test tenant and owner tenant both passed smoke checks independently
- stopping/removing the test tenant did not affect the owner tenant
- current tenant baseline config explicitly sets:
  - `plugins.allow = ["shopify-assistant"]`
  - add `telegram` to `plugins.allow` whenever the tenant is configured to use
    the bundled Telegram channel on current OpenClaw releases
  - `tools.allow = ["group:plugins", "web_search", "web_fetch", "browser"]`
  - `tools.deny` blocks runtime/fs/exec/edit authority by default
  - `browser.enabled = true`
- from inside the tenant **gateway/tool boundary**, the intended operator
  surface now includes public web research and browser use, but still excludes
  filesystem mutation, shell/exec, and runtime-control paths

### Remaining gaps on the current host

- both tenants still run as the same Unix user (`openclaw`)
- there is no container or VM boundary yet
- there is no network namespace isolation beyond separate loopback ports
- host-level filesystem access is not isolated from the `openclaw` account, so
  the stronger "cannot read owner files from a raw shell in the tenant process
  user" guarantee is **not** satisfied on this host
- the owner tenant has not yet been migrated onto this stricter template
- per-tenant Telegram and webhook credentials were not provisioned for the
  disposable test tenant in `WP-015`

### Interpretation

This template proves a repeatable **tenant-specific runtime shape** on the
current host, but it does **not** close the full SaaS hardening gap from
`research/09`.

It is a valid bridge-stage beta template because:

- tenant runtime operations are separated cleanly
- tenant state/config/token boundaries are explicit
- the owner tenant was not impacted by the test tenant lifecycle

It is **not** yet the final production isolation model. A later hardening packet
should move this shape to one of:

- one OS user per tenant
- rootless container per tenant
- VM/container boundary per tenant with stronger filesystem/network isolation

### Validation Performed In `WP-015`

The following were proven on the real DigitalOcean host:

- owner tenant remained healthy while the test tenant ran
- owner tenant smoke checks passed before, during, and after test-tenant removal
- owner Telegram delivery still worked after the test tenant was deployed and
  after it was removed
- test tenant started on `127.0.0.1:18790`
- test tenant smoke checks passed independently
- owner and test tenants used distinct gateway tokens
- owner and test tenants used distinct config/env/state paths
- the test tenant's reachable tool surface remained limited to plugin tools only;
  no `fs.read`, `exec`, or shell-capable path was exposed from inside the tenant
  gateway boundary
- the test tenant was removed cleanly and the host returned to the owner-only
  baseline

## Variant B — Separate Hardened Docker Host (`WP-016`)

`WP-016` proved the stronger tenant boundary on a separate hardened host rather
than by modifying the current owner host.

### Host Shape

- provider: DigitalOcean
- host name: `openclaw-hardened-wp016`
- region: `tor1`
- VM size: `s-2vcpu-4gb`
- OS: Ubuntu 24.04
- runtime: Docker Engine + Docker Compose plugin
- validated image: `openclaw-tenant-proof`

This host now serves the real owner tenant on the validated hardened boundary.
It also carries the onboarding service and the repo-managed owner webhook
ingress.

### Scripted Provisioning Surface (`WP-017`)

`WP-017` turned the validated `WP-016` manual steps into four host-local
operator scripts:

- `ops/tenant-create.sh`
- `ops/tenant-update.sh`
- `ops/tenant-remove.sh`
- `ops/tenant-smoke.sh`

Execution model:

- the scripts live on the hardened host alongside the synced repo copy
- the operator reaches them over SSH
- secrets are read from stdin or host-local files, never from CLI args
- generated tenant files stay on the hardened host under
  `/srv/openclaw-tenants/<tenant>/`

The scripts automate the exact bridge-stage pattern proven in `WP-016`:

- one shared image: `openclaw-tenant-proof`
- one Docker network per tenant
- one mounted tenant home per tenant
- one host-loopback published port per tenant
- one host-local `.env` and `openclaw.json` per tenant
- one smoke-check path per tenant

### Chosen Isolation Boundary

For the hardened host, the chosen boundary is:

- one Docker container per tenant
- one Docker bridge network per tenant
- one mounted tenant home per tenant at `/srv/openclaw-tenants/<tenant>/home`
- one tenant-specific env file at `/srv/openclaw-tenants/<tenant>/.env`
- one unique gateway token per tenant
- one loopback-published port per tenant on the host

Concrete validated shape:

- `proof-owner`
  - tenant root: `/srv/openclaw-tenants/proof-owner`
  - mounted home: `/srv/openclaw-tenants/proof-owner/home` -> `/srv/tenant`
  - network: `proof-owner-net`
  - host port: `127.0.0.1:19789`
  - container IP: `172.18.0.2`
- `proof-test`
  - tenant root: `/srv/openclaw-tenants/proof-test`
  - mounted home: `/srv/openclaw-tenants/proof-test/home` -> `/srv/tenant`
  - network: `proof-test-net`
  - host port: `127.0.0.1:19790`
  - container IP: `172.19.0.2`

The disposable `proof-test` tenant was then removed again without affecting
either the hardened-host `proof-owner` control tenant or the real owner tenant
on the original host.

### Why This Boundary Was Chosen

The boundary-selection rule for `WP-016` was:

- choose the strongest boundary that can be proven on a real host with
  reasonable operator complexity
- do not risk the working owner tenant merely to force architectural purity

Given the `WP-015` host constraints, the strongest practical proof path was a
separate hardened host with container-per-tenant isolation. That allowed:

- filesystem isolation stronger than the same-user profile boundary
- process namespace isolation per tenant
- Docker-network-level tenant separation
- proof of per-tenant mounted volumes and distinct published endpoints

without touching the live owner host.

### Container Image Template

The validated image definition now lives in:

- `ops/containers/openclaw-tenant/Dockerfile`
- `ops/containers/openclaw-tenant/entrypoint.sh`

The image:

- starts from `node:22-bookworm-slim`
- installs `git`, `procps`, `tini`, and OpenClaw
- copies the repo into `/opt/openclaw_assistant_business`
- normalizes repo permissions so the plugin path is not world-writable
- runs as the non-root `node` user
- expects a tenant home mounted at `/srv/tenant`

### Hardened-Host Per-Tenant File Layout

Each tenant on the hardened host has:

- env file:
  `/srv/openclaw-tenants/<tenant>/.env`
- mounted tenant home:
  `/srv/openclaw-tenants/<tenant>/home`
- OpenClaw config in the mounted home:
  `/srv/openclaw-tenants/<tenant>/home/.openclaw/openclaw.json`
- OpenClaw-created state/memory/logs/canvas under that same mounted home

The hardened container currently mounts only the tenant home volume and the
repo baked into the image. It does not mount the host `/home`, `/etc`, or
other tenant roots into the container.

### Hardened-Host Config Shape

The validated `WP-016` tenant config adds one requirement that the current-host
template did not need:

- `gateway.bind` must be `lan` inside the container so the host loopback port
  mapping can reach the gateway
- because of that, the hardened-host tenant config now uses explicit Control UI
  origins tied to the published loopback port:

```json
{
  "gateway": {
    "controlUi": {
      "allowedOrigins": [
        "http://127.0.0.1:<published-port>",
        "http://localhost:<published-port>"
      ]
    }
  }
}
```

`WP-020` proved this model on the real hardened host for:

- `proof-owner` on `127.0.0.1:19789`
- `cleveruseful-beta` on `127.0.0.1:19790`
- disposable proof tenant `wp020-proof` on `127.0.0.1:19791` (removed after
  proof)

The operator can SSH-tunnel to the published loopback port and use either
`http://127.0.0.1:<port>` or `http://localhost:<port>` without relying on
Host-header fallback mode.

### Owner Migration To The Hardened Host (`WP-021`)

`WP-021` converted the hardened-host proof shape into the active owner runtime
without introducing a new deployment model.

Chosen migration shape:

- reuse `proof-owner` in place as the real owner tenant
- keep the original learning host intact, but with the gateway stopped for
  rollback standby
- preserve the owner's production config on the hardened tenant:
  - `storeDomain = cleveruseful.myshopify.com`
  - Telegram delivery to `8370336410`
  - refresh every 6 hours
  - daily brief at `09:00 America/Toronto`
  - alerts enabled with low-stock threshold `5`
- normalize managed Telegram bot ownership so:
  - owner runs on `@Clawownerbot`
  - `cleveruseful-beta` runs on its separate beta bot
  - no managed tenant shares a polling token

Repo-managed ingress additions validated in `WP-021`:

- `ops/onboarding/Caddyfile` now serves:
  - `/onboard`
  - `/onboard/auth`
  - `/onboard/callback`
  - `/webhooks/shopify` -> `proof-owner:18789`
- the repo-managed DNS assumption above depends on the public Caddy container
  also being attached to the owner tenant network:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner
```

- rerun that command after recreating `onboarding-caddy` or when moving the
  public `/webhooks/shopify` route to a different tenant
- public `/webhooks/shopify` returns `405` on non-POST probes
- public `/onboard/pending` remains blocked
- host-loopback `/onboard/pending` remains available on
  `http://127.0.0.1:19801/onboard/pending`

Owner cutover outcomes validated on the real hosts:

- `shopify.setupWebhooks` registered a fresh hardened-host subscription set for
  `https://143.110.219.117.sslip.io/webhooks/shopify`
- `shopify.installCron` installed:
  - refresh
  - daily brief
  - alerts
- `proof-owner` passed smoke checks after migration
- `cleveruseful-beta` also passed smoke checks after the owner cutover
- outbound Telegram delivery from the hardened owner bot succeeded
- the hardened owner processed a valid HMAC-signed synthetic Shopify webhook
  callback and recorded one processed webhook signal
- the learning host was successfully restarted briefly as rollback proof, served
  `shopify.status`, started `@Clawownerbot`, then was stopped again
- `WP-022` removed the 8 stale API-visible Tailscale and learning-host webhook
  subscriptions, leaving only the 4 active hardened-host subscriptions for the
  current app-owned inventory

The webhook callback proof used a valid signed synthetic request because the
live Shopify app token is still read-only and cannot mutate store objects to
force a real event on demand.

Steady-state operator procedure for the hardened host now lives in
`docs/operations/remote-host.md`.

### Deploy A Hardened Tenant

Validated `WP-016` steps:

1. Sync the repo to the hardened host.
2. Build the tenant image:

```bash
cd /root/openclaw_assistant_business
docker build -t openclaw-tenant-proof -f ops/containers/openclaw-tenant/Dockerfile .
```

3. Create the tenant root and mounted home:

```bash
TENANT=<tenant>
mkdir -p /srv/openclaw-tenants/$TENANT/home/.openclaw
mkdir -p /srv/openclaw-tenants/$TENANT/home/tmp
```

4. Write `/srv/openclaw-tenants/$TENANT/.env` with LF line endings.
5. Write `/srv/openclaw-tenants/$TENANT/home/.openclaw/openclaw.json` with LF
   line endings.
6. `chown -R 1000:1000 /srv/openclaw-tenants/$TENANT/home` so the container's
   `node` user can create state and tmp paths.
7. Create a dedicated Docker network:

```bash
docker network create $TENANT-net
```

8. Run the tenant container:

```bash
docker run -d \
  --name $TENANT \
  --network $TENANT-net \
  -p 127.0.0.1:<host-port>:18789 \
  --env-file /srv/openclaw-tenants/$TENANT/.env \
  -v /srv/openclaw-tenants/$TENANT/home:/srv/tenant \
  openclaw-tenant-proof
```

9. Smoke-check the tenant through its own published loopback port.

### Provision A Hardened Tenant (`WP-017`)

For the hardened host, the preferred operator path is now the scripted one.

Prepare one host-local secret file:

```bash
printf '%s' 'shpat_...' > /root/<tenant>-shopify-token.txt
chmod 600 /root/<tenant>-shopify-token.txt
```

Create a tenant:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-create.sh \
  --tenant <tenant> \
  --store-domain <store>.myshopify.com \
  --shopify-token-file /root/<tenant>-shopify-token.txt
```

What `tenant-create.sh` does:

- allocates the next free port in `19789-19899` unless overridden
- generates a random gateway token with `openssl rand -hex 32`
- writes `/srv/openclaw-tenants/<tenant>/.env` with LF endings
- writes `/srv/openclaw-tenants/<tenant>/home/.openclaw/openclaw.json`
  with LF endings
- creates `/srv/openclaw-tenants/<tenant>/home/tmp`
- ensures tenant-home ownership is `1000:1000`
- creates `<tenant>-net`
- starts the container
- waits for the tenant to become healthy
- runs `ops/tenant-smoke.sh --tenant <tenant>`

Optional flags accepted by `tenant-create.sh`:

- `--timezone <iana>`
- `--host-port <port>`
- `--delivery-channel <channel>`
- `--delivery-to <recipient>`
- `--telegram-bot-token-file <path>`
- `--webhook-secret-file <path>`
- `--webhook-public-url <https://...>`
- `--ollama-api-key-file <path>`
- `--ollama-model-id <id>`
- `--ollama-base-url <url>`
- `--google-workspace-credentials-file <path>`

If `--google-workspace-credentials-file` is provided, the hosted tenant also:

- stages the credentials file at `/srv/tenant/.config/gws/credentials.json`
- enables a narrow `exec` allowlist for the repo-managed OpenClaw Google
  Workspace wrapper commands
- seeds the matching OpenClaw skills for:
  - inbox triage
  - message read
  - calendar agenda
  - meeting prep

This is intentionally narrower than exposing raw `gws` directly. The bridge
surface stays read/prepare-oriented for `WP-041` instead of opening broad
mail/calendar mutation authority by default.

Guardrails validated in `WP-017`:

- `--webhook-public-url` is required if a webhook secret file is supplied
- `--telegram-bot-token-file` is required if `--delivery-channel telegram`
  is selected
- secret values are never passed as CLI args

Smoke-check one tenant explicitly:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-smoke.sh --tenant <tenant>
```

Update one tenant without touching others:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-update.sh --tenant <tenant>
```

This rebuilds the shared tenant image once, recreates only the named tenant
container against the same mounted home/env/network/port, then reruns the smoke
check.

Remove one tenant:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-remove.sh --tenant <tenant> --delete-data --yes
```

This removes the named container, removes the named network, and deletes the
tenant root if `--delete-data --yes` is supplied.

### Workstation-Side Provisioning (`WP-018`)

`WP-018` lifts the hardened-host workflow one layer up: the operator now uses a
PowerShell wrapper on the shared Windows workstation, and that wrapper invokes
the validated `WP-017` host-local scripts over SSH.

Wrapper entrypoint:

```powershell
pwsh -NoProfile -File ops/provision.ps1 <action> ...
```

Default workstation assumptions built into the wrapper:

- SSH key: `C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519`
- hardened host target: `root@143.110.219.117`
- remote repo path: `/root/openclaw_assistant_business`
- sync source of truth: current working tree, not `git archive HEAD`

What the wrapper does for `create` and `update`:

- syncs the current working tree to the hardened host via tar-over-SSH
- restores execute bits on the host-side ops scripts and container entrypoint
- invokes the host-local `tenant-*.sh` scripts over SSH

What the wrapper does for `create` specifically:

- stages workstation secret files into one restrictive host temp dir created via
  `umask 077 && mktemp -d /tmp/provision-secrets-XXXXXXXX`
- invokes `tenant-create.sh` against those temp file paths
- always removes the temp dir on success or failure

Validated operator commands:

Create one tenant from the workstation:

```powershell
pwsh -NoProfile -File ops/provision.ps1 `
  -Action create `
  -Tenant <tenant> `
  -StoreDomain <store>.myshopify.com `
  -ShopifyTokenFile C:\path\to\shopify-token.txt
```

Smoke-check one tenant from the workstation:

```powershell
pwsh -NoProfile -File ops/provision.ps1 -Action smoke -Tenant <tenant>
```

Update one tenant from the workstation:

```powershell
pwsh -NoProfile -File ops/provision.ps1 -Action update -Tenant <tenant>
```

Remove one tenant from the workstation:

```powershell
pwsh -NoProfile -File ops/provision.ps1 -Action remove -Tenant <tenant> -DeleteData -Yes
```

Optional `create` flags pass straight through to `tenant-create.sh`:

- `-Timezone`
- `-DeliveryChannel`
- `-DeliveryTo`
- `-HostPort`
- `-TelegramBotTokenFile`
- `-WebhookSecretFile`
- `-WebhookPublicUrl`
- `-OllamaApiKeyFile`
- `-OllamaModelId`
- `-OllamaBaseUrl`
- `-GoogleWorkspaceCredentialsFile`
- `-SshTarget`
- `-SshKeyPath`

Operational rule:

- run one workstation provisioning action at a time per hardened host
- the wrapper intentionally replaces the remote repo tree during sync, so
  concurrent create/update/smoke/remove actions against the same host are not a
  supported operator pattern yet

### Remove A Hardened Tenant

Validated `WP-016` removal pattern:

```bash
TENANT=<tenant>
docker rm -f $TENANT
docker network rm $TENANT-net
rm -rf /srv/openclaw-tenants/$TENANT
```

This was exercised successfully for `proof-test` while `proof-owner` remained
healthy.

### Scripted Validation Performed In `WP-017`

The hardened host provisioning scripts were proven with a disposable tenant
`wp017-proof`:

- `tenant-create.sh` provisioned `wp017-proof` with no manual file editing
- the script auto-assigned `127.0.0.1:19790`
- the generated `.env` and `openclaw.json` used LF endings
- `wp017-proof` passed smoke checks after creation
- `proof-owner` continued to pass smoke checks while `wp017-proof` existed
- `tenant-update.sh` rebuilt the shared image once and recreated only
  `wp017-proof`
- `wp017-proof` still passed smoke checks after update
- `tenant-remove.sh --delete-data --yes` removed `wp017-proof` cleanly
- `proof-owner` still passed smoke checks after `wp017-proof` removal
- the real owner host also continued to pass smoke checks during and after the
  hardened-host scripted proof

### Workstation-Side Validation Performed In `WP-018`

The new PowerShell wrapper was proven against the hardened host with disposable
tenant `wp018-proof`:

- `provision.ps1 -Action create` synced the working tree, staged the Shopify
  token into a restrictive host temp dir, invoked `tenant-create.sh`, and
  removed the host temp dir afterward
- `wp018-proof` passed smoke checks after create on `127.0.0.1:19790`
- `provision.ps1 -Action smoke -Tenant proof-owner` confirmed the hardened-host
  control tenant remained healthy after the create step
- `provision.ps1 -Action update -Tenant wp018-proof` rebuilt the shared image,
  recreated only `wp018-proof`, and left it healthy
- `provision.ps1 -Action smoke -Tenant wp018-proof` passed after update
- `provision.ps1 -Action remove -Tenant wp018-proof -DeleteData -Yes` removed
  the disposable tenant cleanly
- `proof-owner` still passed smoke checks after `wp018-proof` removal
- the real owner host also continued to pass smoke checks throughout the
  workstation-side proof

### Customer Onboarding / Store Connection (`WP-019`)

`WP-019` adds the first customer-facing onboarding seam on top of the validated
workstation provisioning path. It automates only the Shopify OAuth token
exchange. Everything downstream remains operator-mediated.

#### Onboarding Service Shape

New hardened-host components:

- onboarding service image built from:
  - `ops/onboarding/Dockerfile`
  - `ops/onboarding/server.mjs`
- HTTPS reverse proxy config:
  - `ops/onboarding/Caddyfile`
- onboarding storage root:
  - `/srv/openclaw-onboarding/`

Validated runtime paths on the hardened host:

- public onboarding URL:
  - `https://143.110.219.117.sslip.io/onboard`
- public callback URL:
  - `https://143.110.219.117.sslip.io/onboard/callback`
- host-loopback-only operator queue:
  - `http://127.0.0.1:19801/onboard/pending`
- pending token storage:
  - `/srv/openclaw-onboarding/pending/<store>/shopify-token.txt`
  - `/srv/openclaw-onboarding/pending/<store>/metadata.json`
- provisioned archive:
  - `/srv/openclaw-onboarding/provisioned/<store>/`

Required onboarding-service env:

```bash
SHOPIFY_CLIENT_ID=<partners-app-client-id>
SHOPIFY_CLIENT_SECRET=<partners-app-client-secret>
PUBLIC_ORIGIN=https://143.110.219.117.sslip.io
PENDING_ROOT=/srv/openclaw-onboarding/pending
PROVISIONED_ROOT=/srv/openclaw-onboarding/provisioned
SHOPIFY_API_VERSION=2026-01
```

#### Merchant-Facing Flow

1. Merchant visits:

```text
https://143.110.219.117.sslip.io/onboard
```

2. Merchant enters a valid `*.myshopify.com` store domain.
3. The onboarding service redirects to Shopify OAuth using the configured
   Partners app client id and requested read-only scopes.
4. Shopify redirects back to `/onboard/callback`.
5. The onboarding service:
   - validates the callback HMAC using the app client secret
   - validates the CSRF `state`
   - exchanges the authorization code for a `shpat_` token
   - verifies the returned scope set includes:
     - `read_orders`
     - `read_products`
     - `read_inventory`
     - `read_customers`
   - makes one minimal shop identity call before storing the token
6. On success, the merchant sees a plain success page:
   - `Connected — an operator will complete setup shortly`

The merchant never sees the raw Shopify admin token.

#### Operator-Mediated Flow

The operator still owns provisioning and channel setup, but `WP-023` reduces
the normal-case post-OAuth flow to:

1. Inspect the pending queue
2. Collect any missing merchant delivery details out-of-band
3. Run one approve command
4. Inspect `metadata.json` if the request records a warning or failure

The onboarding service now writes enriched pending metadata containing:

- `shop`
- `scopes`
- `createdAt`
- `suggestedTenant`
- `shopifyTokenPath`
- `status: "pending"`

Inspect pending connections from the hardened host:

```bash
curl -s http://127.0.0.1:19801/onboard/pending
```

Or via SSH:

```bash
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 root@143.110.219.117 "curl -s http://127.0.0.1:19801/onboard/pending"
```

Approve a pending request from the workstation without re-entering the store
domain or token path:

```powershell
pwsh -NoProfile -File ops/provision.ps1 `
  -Action approve `
  -Store cleveruseful-myshopify-com `
  -Tenant cleveruseful-beta `
  -DeliveryChannel telegram `
  -DeliveryTo 8370336410 `
  -TelegramBotTokenFile C:\path\to\telegram-bot-token.txt
```

What the approve path does:

- syncs the current working tree to the hardened host
- stages any workstation secret files into the usual restrictive temp dir
- invokes `ops/approve-onboarding.sh` on the host
- derives pre-`WP-023` metadata fields automatically if they are missing
- records `pending -> approved -> succeeded|failed` in `metadata.json`
- keeps create/smoke failures in `pending/`
- moves succeeded requests into `provisioned/`
- records ready-state message failure as `lastWarning` without reclassifying a
  healthy tenant as failed

Inspect the final metadata:

```bash
cat /srv/openclaw-onboarding/provisioned/cleveruseful-myshopify-com/metadata.json
```

Fallback path: the older manual create flow still works if the operator needs
to bypass the approve path for investigation or recovery:

```powershell
pwsh -NoProfile -File ops/provision.ps1 `
  -Action create `
  -Tenant cleveruseful-beta `
  -StoreDomain cleveruseful.myshopify.com `
  -RemoteShopifyTokenPath /srv/openclaw-onboarding/pending/cleveruseful-myshopify-com/shopify-token.txt `
  -DeliveryChannel telegram `
  -DeliveryTo 8370336410 `
  -TelegramBotTokenFile C:\path\to\telegram-bot-token.txt
```

#### `provision.ps1` Contract Changes

`WP-019` added one host-side token parameter to the workstation wrapper:

- `-RemoteShopifyTokenPath <remote-file>`

Rules:

- `-ShopifyTokenFile` and `-RemoteShopifyTokenPath` are mutually exclusive
- one of them is required for `-Action create`
- when `-RemoteShopifyTokenPath` is used, the Shopify token is not copied to
  the workstation or staged through the wrapper temp directory
- all other wrapper secret staging behavior remains unchanged

`WP-023` then added one approval selector:

- `-Store <pending-dir>`

Rules:

- `-Store` is required for `-Action approve`
- `-Tenant` is optional for `-Action approve` and acts only as a tenant-id
  override
- `-Tenant` remains required for `create`, `update`, `smoke`, and `remove`
- `-Store` is rejected for non-`approve` actions

#### Validated `WP-019` Outcomes

The following were proven on the real hardened host:

- the public onboarding page loaded over HTTPS
- public `/onboard/pending` remained blocked by Caddy
- host-loopback `/onboard/pending` returned the operator queue
- Shopify redirected to the callback successfully after the redirect URL was
  released in the Partners app
- a verified pending entry for `cleveruseful.myshopify.com` was stored on the
  hardened host with the four required read-only scopes
- `provision.ps1 -RemoteShopifyTokenPath` created tenant `cleveruseful-beta`
  from the host-side token path without copying that token to the workstation
- `cleveruseful-beta` passed smoke checks on `127.0.0.1:19790`
- the pending entry was moved into `provisioned/`
- the first Telegram message was delivered from `cleveruseful-beta`
  (`messageId 28`)
- `proof-owner` on the hardened host remained healthy throughout
- the real owner host also remained healthy throughout

#### Additional Learnings From `WP-019`

- Shopify OAuth will fail with `redirect_uri is not whitelisted` until the new
  callback URL is added and released in the Partners app configuration
- for this host shape, Docker's loopback port publishing is the privacy
  boundary for `/onboard/pending`; checking `req.socket.remoteAddress` inside
  the container was too strict because the container sees Docker bridge
  addresses rather than the host loopback address
- the original PowerShell tar-over-pipeline sync in `provision.ps1` corrupted
  the working-tree archive on the real path; the wrapper now creates a local
  tar file and uploads it via `scp` before extracting on the hardened host

### Isolation Validation Results (`WP-016`)

Validation basis: `research/09` Section 9.

#### Newly satisfied on the hardened host

- tenant process cannot read another tenant's env file from inside its boundary
- tenant process cannot read another tenant's state path from inside its
  boundary
- tenant process sees only its own PID namespace processes (`proof-test`
  `ps -ef` showed only its own init, OpenClaw launcher, gateway, and probe
  process)
- tenant process cannot reach the other tenant directly over the network:
  `proof-test` timed out when probing `proof-owner` at `172.18.0.2:18789`
- tenant home is mounted per tenant; no other tenant home is mounted into the
  container
- stopping/removing `proof-test` did not affect `proof-owner`
- the real owner tenant on the original host continued to pass smoke checks and
  Telegram delivery while the hardened proof ran

#### Remaining gaps after `WP-021`

- the learning host still exists as rollback standby and has not yet been
  decommissioned
- the hardened host is still an operator-managed proof host, not a customer
  provisioning path
- the current bridge runtime still binds `lan` inside the container for host
  port mapping, so the hardened host still depends on an explicit published-port
  origin model rather than a simpler loopback-only bind
- the hardened host required extra operator fixes for CRLF normalization in
  generated tenant files and for mounted-home ownership
- `WP-017` automates the hardened-host tenant lifecycle, but provisioning is
  still operator-driven over SSH rather than customer-facing onboarding

### Validation Performed In `WP-016`

The following were proven on real hosts:

- `proof-owner` and `proof-test` both passed smoke checks independently on the
  hardened host
- `proof-test` could not see `/srv/openclaw-tenants/proof-owner/.env` from
  inside the container
- `proof-test` could not see `proof-owner` state paths from inside the
  container
- `proof-test` `ps -ef` showed only its own container-local processes
- `proof-test` timed out when probing the `proof-owner` container IP directly
- removing `proof-test` left `proof-owner` healthy
- the original owner host still passed smoke checks before and after the
  hardened-host proof
- Telegram delivery from the real owner tenant still worked while the
  hardened-host proof was running

### Additional Learnings From `WP-017`

- pre-`WP-017` tenants like `proof-owner` may not have `TENANT_HOST_PORT` in
  their env files, so the scripted smoke/update path needs a Docker port-map
  fallback instead of assuming only newly generated tenants exist
- writing LF-normalized files from shell helpers is easy to get wrong; the
  generation helpers must preserve piped content and normalize endings in one
  step
- the hardened host may need more than 30 seconds for a new tenant to become
  healthy, so readiness windows should be sized for real image startup times,
  not optimistic local expectations
