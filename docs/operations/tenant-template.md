# Tenant-Isolated Hosted Template

This document captures the first repeatable tenant template validated during
`WP-015`.

It is a bridge-stage hosted pattern for beta learning, not the final production
isolation model.

## Scope

This template is for:

- one additional tenant on the existing learning host
- one isolated OpenClaw gateway instance per tenant
- separate app copy, config, env, state, gateway token, service, and port
- scriptable deploy, update, rollback, and removal

This template does **not** yet provide full OS-level isolation between tenants.
It is the narrowest repeatable boundary the current DigitalOcean learning host
can support without root access or container runtime support.

## Chosen Isolation Boundary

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

## Why This Boundary Was Chosen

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

## Per-Tenant File Layout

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

## Per-Tenant Config Template

### `.env`

Minimum shape:

```bash
OPENCLAW_GATEWAY_TOKEN=<tenant-unique-random-token>
OPENCLAW_GATEWAY_PORT=<tenant-loopback-port>
SHOPIFY_ADMIN_TOKEN=<tenant-shopify-admin-token>
OLLAMA_CLOUD_API_KEY=<tenant-llm-key>
```

Optional values when the tenant has its own channel or webhook setup:

```bash
SHOPIFY_WEBHOOK_SECRET=<tenant-shopify-client-secret>
TELEGRAM_BOT_TOKEN=<tenant-bot-token>
```

### `openclaw.json`

Required per-tenant differences:

- `gateway.auth.token`
- plugin path under the tenant app copy
- plugin `storeDomain`
- plugin `delivery`
- plugin webhook config if enabled
- any channel allowlist or model/provider settings

Recommended tenant-specific security baseline:

```json
{
  "tools": {
    "allow": ["group:plugins"],
    "deny": ["exec", "spawn", "shell", "fs_write", "fs_delete", "fs_move"]
  },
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

## Tenant Service Unit Template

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

## Deploy A New Tenant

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

## Update One Tenant

Update only the target tenant app copy:

```bash
TENANT=<tenant>
tar -czf /home/openclaw/tenants/$TENANT/releases/pre-update-<stamp>.tgz -C /home/openclaw/tenants/$TENANT app
git archive --format=tar HEAD | ssh <host> "rm -rf /home/openclaw/tenants/$TENANT/app && mkdir -p /home/openclaw/tenants/$TENANT/app && tar -xf - -C /home/openclaw/tenants/$TENANT/app"
systemctl --user restart openclaw-gateway-$TENANT.service
```

Then run the tenant-only smoke check. Other tenants should not be restarted.

## Roll Back One Tenant

Restore only the target tenant app snapshot:

```bash
TENANT=<tenant>
systemctl --user stop openclaw-gateway-$TENANT.service
rm -rf /home/openclaw/tenants/$TENANT/app
tar -xzf /home/openclaw/tenants/$TENANT/releases/<known-good>.tgz -C /home/openclaw/tenants/$TENANT
systemctl --user start openclaw-gateway-$TENANT.service
```

Then run the tenant-only smoke check.

## Stop And Remove One Tenant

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

## Isolation Validation Results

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
- test tenant config explicitly set:
  - `plugins.allow = ["shopify-assistant"]`
  - `tools.allow = ["group:plugins"]`
  - `tools.deny = ["exec", "spawn", "shell", "fs_write", "fs_delete", "fs_move"]`
- from inside the tenant **gateway/tool boundary**, the test tenant had no
  exposed `fs.*`, `exec`, or `shell` path that could reach owner secrets or
  owner state paths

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

## Validation Performed In `WP-015`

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
