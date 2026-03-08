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
