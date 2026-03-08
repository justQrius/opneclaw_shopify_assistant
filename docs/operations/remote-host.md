# Cloud Bridge Host Reference

This document records the actual command surface and deployment shape validated
during `WP-013`.

## Classification

- Environment: internal staging / learning host
- Purpose: production-like validation of the current OpenClaw bridge stack
- Not a customer tenant
- Not the final hosted architecture

## Current Host Shape

- Provider: DigitalOcean
- Region: `tor1`
- VM size: `s-1vcpu-2gb`
- OS: Ubuntu 24.04
- Runtime user: `openclaw`
- OpenClaw gateway bind: `127.0.0.1:18789`
- Public webhook URL: `https://178.128.225.131.sslip.io/webhooks/shopify`
- Telegram bot: `@Openclawbridgebot`
- Telegram DM allowlist: `8370336410`
- Model provider: Ollama Cloud via `https://ollama.com`
- Primary model: `ollama/gpt-oss:20b`

## Access Model

- Shared operator workstation context
- Shared SSH key:
  `C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519`
- Shared SSH path:

```bash
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 openclaw@178.128.225.131
```

- Shared provider auth path: DigitalOcean via `doctl`
- Intended private-ops target: `Tailscale + SSH`
- Current host fallback: direct SSH over public IP

The host is operable by Codex, Claude Code, OpenCode, and the owner through the
same workstation-level SSH path. No per-agent cloud credentials are required.

## On-Host Layout

- Repo root: `/home/openclaw/openclaw_assistant_business`
- OpenClaw config: `/home/openclaw/.openclaw/openclaw.json`
- OpenClaw env: `/home/openclaw/.openclaw/.env`
- User unit:
  `/home/openclaw/.config/systemd/user/openclaw-gateway.service`
- Log file:
  `/tmp/openclaw-1000/openclaw-2026-03-08.log`
- Tenant template reference:
  `docs/operations/tenant-template.md`

## Public Ingress Model

- Caddy terminates HTTPS on `178.128.225.131.sslip.io`
- Only `/webhooks/shopify` is reverse-proxied to `127.0.0.1:18789`
- Other public paths return `404`
- HMAC verification and replay protection remain plugin-enforced
- `sslip.io` is acceptable for a learning host but is not stable enough for a
  long-lived tenant environment because the hostname is tied directly to the VM
  IP and changes if the host IP changes

## Operational Commands

Restart the gateway:

```bash
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
```

Inspect service status:

```bash
systemctl --user status openclaw-gateway --no-pager
```

Inspect recent logs:

```bash
tail -n 80 /tmp/openclaw-1000/openclaw-2026-03-08.log
```

Run smoke checks:

```bash
mkdir -p /home/openclaw/tmp
tr -d '\r' < /home/openclaw/openclaw_assistant_business/scripts/smoke-check.sh > /home/openclaw/tmp/smoke-check.sh
chmod +x /home/openclaw/tmp/smoke-check.sh
OPENCLAW_ENV_FILE=/home/openclaw/.openclaw/.env OPENCLAW_GATEWAY_HOST=127.0.0.1 /home/openclaw/tmp/smoke-check.sh
```

## Validated Outcomes

- Remote bridge host provisioned and reachable over SSH
- OpenClaw gateway installed and running under a user systemd unit
- Shopify plugin loaded from source path on the host
- Remote smoke checks passed
- Telegram channel configured on the host with DM allowlist restricted to the
  owner's chat ID
- Real inbound Telegram messages from the owner were received on the host and
  real Telegram replies were sent back successfully
- Gateway-level outbound Telegram delivery was verified with
  `openclaw message send --channel telegram`
- Webhook subscriptions created against the real Shopify store
- A real Shopify-originated order event reached the host and was recorded as
  processed for both `orders/updated` and `orders/create`
- The same real order event later produced a `snapshot_refresh` / `sync` audit
  pair and updated the latest snapshot on-host
- Public HTTPS ingress accepted a correctly signed webhook request and recorded
  it in the remote audit log
- Bad env-backed webhook secret caused plugin registration failure with explicit
  log output and made plugin tools unavailable
- Rollback rehearsal succeeded using an archive snapshot restore
- A second disposable tenant was deployed on the same host during `WP-015`
  using its own OpenClaw profile, app copy, gateway token, service unit, and
  loopback port, then removed again without affecting the owner tenant

## Important Limitations Found

- Current OpenClaw plugin failures do not stop the gateway process itself; they
  prevent the plugin from loading. Operators must treat missing plugin tools as
  deployment failure.
- This host was deployed from an operator-pushed archive, not an on-host Git
  checkout. Rollback therefore uses archive snapshots, not `git checkout`.
- The current Shopify app token is read-only (`read_products`, `read_orders`,
  `read_inventory`, `read_customers`). That still allowed real webhook
  subscription registration and live order-delivery confirmation, but not
  programmatic mutation of store objects for broader event testing.
- Webhook-driven refresh is not immediate in the current bridge shape. The
  webhook handler schedules a debounced sync with a 2-minute delay, and the host
  poller also runs every 2 minutes, so end-to-end refresh latency can approach
  about 4 minutes depending on timing.

## Issues Encountered And Resolutions

These are the concrete issues found while bringing up the first DigitalOcean
learning host and the resolution used for each.

### 1. Private repo access on-host was not available

- The host could not authenticate directly to the private repo for `git clone`.
- Resolution: deploy using an operator-pushed archive sync from the trusted
  workstation.
- Operational lesson: keep archive-sync deployment and archive-based rollback as
  first-class documented paths, not just fallback ideas.

### 2. Windows-to-Linux line endings broke remote script execution

- `scripts/smoke-check.sh` copied from the Windows workstation arrived with CRLF
  line endings and Linux attempted to execute `/path/to/script^M`.
- Resolution: normalize on-host with `tr -d '\r'` before executing.
- Operational lesson: any script copied from the workstation to Linux should be
  treated as suspect until normalized or transferred with LF preserved.

### 3. OpenClaw plugin startup contract mismatch only appeared on the real host

- The Shopify plugin registered a startup service using `name`, but the real
  gateway expected `id`.
- Resolution: fix the plugin to use the actual gateway contract and add test
  coverage.
- Operational lesson: local shims are not enough; real-host validation is what
  exposes integration seam mismatches.

### 4. Async preflight was too late to block bad env-backed secrets

- Env-backed secret failures discovered in async startup paths did not stop the
  plugin tools from registering.
- Resolution: add synchronous env-backed deployment preflight in plugin
  registration before tools are exposed.
- Operational lesson: secrets that can be read synchronously should be validated
  synchronously so bad deployments fail early and clearly.

### 5. Explicit Ollama provider config was stricter than the runtime fallback

- Setting `models.providers.ollama` with only `baseUrl/api/apiKey` made the
  gateway reject config because `models.providers.ollama.models` is required by
  schema.
- Resolution: add an explicit `models` entry for `gpt-oss:20b` with
  context-window metadata from Ollama Cloud.
- Operational lesson: when adding an explicit provider block, validate against
  schema requirements first; runtime fallback behavior does not imply config
  validity.

### 6. Duplicate gateway processes caused confusing port and polling behavior

- During Telegram setup there were two `openclaw-gateway` processes on the host,
  with one listening on `18789` and another orphan listening on `18790`.
- Resolution: identify them with `ps` and `ss`, kill the orphan process, and
  keep the user `systemd` unit as the only owner of the gateway runtime.
- Operational lesson: after restarts and manual experiments, verify there is
  exactly one gateway process and one intended listener set.

### 7. Telegram long-polling conflicts can appear when the same bot is active elsewhere

- Telegram returned `409 getUpdates conflict` during early verification,
  indicating another live poller was using the same bot.
- Resolution: reduce the host to one local gateway process, then continue
  verification until inbound traffic was observed successfully on this host.
- Operational lesson: one bot token should have one active long-poll consumer
  unless you deliberately move to webhook mode.

### 8. Old Shopify subscriptions to previous endpoints can create misleading failures

- Shopify admin still showed failures for older webhook subscriptions targeting a
  different host/path, which could be mistaken for learning-host failures.
- Resolution: compare callback URL and subscription ID before treating a Shopify
  admin error as a problem on the current host.
- Operational lesson: stale subscriptions from earlier experiments should be
  removed or clearly separated from the active learning-host endpoint.

### 9. Full tenant isolation on the current host is constrained by host privileges

- The host does not provide passwordless `sudo`, root-managed container runtime,
  supported user-service mount namespacing, or working rootless `unshare`
  remapping for the `openclaw` account.
- Resolution: `WP-015` used the lightest repeatable boundary available on this
  box: one OpenClaw named profile + one app copy + one user `systemd` service +
  one loopback port per tenant.
- Operational lesson: this is good enough to validate repeatable per-tenant
  operations and state/config separation on the learning host, but it is not the
  final production isolation model. The stronger boundary still needs a later
  hardening packet.
