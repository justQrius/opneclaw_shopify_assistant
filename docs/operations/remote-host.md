# Cloud Bridge Host Reference

For the dedicated Hermes proof host introduced by `WP-032`, see
`docs/operations/hermes-proof-host.md`. This document remains the historical
reference for the pre-composite OpenClaw bridge hosts.

Status note as of `2026-04-01`: the original learning host
`178.128.225.131` (`openclaw-bridge-wp013`) has been released from this repo
and reassigned to another project. It is no longer a standby or rollback host
for this codebase. The retained OpenClaw rollback surface for this repo is the
hardened host at `143.110.219.117`.

This document records the actual command surface and deployment shape validated
during `WP-013`.

## Classification

- Environment: historical learning host reference only
- Purpose: preserve the validated pre-composite bridge shape and command surface
- Not a customer tenant
- Not the final hosted architecture

## Current Host Shape

- Provider: DigitalOcean
- Region: `tor1`
- VM size: `s-1vcpu-2gb`
- OS: Ubuntu 24.04
- Runtime user: `openclaw`
- OpenClaw gateway bind: `127.0.0.1:18789`
- Learning-host gateway status after `WP-021`: stopped except for rollback drills
- Public webhook URL retained for rollback infrastructure only:
  `https://178.128.225.131.sslip.io/webhooks/shopify`
- Shopify subscriptions for that learning-host URL were removed in `WP-022`;
  rollback webhook delivery now requires subscription re-creation or repointing
- Telegram bot after standby normalization: `@Clawownerbot`
- Telegram DM allowlist: `8370336410`
- Model provider: Ollama Cloud via `https://ollama.com`
- Active auth env path for OpenClaw tenants: `OPENAI_API_KEY` (with Ollama-compatible env aliases kept in sync)
- Primary model: `openai/glm-5:cloud`

## Primary Hardened Host (`WP-016` -> `WP-021`)

- Provider: DigitalOcean
- Region: `tor1`
- VM size: `s-2vcpu-4gb`
- OS: Ubuntu 24.04
- Host name: `openclaw-hardened-wp016`
- Public IP: `143.110.219.117`
- Runtime: Docker Engine + Docker Compose plugin
- Purpose: active hardened owner runtime plus hosted-beta boundary
- Active owner tenant: `proof-owner` on `127.0.0.1:19789`
- Additional hosted tenant: `cleveruseful-beta` on `127.0.0.1:19790`
- Disposable validated test tenant: `proof-test` on `127.0.0.1:19790` (removed
  after proof; later port reused by beta tenants)
- `WP-017` also validated host-local provisioning scripts by creating,
  updating, smoke-checking, and removing `wp017-proof` on `127.0.0.1:19790`
- `WP-019` added a minimal onboarding service on the hardened host:
  - public onboarding URL: `https://143.110.219.117.sslip.io/onboard`
  - host-loopback pending queue: `127.0.0.1:19801`
  - onboarding storage root: `/srv/openclaw-onboarding/`
  - current beta flow now also serves:
    - `/onboard/complete`
    - `/onboard/status?shop=<shop>`
    - `/status?shop=<shop>`
    - `/status/disconnect?shop=<shop>`
- `WP-021` added repo-managed public owner webhook ingress on the same host:
  - public webhook URL: `https://143.110.219.117.sslip.io/webhooks/shopify`
  - public non-POST probe result: `405`
  - public `/onboard/pending` remains blocked (`404`)
  - host-loopback `/onboard/pending` remains available (`200`)
  - canonical network step:
    `bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner`
    after recreating `onboarding-caddy` or changing the owner webhook target

This host later carried the active owner runtime and then became the retained
OpenClaw rollback baseline after the Hermes proof host was introduced. The
original learning host is no longer reserved for this repo.

`WP-032` exercised the hardened host as a real rollback target on
`2026-03-31`: the container set was restarted from the repo wrappers,
`proof-owner` passed smoke after a short boot grace period, a real Telegram
message was sent successfully from the rollback baseline, and the host was then
stopped again after Hermes was restored on the proof host.

## Access Model

- Shared operator workstation context
- Shared SSH key:
  `C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519`
- Shared SSH path:

```bash
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 openclaw@178.128.225.131
```

- Hardened-host SSH path:

```bash
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 root@143.110.219.117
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

## Hardened-Host Steady-State Procedure

Use this as the single operator checklist for the post-`WP-021` / post-`WP-022`
steady state.

## WP-029 App Identity Transition Model

`WP-029` uses explicit dual-app coexistence:

- `proof-owner` remains on the legacy Shopify app identity during this packet.
- New external beta merchants onboard through the new partner-managed
  multi-store app identity.
- The onboarding host is the only component rotated during WP-029.
- Owner-tenant reinstall/cutover is deferred until external-store proof is
  green.

Why this matters:

- The Shopify app client secret is also the webhook trust secret for tenants
  provisioned through that app identity.
- Rotating onboarding to a new app does not migrate the owner tenant's existing
  install state or token.
- External-store unlock should not put the already-working owner tenant at risk.

### Rotate the onboarding app identity

Once the new partner-managed Shopify app exists and you have its client id and
client secret:

1. Save the new client secret to a temporary file on the host.
2. Run:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/rotate-shopify-app.sh \
  --client-id <new-client-id> \
  --client-secret-file /path/to/new-client-secret.txt \
  --label wp029
```

This updates both:

- `SHOPIFY_CLIENT_ID` / `SHOPIFY_CLIENT_SECRET` in
  `/srv/openclaw-onboarding/onboarding.env`
- `/srv/openclaw-onboarding/secrets/shopify-webhook-secret.txt`

It then redeploys the onboarding container via `ops/onboarding/deploy.sh`,
probes `/onboard`, and writes a rollback bundle under:

```text
/srv/openclaw-onboarding/backups/shopify-app-rotation-<timestamp>-wp029
```

### Roll back the onboarding app identity

If external-store install, OAuth callback, or webhook proof fails under the new
app identity:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/rotate-shopify-app.sh \
  --rollback \
  --rollback-dir /srv/openclaw-onboarding/backups/shopify-app-rotation-<timestamp>-wp029
```

Then verify:

```bash
curl -fsS http://127.0.0.1:19801/onboard >/dev/null
```

and confirm the owner-store status flow still works.

WP-029 proof of mechanism:

- no-op rotation executed successfully on 2026-03-26 against the current live
  app identity
- rollback bundle created at:
  `/srv/openclaw-onboarding/backups/shopify-app-rotation-20260326T163151Z-wp029-noop`
- rollback executed successfully from that bundle
- `/onboard` returned healthy after both the forward no-op rotation and the rollback

### Distinguish app-distribution failures from host-runtime failures

- If Shopify shows
  `This app can't be installed on this store... same organization`
  before redirecting back to `/onboard/callback`, that is an app-distribution
  boundary, not a host/runtime failure.
- If Shopify returns to `/onboard/callback` and the onboarding host logs an
  HMAC or token-exchange error, that is a host/app-config issue.
- If onboarding reaches `provisioning` and later fails, that is a host/runtime
  or tenant-lifecycle issue, not an app install-eligibility issue.

### WP-029 2026 Shopify distribution/testing constraints

During WP-029 execution we confirmed the following practical constraints in the
current Shopify Dev Dashboard / Partner Dashboard model:

- `Public distribution` plus `limited visibility` is still a real Shopify App
  Store listing/review path. Limited visibility reduces discoverability; it
  does not avoid listing content or review requirements.
- Partner-created draft/custom app install surfaces currently bias toward
  Dev Dashboard development stores and the allowed store picker for the owning
  organization. This is consistent with the observed install picker behavior on
  the workstation during WP-029.
- `Custom distribution` is documented by Shopify for a single store, multiple
  stores in the same Plus organization, or transfer-disabled development stores
  only. It is not the path for a broader unrelated-merchant beta.
- Dev Dashboard development stores remain the clean official path for internal
  QA and app-development testing.

Operational implication:

- Internal QA / demos: use Dev Dashboard development stores.
- One-off single-merchant proof: custom distribution can be considered, but do
  not treat it as a scalable multi-merchant beta path.
- Unrelated-merchant beta cohort: public distribution likely implies review /
  listing readiness and should be treated as a separate go-to-market decision,
  not just a credential rotation task.

### After recreating `onboarding-caddy`

Reattach the public Caddy container to the owner tenant network so
`proof-owner:18789` resolves again from the proxy container:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner
```

Then verify:

```bash
curl -i https://143.110.219.117.sslip.io/webhooks/shopify
curl -i https://143.110.219.117.sslip.io/onboard
```

Expected:

- `/webhooks/shopify` returns `405` on a non-POST probe
- `/onboard` returns `200`

### After a hardened-host reboot

1. Confirm the expected containers are running:

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
```

Expected containers:

- `proof-owner`
- `cleveruseful-beta`
- `onboarding`
- `onboarding-caddy`

2. Re-run the Caddy network attachment step in case the proxy container was
   recreated:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner
```

3. Smoke-check both managed tenants:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-smoke.sh --tenant proof-owner
bash ops/tenant-smoke.sh --tenant cleveruseful-beta
```

4. Re-check public ingress:

```bash
curl -i https://143.110.219.117.sslip.io/webhooks/shopify
curl -i https://143.110.219.117.sslip.io/onboard
curl -i https://143.110.219.117.sslip.io/onboard/pending
curl -i http://127.0.0.1:19801/onboard/pending
```

Expected:

- public `/webhooks/shopify` returns `405`
- public `/onboard` returns `200`
- public `/onboard/pending` returns `404`
- host-loopback `/onboard/pending` returns `200`

### After a repo sync or tenant update

Update tenants one at a time:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-update.sh --tenant proof-owner
bash ops/tenant-update.sh --tenant cleveruseful-beta
```

Then:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner
bash ops/tenant-smoke.sh --tenant proof-owner
bash ops/tenant-smoke.sh --tenant cleveruseful-beta
curl -i https://143.110.219.117.sslip.io/webhooks/shopify
```

If `proof-owner` is configured for Telegram delivery on current OpenClaw
releases, make sure the rendered tenant config allows the bundled `telegram`
plugin in addition to `shopify-assistant`; channel config alone is not enough to
load the poller.

If the owner bot token is shared with another active runtime, only one runtime
should be polling it at a time. Stop the competing poller before judging the
hardened-host tenant unhealthy from `409 getUpdates conflict` errors.

### After adding or removing a tenant

- if the tenant owns public webhook ingress, update the repo-managed
  `ops/onboarding/Caddyfile`
- recreate/reload `onboarding-caddy` as needed
- reattach tenant networks with
  `bash ops/onboarding/attach-tenant-network.sh --tenant <tenant>`
- smoke-check all remaining managed tenants

### After a merchant completes OAuth onboarding

The intended beta path is now:

- merchant completes Shopify OAuth
- merchant connects Telegram on the web page and submits their chat ID
- onboarding server writes `metadata.json`, transitions the request into
  `provisioning`, and triggers `approve-onboarding.sh` automatically
- progress page polls `/onboard/status?shop=<shop>` until the request becomes
  `provisioned` or `failed`
- merchant reaches `/status?shop=<shop>` via Shopify re-auth and an HMAC-signed
  session cookie

For developer-owned app installs, `/onboard` is now install-aware:

- if Shopify launches the app with signed query parameters (`shop`,
  `timestamp`, `hmac`), the onboarding service validates that launch context
  first
- valid launch context skips the generic store-domain form and continues
  automatically with the configured backend app identity
- already-provisioned stores reached through that signed launch path are routed
  directly to `/status?shop=<shop>` instead of restarting onboarding
- invalid or mismatched launch context returns a clear error page instead of
  redirecting or re-prompting for the store domain

Operational implication: Partner Dashboard App URL remains `/onboard`; no
second post-install entry path is required.

Operator queue inspection still exists as a recovery/debug path:

```bash
curl -s http://127.0.0.1:19801/onboard/pending
```

Host env required for the automated lifecycle:

- `TELEGRAM_BOT_USERNAME`
- `SESSION_SECRET`
- `APPROVE_ONBOARDING_COMMAND_JSON`
- `TENANT_STATUS_COMMAND_JSON`
- `TENANT_REMOVE_COMMAND_JSON`
- `TENANT_GATEWAY_HOST` (`host.docker.internal` when the onboarding service runs in a container)
- `LIFECYCLE_API_TOKEN`
- optional: `PROVISIONING_TIMEOUT_MS`

Container runtime requirement for the automated lifecycle:

- the onboarding container must include `--add-host host.docker.internal:host-gateway`
  so host-local tenant ports (`127.0.0.1:19789+`) remain reachable through
  `TENANT_GATEWAY_HOST=host.docker.internal`
- the onboarding container must also include `bash` and `python3`; both are
  required by the lifecycle command path (`approve-onboarding.sh`,
  `tenant-status.sh`, `tenant-remove.sh`)
- the onboarding container must mount both `/srv/openclaw-tenants` and
  `/var/run/docker.sock`; the lifecycle scripts need tenant env/state and the
  Docker daemon to create, inspect, and remove tenant containers

Redeploy the onboarding container from the repo-managed Dockerfile:

```bash
cd /root/openclaw_assistant_business
bash ops/onboarding/deploy.sh
```

This script rebuilds `ops/onboarding/Dockerfile`, recreates the `onboarding`
container, mounts `/srv/openclaw-onboarding`, `/srv/openclaw-tenants`, and
`/var/run/docker.sock`, and verifies `bash` + `python3` inside the running
container.

Tenant creation now also expects the host env:

- `ONBOARDING_LIFECYCLE_URL`
- `ONBOARDING_LIFECYCLE_TOKEN`

These are injected into tenant env files so `app/uninstalled` can call back into
the onboarding service and trigger the same tenant removal path used by the
merchant disconnect button.

Manual approve remains the fallback path from the workstation:

```powershell
pwsh -NoProfile -File ops/provision.ps1 `
  -Action approve `
  -Store <pending-dir> `
  -Tenant <optional-tenant-override> `
  -DeliveryChannel telegram `
  -DeliveryTo <chat-id> `
  -TelegramBotTokenFile C:\path\to\telegram-bot-token.txt
```

Then inspect the resulting metadata on the host:

```bash
cat /srv/openclaw-onboarding/pending/<pending-dir>/metadata.json
# or on success:
cat /srv/openclaw-onboarding/provisioned/<pending-dir>/metadata.json
```

Interpretation:

- `status: "failed"` means tenant create, webhook setup, cron install, or sync
  failed; inspect `lastFailure`
- `status: "provisioned"` means tenant create, cron install, sync, and the
  metadata close-out succeeded

Model validation note:

- `ollama/minimax-m2.7` produced repeated upstream `503 Service Temporarily
  Unavailable` responses during live Telegram runs on March 26, 2026. Keep
  `ollama/gpt-oss:20b` as the provisioning default unless a candidate model is
  explicitly validated on the hardened host first.
- Direct Ollama Cloud verification on March 26, 2026:
  - `GET https://ollama.com/api/tags` with the active API key listed
    `minimax-m2.7`
  - `POST https://ollama.com/api/chat` with `model=gpt-oss:20b` returned `200`
  - `POST https://ollama.com/api/chat` with `model=minimax-m2.7` returned `503`
  - `POST https://ollama.com/api/chat` with `model=minimax/minimax-m2.7`
    returned `404`
- Conclusion: the key and native API path are valid; `minimax-m2.7` currently
  fails as an upstream model-serving issue (or unavailable entitlement) rather
  than a missing auth or wrong base URL.
- `lastWarning` means the tenant is healthy but the first brief delivery did
  not complete cleanly
- retry from `failed` is safe only when the tenant does not already exist

### Routine health check

Smoke:

```bash
cd /root/openclaw_assistant_business
bash ops/tenant-smoke.sh --tenant proof-owner
bash ops/tenant-smoke.sh --tenant cleveruseful-beta
```

Logs:

```bash
docker logs --tail 100 proof-owner
docker logs --tail 100 cleveruseful-beta
docker logs --tail 100 onboarding
docker logs --tail 100 onboarding-caddy
```

Webhook subscription inventory:

Use the Shopify Admin API `webhookSubscriptions` GraphQL query against
`cleveruseful.myshopify.com` with the active owner app token. As of `WP-022`,
the expected steady-state result is exactly four active subscriptions pointing
to `https://143.110.219.117.sslip.io/webhooks/shopify`:

- `PRODUCTS_UPDATE`
- `ORDERS_CREATE`
- `ORDERS_UPDATED`
- `APP_UNINSTALLED`

## Learning-Host Standby Exit Criteria

The learning host remains on standby after `WP-021`; it is not yet eligible for
decommission planning by default.

- Soak period start: `2026-03-10` (owner cutover in `WP-021`)
- Earliest decommission-planning eligibility: `2026-03-24`
- Standby cost: as of `2026-03-10`, a DigitalOcean Basic `1 vCPU / 2 GiB`
  Droplet is `$12.00/month` per the live
  [Droplet pricing page](https://www.digitalocean.com/pricing/droplets)

Stable hardened-host operation for soak exit means all of the following are
true for the full soak period:

- zero unplanned owner-tenant outages
- daily brief delivered successfully every day
- at least one successful webhook event received and processed on the hardened
  host since cutover
- no rollback to the learning host required
- both managed tenants (`proof-owner`, `cleveruseful-beta`) pass smoke checks
  at soak-end

Exit gate:

- if any criterion fails, the learning host remains on standby and the soak
  period resets from the date of the last failure
- if all criteria pass at soak-end, the owner may approve a separate
  decommission-planning packet covering archival, resource cleanup, and rollback
  removal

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
- A second DigitalOcean host was provisioned during `WP-016` and used to prove
  container-per-tenant isolation with separate Docker networks, mounted tenant
  homes, and distinct published loopback ports
- On that hardened host, `proof-owner` and `proof-test` both passed smoke
  checks independently, and `proof-test` was then removed without affecting
  `proof-owner`
- On that hardened host, the scripted `WP-017` path successfully created,
  updated, smoke-checked, and removed `wp017-proof` without affecting
  `proof-owner`
- `WP-018` then proved the workstation-side PowerShell wrapper against the same
  hardened host by creating, updating, smoke-checking, and removing
  `wp018-proof`, while `proof-owner` and the real owner host stayed healthy
- `WP-019` then proved the first customer-facing onboarding seam on the same
  hardened host: Shopify OAuth stored a verified pending token for
  `cleveruseful.myshopify.com`, `provision.ps1 -RemoteShopifyTokenPath`
  provisioned tenant `cleveruseful-beta`, smoke passed on `127.0.0.1:19790`,
  the pending entry moved into `provisioned/`, and the first Telegram message
  was delivered from the new tenant
- `WP-020` then replaced the hardened-host Control UI Host-header fallback with
  explicit loopback `allowedOrigins`, kept `proof-owner` and `cleveruseful-beta`
  healthy, proved a disposable tenant `wp020-proof` on the same safe model, and
  confirmed Control UI access over an actual workstation SSH tunnel
- `WP-021` then reused `proof-owner` as the real owner tenant, registered a
  fresh hardened-host webhook subscription set for
  `https://143.110.219.117.sslip.io/webhooks/shopify`, installed owner cron
  jobs (refresh, daily brief, alerts), proved outbound Telegram delivery from
  `@Clawownerbot`, kept `cleveruseful-beta` healthy on its separate bot, and
  moved the learning host into stopped-gateway standby after validating a brief
  rollback restart back to the learning host
- `WP-022` then queried the live Shopify Admin API-visible webhook inventory,
  confirmed all 12 subscriptions were visible under the current app token,
  removed the 8 stale Tailscale and learning-host subscriptions, and left only
  the 4 active hardened-host subscriptions in place
- the public onboarding Caddy container now has a repo-managed attachment step
  into `proof-owner-net` via
  `ops/onboarding/attach-tenant-network.sh`, so the webhook route is
  reproducible after proxy recreation instead of depending on a remembered
  manual `docker network connect`

## Important Limitations Found

- Current OpenClaw plugin failures do not stop the gateway process itself; they
  prevent the plugin from loading. Operators must treat missing plugin tools as
  deployment failure.
- This host was deployed from an operator-pushed archive, not an on-host Git
  checkout. Rollback therefore uses archive snapshots, not `git checkout`.
- The current Shopify app token is read-only (`read_products`, `read_orders`,
  `read_inventory`, `read_customers`). That still allowed real webhook
  subscription registration and live order-delivery confirmation, but not
  programmatic mutation of store objects for broader event testing. During
  `WP-021`, that meant the hardened-host webhook cutover path was proven with a
  valid HMAC-signed synthetic callback after the active hardened-host
  subscriptions were registered, rather than with a programmatically forced
  Shopify-originated mutation.
- Shopify's current app-access UI no longer exposes a separate
  `write_webhook_subscriptions` scope toggle. If webhook registration breaks,
  treat it as an app-install / app-config / callback-url / webhook-secret issue
  first, not as a missing webhook-scope checkbox.
- The current owner-store legacy app identity is also not the right place to
  assume new approval-gated scope expansion. `read_all_orders` and broader
  protected-customer-data use should be treated as future app-identity /
  distribution work, not as a same-day owner-runtime tweak.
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
  During `WP-021`, the managed deployments were normalized further so the owner
  and beta tenants now use distinct bot tokens and the learning host stays
  stopped unless rollback is being exercised.
- Operational lesson: one bot token should have one active long-poll consumer
  unless you deliberately move to webhook mode.

### 8. Old Shopify subscriptions to previous endpoints can create misleading failures

- Shopify admin still showed failures for older webhook subscriptions targeting a
  different host/path, which could be mistaken for learning-host failures.
- Initial resolution: compare callback URL and subscription ID before treating a
  Shopify admin error as a problem on the current host.
- `WP-022` resolution: inventory the live app-owned subscriptions through the
  Admin API, verify the hardened-host topic coverage first, then delete the 8
  stale Tailscale and learning-host subscriptions. After cleanup, only the 4
  hardened-host subscriptions remain API-visible for the current app.
- Operational lesson: stale subscriptions should be removed once the active path
  is proven. Until then, separate them explicitly from the current endpoint so
  admin failures are not misread.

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

### 10. OpenClaw's published npm package still needs `git` during image build

- Building the hardened tenant image failed initially because
  `npm install -g openclaw@2026.3.2` tried to resolve a git-backed dependency.
- Resolution: install `git` in the container image before running `npm install`.
- Operational lesson: the tenant image should treat `git` as a build dependency
  until the upstream package graph no longer requires it.

### 11. World-writable repo permissions caused plugin auto-load rejection in the container

- The repo tree synced from the Windows workstation was world-writable inside
  the image, and OpenClaw refused to trust the plugin path.
- Resolution: normalize the copied repo permissions in the container image with
  `chmod -R u=rwX,go=rX /opt/openclaw_assistant_business`.
- Operational lesson: containerized plugin paths must be explicitly
  non-world-writable or the runtime will correctly refuse them.

### 12. Containerized gateway bind needed explicit Control UI fallback

- The containerized gateway had to bind `lan` so the host loopback port mapping
  could reach it, and that made OpenClaw refuse startup without explicit
  Control UI origin handling.
- `WP-016` resolution: set
  `gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true` in the
  hardened-host tenant config as a break-glass bridge-stage workaround.
- `WP-020` resolution: replace the fallback with explicit
  `gateway.controlUi.allowedOrigins` for each tenant's published loopback port:
  - `http://127.0.0.1:<port>`
  - `http://localhost:<port>`
- Operational lesson: for the hardened host, explicit published-port origins
  are the narrowest safe control-ui model that still preserves operator access
  over SSH tunnel.

### 23. Existing hardened tenants needed explicit host-port migration before safe origin generation

- `proof-owner` was created before the scripted tenant metadata existed, so its
  env file did not include `TENANT_HOST_PORT` even though Docker had published
  `127.0.0.1:19789`.
- Resolution: backfill `TENANT_HOST_PORT=19789` into the tenant env, regenerate
  the config through the shared renderer, then restart and smoke-check the
  tenant.
- Operational lesson: when a config generator starts depending on tenant
  metadata that older tenants may not have, migrate the metadata first and only
  then regenerate config.

### 13. Mounted tenant homes must be owned by the container user

- The container runs as the non-root `node` user. When the host-mounted tenant
  home was root-owned, startup failed with `mkdir: cannot create directory
  '/srv/tenant/tmp': Permission denied`.
- Resolution: `chown -R 1000:1000 /srv/openclaw-tenants/<tenant>/home` before
  starting the tenant container.
- Operational lesson: mounted tenant volumes need ownership and permissions that
  match the runtime UID inside the image.

### 14. Generated tenant files on the hardened host also suffered from CRLF drift

- The generated tenant `openclaw.json` and `.env` files on the hardened host
  picked up carriage returns, which broke JSON5 parsing and token matching.
- Resolution: rewrite or normalize generated tenant files to LF before
  restarting the containers.
- Operational lesson: CRLF normalization is not just a copied-script issue; any
  generated operator file written from the shared Windows workstation context
  should be treated as suspect until normalized.

### 15. Pre-script proof tenants did not yet carry all scripted metadata

- The original `proof-owner` tenant from `WP-016` had a valid env file and
  published port, but it did not include `TENANT_HOST_PORT`, which made the
  first scripted smoke path fail.
- Resolution: make the shared tenant helper fall back to Docker port inspection
  when the newer env metadata is absent.
- Operational lesson: lifecycle automation should tolerate older-but-valid
  tenant shapes instead of assuming every tenant was created by the latest
  script version.

### 16. The first file-generation helper dropped piped content entirely

- The initial `write_text_lf` helper used a Python heredoc in a way that
  consumed stdin for the script body instead of the piped content, leaving the
  generated `.env` and `openclaw.json` empty.
- Resolution: rewrite the helper so it normalizes CRLF to LF while preserving
  the piped file content.
- Operational lesson: file-generation helpers need real host proof, not just
  syntax checks. Empty generated config is easy to miss until the container
  actually starts.

### 17. New tenant startup on the hardened host was slower than the first wait window

- `wp017-proof` eventually started and passed smoke checks, but the initial
  30-second readiness loop timed out before the tenant became healthy.
- Resolution: extend the create/update wait window to 90 seconds for this
  hardened-host shape.
- Operational lesson: readiness timing should be based on real container/image
  startup behavior on the target host, not on optimistic local timings.

### 18. Embedded template code should prefer the most broadly compatible syntax

- The first `tenant-create.sh` template used a walrus-expression form that the
  embedded Python rejected on-host during config generation.
- Resolution: rewrite the conditional using a simple assignment plus ordinary
  conditional logic.
- Operational lesson: provisioning templates should bias toward boring,
  compatible syntax because they run inside host automation where failure leaves
  partial tenant state behind.

### 19. Workstation-side provisioning actions should be treated as serialized per host

- During `WP-018` verification, running update/smoke/remove in parallel against
  the same hardened host caused transient failures because the repo-sync step
  intentionally replaces `/root/openclaw_assistant_business` before invoking
  the host-local scripts.
- Resolution: validate `WP-018` with one action at a time, which is the real
  operator contract for this wrapper.
- Operational lesson: until a host-side sync lock exists, run one provisioning
  action at a time per hardened host. Parallel workstation wrappers against the
  same host are not a supported operational pattern.

### 20. Shopify OAuth fails until the new callback URL is released in the Partners app

- The first live OAuth attempt failed with
  `invalid_request: The redirect_uri is not whitelisted`.
- Resolution: create a new app version in Shopify Partners, add:
  - app URL: `https://143.110.219.117.sslip.io/onboard`
  - redirect URL:
    `https://143.110.219.117.sslip.io/onboard/callback`
  then release/apply that version before retrying the flow.
- Operational lesson: onboarding-host changes that affect OAuth callbacks must
  be treated as app-config changes, not just host changes.

### 21. Docker loopback publishing is the real privacy boundary for `/onboard/pending`

- The first implementation also checked `req.socket.remoteAddress` inside the
  onboarding container and returned `403`, even for the host's loopback curl.
- Resolution: rely on the actual host binding (`127.0.0.1:19801`) and the
  Caddy public-route allowlist instead of trying to infer loopback from the
  container's remote address.
- Operational lesson: when a service is published only on host loopback,
  container-local remote-address checks can be misleading because Docker bridge
  addresses are not the same as the host loopback address.

### 22. PowerShell binary tar piping corrupted the working-tree sync on the real path

- The original `provision.ps1` sync path streamed `tar -cf - ... | ssh ...`,
  which worked earlier but later corrupted the archive on the live path with tar
  header errors.
- Resolution: change the wrapper to create a local temporary tar file, upload it
  with `scp`, extract it on the hardened host, then remove the temp archive.
- Operational lesson: current-working-tree sync should stay binary-safe end to
  end; on the shared Windows workstation, an explicit tar file plus `scp` is
  more robust than a PowerShell binary pipeline.
