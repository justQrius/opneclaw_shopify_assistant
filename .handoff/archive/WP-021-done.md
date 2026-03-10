# Current Work Packet

## Header

- Packet ID: `WP-021`
- Title: Owner Tenant Migration To Hardened Host
- Status: done
- Gate: `research/29` Stage 3→4 transition — consolidate the owner onto the
  hardened boundary before managed beta
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional — hardened host Caddy/Docker
  networking investigation if useful)
- Support scope: isolated investigation only; does not own the main code path
- Research/design support: `Claude Code`
- Created: `2026-03-10T07:30:00Z`
- Updated: `2026-03-10T18:30:00Z`

## Problem

The owner tenant — the first and most active deployment — is still running on
the older learning-host shape (WP-013/D005): a direct `systemd` process under
the `openclaw` user on a small `s-1vcpu-2gb` VM with profile-based isolation.
Meanwhile, the hardened host (WP-016/D007) now represents the validated target
boundary for all tenants: container-per-tenant isolation, per-tenant Docker
networks, mounted tenant homes, explicit allowed origins (WP-020), scripted
provisioning (WP-017/WP-018), and customer onboarding (WP-019).

The owner being on a different, weaker infrastructure shape creates three
problems:

1. **Split-brain operations**: two hosts, two deployment models, two Caddy
   configurations, two operational surfaces. Every future change must be tested
   and deployed against both shapes.

2. **Security posture gap**: the learning host provides only same-user profile
   isolation (D006), which WP-015 and WP-016 explicitly documented as
   insufficient for the production boundary. The owner tenant does not benefit
   from the filesystem, process namespace, or network isolation that
   hardened-host tenants already have.

3. **Managed beta prerequisite**: `research/29` Stage 4 (managed beta) requires
   the operator to have reliable visibility and rollback across all tenants.
   Running the owner on a separate, weaker host with a different lifecycle
   model makes that harder, not easier.

The hardened host already runs two live tenants (`proof-owner`,
`cleveruseful-beta`) and has proven capacity for additional workload. Migrating
the owner is now the narrowest step that consolidates infrastructure and
unblocks managed beta readiness.

## Vision Link

- `research/28` Phase A→B transition: the production baseline (Phase A) is
  established; moving toward the production learning loop (Phase B) requires
  the primary tenant to be on the validated deployment shape
- `research/29` Stage 3→4: managed beta requires all tenants on the hardened
  boundary with consistent operational tooling
- `research/09` § security invariants: the owner tenant should benefit from the
  same filesystem, process, and network isolation boundaries that customer
  tenants already have
- `research/20` § trust boundaries: "agentic at the product surface,
  deterministic at the trust boundary" — the owner should not be on a weaker
  trust boundary than customer deployments
- `docs/engineering/01-product-doctrine.md` § production comes first:
  consolidating onto one deployment shape reduces operational burden and
  increases production learning signal

## Hypothesis

If we migrate the owner tenant from the learning host to the hardened host
using the existing provisioning and operational tooling, we can:

- eliminate the split-brain operational surface
- bring the owner under the same security boundary as customer tenants
- prove that the hardened host can serve the full production workload
- unblock managed beta readiness without adding new infrastructure

## Thin-Slice Scope

### 1. Pre-Flight Inventory

Before any migration work, document the owner tenant's current state on the
learning host:

- **Config shape**: current `openclaw.json` and `.env` contents (redacting
  secrets)
- **Active services**: Telegram bot token and chat ID, delivery channel,
  webhook subscriptions and their current URLs, cron/brief schedule
- **Accumulated state**: snapshots, memory, audit logs under
  `/home/openclaw/.openclaw/` — determine what can be regenerated vs. what
  would be lost
- **Shopify connection**: store domain, token scopes
- **Webhook subscription inventory**: list the current owner webhook
  subscription IDs, topics, and callback URLs on the learning host — this is
  required before cutover so the implementor can verify post-cutover that the
  active delivery path has moved to the hardened host
- **Telegram bot conflict check**: whether other hardened-host tenants
  (`proof-owner`, `cleveruseful-beta`) share the same Telegram bot token — if
  so, there is already a polling conflict risk (Issue 7) and the migration
  must account for it
- **Ollama/model config**: provider, model ID, API key

This inventory informs the provisioning parameters and identifies any
conflicts before the cutover window opens.

### 2. Determine The Hardened-Host Target Tenant

Decide whether to:

**(a) Reuse `proof-owner`** — if it was provisioned for the same Shopify store
and can be updated in place with the owner's full production config (Telegram,
webhooks, Ollama). This avoids allocating a new port and container, but
requires updating `proof-owner`'s `.env` and `openclaw.json` with the
production values.

**(b) Provision a new `owner` tenant** — if `proof-owner` serves a different
purpose or different store, or if starting clean is simpler. Use
`provision.ps1` with the owner's secrets.

The choice should be documented in `.handoff/DECISIONS.md` with the rationale.

### 3. Provision Or Update The Owner Tenant On The Hardened Host

Set up the owner tenant on the hardened host with:

- Same Shopify store domain and admin token
- Same Telegram bot token, chat ID, and delivery channel config
- Same Ollama model and API key
- Webhook config with the hardened host's public URL (if webhooks are currently
  active on the learning host)

**Telegram single-poller constraint**: the owner tenant container must NOT
start Telegram long-polling while the learning host gateway is still running
with the same bot token. The migration preserves the current bot identity — a
second bot token is not needed. The cutover must sequence so only one poller
is active at a time. Options:

- Stop the learning host gateway BEFORE provisioning on the hardened host
  (simplest — brief downtime during provisioning)
- Provision without Telegram config initially and add it after the learning
  host is stopped
- Accept a brief Telegram 409 conflict if provisioning and cutover happen
  quickly enough

The implementor should choose the safest sequencing for the real conditions.

### 4. Add Webhook Ingress On The Hardened Host

The owner currently has active webhook delivery on the learning host
(`docs/operations/remote-host.md` lines 89–95). That ingress must move to the
hardened host as part of the migration.

- Add a `/webhooks/shopify` route to the hardened host's public HTTPS ingress
  (currently managed by the onboarding Caddy container at
  `ops/onboarding/Caddyfile`)
- Route webhook traffic to the owner tenant's published loopback port
- Resolve the Docker networking path: the Caddy container must be able to
  reach the owner tenant container. This may require a shared proxy network,
  connecting the Caddy container to the owner tenant's Docker network, or
  host-network routing

**Repo-managed source of truth**: the webhook route must be committed to the
repo-managed Caddyfile (currently `ops/onboarding/Caddyfile`, or a new
repo-managed ingress config if the implementor prefers to separate concerns).
A host-only Caddyfile change would create drift and be overwritten by the next
repo sync. The repo source of truth must match the live host config after
deployment.

### 5. Cutover

Execute the migration:

1. Stop the learning host gateway:
   `systemctl --user stop openclaw-gateway`
2. Verify the hardened host owner tenant is running and healthy (smoke check)
3. Verify Telegram delivery from the hardened host (send a test message,
   verify receipt)
4. Verify Telegram receive: send an inbound message to the bot, verify the
   hardened host tenant receives it
5. Verify webhook delivery: confirm the owner's active Shopify webhook
   subscriptions now point to the hardened host URL (the plugin may
   re-register automatically when it starts with the new `webhookPublicUrl`).
   Compare against the pre-flight subscription inventory to identify any
   stale subscriptions still pointing to the learning host URL
6. Run full smoke checks on all hardened-host tenants

The cutover window should be brief. Telegram delivery and webhook ingress will
be unavailable between learning host shutdown and hardened host verification.

### 6. Post-Migration Verification

After cutover:

- Owner tenant passes smoke checks on the hardened host
- Telegram delivery works end-to-end (inbound and outbound)
- At least one Shopify webhook event reaches the hardened host owner tenant
  and is processed
- Daily brief/alert cron schedule is registered and visible on the hardened
  host gateway (positive proof — inspect registered cron entries)
- All non-owner hardened-host tenants pass smoke checks (unaffected)
- Onboarding service remains functional (`/onboard` page loads,
  `/onboard/pending` accessible on host loopback only)

### 7. Learning-Host Standby

- Keep the learning host VM running with the gateway stopped (not deleted)
- Do NOT decommission the learning host in this packet
- Document the learning host's post-migration state in
  `docs/operations/remote-host.md`
- The learning host remains available for rollback for a defined soak period

## Out Of Scope

- Decommissioning the learning host VM or DigitalOcean Droplet
- Platform extraction or control-plane work
- Custom domain or DNS setup (both hosts continue using sslip.io)
- Migrating accumulated OpenClaw state, memory, snapshots, or audit logs from
  the learning host to the hardened host — the tenant starts fresh; snapshots
  regenerate on first sync, and historical data stays on the learning host VM
- Changes to the onboarding service (`ops/onboarding/`)
- Changes to provisioning scripts (`ops/tenant-create.sh`,
  `ops/provision.ps1`) unless a bug is found during migration
- Multi-tenant webhook routing — only the owner tenant receives webhook traffic
  in this slice
- Changing the hardened host VM size or provider
- Changes to the plugin code or OpenClaw gateway
- Cleaning up stale Shopify webhook subscriptions on the old learning host URL
  (acceptable to leave them; they will fail delivery harmlessly)

## Affected Areas

- Files:
  - Modified: `docs/operations/remote-host.md` — update host shape, document
    learning host standby state and hardened host as primary owner deployment
  - Modified: `docs/operations/tenant-template.md` — record the migration as a
    validated outcome
  - Modified: `.handoff/DECISIONS.md` — D010 migration decision (target tenant
    choice, cutover sequence)
  - Modified: `ops/onboarding/Caddyfile` (or a new repo-managed ingress
    config) — add `/webhooks/shopify` route for the owner tenant's webhook
    ingress on the hardened host
  - No plugin or provisioning script changes expected
- Systems:
  - Learning host: gateway stopped, VM kept on standby
  - Hardened host: owner tenant provisioned or updated, Caddy config extended
    if webhooks are active
- Trust boundaries:
  - Owner tenant moves from profile-based same-user isolation (D006) to
    container-per-tenant isolation (D007) — this is a trust boundary
    tightening, not a relaxation
  - Webhook ingress moves from learning host Caddy to hardened host Caddy —
    same HMAC/replay protection enforced by the plugin, different routing path
  - No new trust boundary introduced

## References

### Internal

- `research/09-security-and-access.md` — security invariants, isolation
  requirements
- `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md` —
  trust boundary doctrine
- `research/28-execution-roadmap-and-program-plan.md` — Phase A→B transition
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` —
  Stage 3→4, managed beta requirements
- `docs/operations/remote-host.md` — learning host shape (lines 1–95),
  hardened host shape (lines 27–49), access model, Issue 7 (Telegram polling
  conflict), Issue 8 (stale webhook subscriptions)
- `docs/operations/tenant-template.md` — variant A (learning host) vs
  variant B (hardened host), remaining gaps after WP-020 (lines 959–970)
- `.handoff/DECISIONS.md` — D005 (learning host deployment model), D006
  (profile boundary), D007 (container boundary), D009 (explicit
  allowedOrigins)
- `.handoff/REVIEWS.md` — R001 through R006 (progressive hardening; R006
  confirms no further required follow-ups from the security gap chain)
- `ops/provision.ps1` — workstation-side provisioning wrapper
- `ops/tenant-create.sh` — host-local provisioning
- `ops/tenant-update.sh` — host-local update
- `ops/tenant-smoke.sh` — host-local smoke check
- `ops/render-tenant-config.py` — config generator (emits explicit
  `allowedOrigins` via `TENANT_HOST_PORT`)
- `ops/onboarding/Caddyfile` — current hardened host public ingress routes
  (onboarding only)
- `ops/containers/openclaw-tenant/entrypoint.sh` — container bind strategy

### External

- None new beyond existing references

## Acceptance Criteria

1. The owner tenant runs on the hardened host as a container-per-tenant
   deployment, using the same provisioning tooling validated in WP-017/WP-018
2. The learning host gateway is stopped (not deleted) and the owner tenant no
   longer runs on the learning host
3. The hardened host owner tenant passes smoke checks
4. Telegram delivery works end-to-end from the hardened host owner tenant
   (inbound message received, outbound reply sent)
5. **Webhook preflight**: the pre-flight inventory includes the current owner
   webhook subscription IDs and callback URLs on the learning host
6. **Webhook cutover**: webhook ingress is routed through the hardened host's
   public HTTPS via a repo-managed Caddyfile, and after cutover the active
   owner webhook delivery path points at the hardened host. At least one
   Shopify event is received and processed by the hardened host owner tenant.
   Stale old subscriptions on the learning host URL may be left in place but
   must be identified
7. **Non-owner tenant health**: all non-owner hardened-host tenants
   (`cleveruseful-beta`, and `proof-owner` if it is not the migration target)
   pass smoke checks after the migration — unaffected by the owner cutover
8. The onboarding service on the hardened host remains functional (`/onboard`
   page loads, `/onboard/pending` accessible on host loopback)
9. **Cron/brief continuity**: the expected owner cron/brief schedule is
   registered and visible on the hardened host gateway after first startup.
   Positive proof: query or inspect the gateway's registered cron entries and
   confirm the daily brief schedule exists (whether it auto-re-registered or
   was manually reinstalled)
10. The migration decision (target tenant choice, cutover sequence, webhook
    routing approach) is documented in `.handoff/DECISIONS.md`
11. `docs/operations/remote-host.md` is updated to reflect:
    - the learning host's post-migration standby state
    - the hardened host's new role as the primary owner deployment
12. `docs/operations/tenant-template.md` records the migration as a validated
    outcome under the hardened-host variant
13. Rollback is validated: the learning host gateway can be restarted and the
    owner tenant resumes operation on the learning host within minutes (brief
    rollback test, then stop the learning host again)
14. No Telegram 409 polling conflicts persist after cutover completes

## Tests And Evals

- Tests to add or update: none (no plugin code changes)
- Evals or scenarios to add or run: none
- Manual smoke checks:
  - Owner tenant smoke passes on the hardened host after provisioning
  - Telegram outbound: send a test message from the hardened host owner tenant,
    verify receipt
  - Telegram inbound: send a message to the bot, verify the hardened host
    tenant receives it
  - Webhook: trigger a Shopify event, verify it reaches the hardened host
    owner tenant
  - Webhook subscription inventory: compare pre-flight subscription IDs/URLs
    against post-cutover state, confirm active delivery points to hardened host
  - Cron/brief: inspect registered cron entries on the hardened host gateway,
    confirm the daily brief schedule exists
  - All non-owner hardened-host tenants pass smoke checks (unaffected)
  - Onboarding service `/onboard` page loads
  - Onboarding service `/onboard/pending` accessible on host loopback only
  - Rollback test: restart learning host gateway briefly, verify smoke passes,
    then stop again
  - No Telegram 409 conflicts observed after cutover completes

## Deployment Impact

- Runtime or infrastructure impact:
  - Learning host: gateway stopped, VM kept on standby — brief service gap
    during cutover window
  - Hardened host: one additional tenant container running (or existing
    `proof-owner` updated in place)
  - Hardened host Caddy: possibly extended with `/webhooks/shopify` route
  - No new VMs, no new DigitalOcean resources
- Config or secret impact:
  - Owner's Shopify token, Telegram bot token, Ollama API key, and webhook
    secret (if applicable) moved to hardened host tenant env file
  - New gateway token generated for the hardened host tenant (if provisioning
    new) or existing `proof-owner` token retained (if reusing)
  - Owner's Shopify webhook subscriptions updated to hardened host public URL
    (if webhooks active)
- Observability impact:
  - Owner tenant logs move from learning host `journalctl --user` to hardened
    host `docker logs <container>`
  - Smoke checks use the hardened host tenant's published loopback port

## Rollback Plan

1. Stop the hardened host owner tenant container
2. Restart the learning host gateway:
   `systemctl --user start openclaw-gateway`
3. If webhooks were updated: revert Shopify webhook subscription URLs to the
   learning host public URL
4. Run smoke checks on the learning host owner tenant
5. Verify Telegram delivery from the learning host
6. The learning host VM, config, env, state, and app copy are all preserved —
   no data is deleted during migration
7. The hardened host owner tenant container can be removed cleanly without
   affecting other hardened-host tenants

## Notes / Discussion

- `[Claude] 2026-03-10T07:30:00Z` Initial draft. This packet is the migration
  slice flagged as the first suggested next focus in BACKLOG.md since WP-019
  close-out: "owner-tenant migration planning from the current learning host
  shape to the hardened boundary." The scope is deliberately narrow: move the
  owner tenant from the learning host to the hardened host using existing
  tooling, verify the full operational surface (Telegram, webhooks, smoke),
  and keep the learning host on standby for rollback. No new infrastructure,
  no new provisioning features, no decommissioning.

  Key risks surfaced explicitly:

  (1) **Telegram bot conflict**: if the owner tenant starts on the hardened
  host while the learning host gateway is still polling the same Telegram bot,
  Issue 7 (409 conflict) will occur. The cutover sequence must stop the
  learning host gateway before the hardened host tenant starts Telegram
  polling. Additionally, if `cleveruseful-beta` already uses the same bot
  token, there may be an existing conflict that this migration should resolve
  or at least not worsen.

  (2) **Webhook ingress routing**: the hardened host Caddy currently routes
  only onboarding paths (`/onboard`, `/onboard/auth`, `/onboard/callback`).
  Adding `/webhooks/shopify` requires the Caddy container to reach the owner
  tenant container, which may need Docker networking changes (shared proxy
  network, connecting Caddy to the owner tenant's network, or host-network
  routing). This is the most likely implementation friction point.

  (3) **State loss**: the owner tenant starts fresh on the hardened host.
  Snapshots, memory, and audit logs accumulated on the learning host are not
  migrated. This is acceptable because snapshots regenerate on the first sync,
  cron re-registers on gateway startup, and the owner is aware that historical
  data stays on the learning host VM (which is kept on standby, not deleted).

  (4) **sslip.io instability**: the hardened host webhook URL would use
  sslip.io (`https://143.110.219.117.sslip.io/webhooks/shopify`), which is
  tied to the VM IP. If the IP changes, webhook subscriptions break. This is
  the same limitation the learning host had (documented in R005 observation),
  but it now affects the owner's production webhook path on the hardened host.
  Not a new risk, but worth noting.

  (5) **`proof-owner` identity**: the implementor needs to determine whether
  `proof-owner` (port 19789) is the same Shopify store as the owner's
  learning-host tenant. If so, updating `proof-owner` in place may be simpler
  than provisioning a new tenant. If not, a new tenant should be provisioned.
  This decision should be recorded in DECISIONS.md.

  (6) **Hardened host capacity**: the hardened host is `s-2vcpu-4gb`, already
  running two tenant containers plus the onboarding service. Adding the owner
  tenant (which runs daily briefs, syncs, and Telegram polling) increases the
  sustained workload. If the host becomes resource-constrained, this would
  surface during post-migration smoke checks and soak — but it should be
  monitored.
- `[Claude] 2026-03-10T14:00:00Z` Folded all four Codex feasibility
  clarifications into the packet body. (1) Webhook ingress is now explicitly
  repo-managed: the Caddyfile change must be committed to the repo source of
  truth, not applied only on the live host. Updated Section 4, Affected Areas,
  and acceptance criterion 6. (2) Acceptance criteria 6 and 7 are now cleanly
  separated: criterion 7 requires all non-owner hardened-host tenants to
  remain healthy, without collapsing the two proof branches into one ambiguous
  line. Section 6 (post-migration verification) also updated to match.
  (3) Cron/brief continuity is now an explicit acceptance criterion (criterion
  9): positive proof that the expected cron/brief schedule is registered and
  visible on the hardened host gateway after first startup. Also added to the
  smoke checks section. (4) Webhook cutover proof is now more explicit:
  criterion 5 requires pre-flight inventory of current webhook subscription
  IDs/URLs, criterion 6 requires post-cutover proof that the active delivery
  path points at the hardened host. The "if webhooks active" hedging is
  removed throughout — `docs/operations/remote-host.md` confirms the owner
  has real webhook delivery, so this step is required. Section 1 (pre-flight)
  and Section 5 (cutover) also updated. Additionally, incorporated the
  owner's guidance on Telegram: the migration preserves the current bot
  identity with no second token needed; the cutover sequences for
  single-poller. Total acceptance criteria moved from 13 to 14.
- `[Codex] 2026-03-10T13:48:16Z` Feasibility review: direction is right and the packet is close, but I want four clarifications folded in before approval. (1) Reproducibility of hardened-host ingress needs tightening. The Affected Areas section currently says the hardened-host Caddyfile may be modified "on the host, not necessarily in repo." That would create host drift and make the next repo sync liable to overwrite the webhook route. If owner webhook ingress is part of the packet, the repo-managed ingress source of truth (currently `ops/onboarding/Caddyfile`, or a replacement checked into the repo) should be updated as part of the packet, not only the live host. (2) The branch between "reuse `proof-owner`" and "provision new `owner` tenant" needs to be reflected in the acceptance criteria more cleanly. Criterion 7 currently says "`proof-owner` passes smoke checks (unaffected, or IS the migrated tenant)," which collapses two different proofs into one ambiguous line. The packet should instead require that all non-owner hardened-host tenants remain healthy after migration, and separately require that the chosen owner target tenant passes the owner smoke and cutover checks. (3) Cron/brief continuity should be elevated from an implementation note into an explicit acceptance criterion. The owner is the real daily-use tenant, so the packet should require positive proof that the expected cron/brief schedule exists on the hardened host after first startup (whether it auto-re-registers or needs manual reinstall) rather than only assuming it will. (4) The webhook cutover proof should be slightly more explicit about the preflight inventory and post-cutover verification. `docs/operations/remote-host.md` already shows the owner currently has real webhook delivery on the learning host, so this step is not really optional in practice. The packet should require inventory of the current owner webhook subscription IDs/URLs before cutover and then require proof that the active owner delivery path points at the hardened host after cutover, even if stale old subscriptions are intentionally left in place for now. With those clarifications, it should be approval-ready.`
- `[Codex] 2026-03-10T13:54:42Z` Re-review complete. The four requested clarifications landed cleanly: hardened-host ingress is now repo-managed, the `proof-owner` vs `owner` branch is no longer collapsed in the acceptance criteria, cron/brief continuity is an explicit proof requirement, and webhook preflight/cutover verification is now mandatory rather than hedged. I do not see a remaining feasibility blocker in the packet text. Approval-ready.`
- `[Owner] 2026-03-10T13:56:58Z` Approved. Proceed with WP-021.`
- `[Codex] 2026-03-10T13:56:58Z` Implementation started. First step is migration preflight on both hosts: inventory the learning-host owner tenant state and active webhook/Telegram shape, inspect the hardened-host `proof-owner` tenant identity and current ingress/networking layout, then choose between reusing `proof-owner` or provisioning a new `owner` tenant before touching the live cutover path.`
- `[Codex] 2026-03-10T14:00:32Z` Preflight findings: (1) `proof-owner` is the same Shopify store as the learning-host owner (`cleveruseful.myshopify.com`) and uses the same Shopify admin token hash, so reuse-in-place is the likely migration target. (2) The current live owner webhook inventory contains two sets of subscriptions: one stale Tailscale callback set and one active learning-host `https://178.128.225.131.sslip.io/webhooks/shopify` set. (3) The learning-host cron registry is currently empty despite `brief.atLocalTime` / `refresh.everyHours` being present in config, so cron continuity will require an explicit install/proof step on the hardened host rather than migration of existing jobs. (4) Most importantly, the learning-host owner and hardened-host `cleveruseful-beta` currently share the same Telegram bot token hash, and both hosts are logging live `409 getUpdates conflict` errors. To satisfy the packet requirement that no Telegram conflicts persist after cutover while preserving the owner's current bot identity, `cleveruseful-beta` needs to move to a different bot token before or during owner cutover. This is now the only hard blocker that requires fresh operator input.`
- `[Codex] 2026-03-10T14:48:49Z` Migration prep progress: rotated `cleveruseful-beta` onto the new bot token the owner provided and confirmed the hardened-host tenant now starts `@CleverBetabot` cleanly without its prior conflicts. Repo changes prepared for the rest of the migration: (1) `ops/render-tenant-config.py` now preserves optional `refresh`, `brief`, and `alerts` settings so the owner config will not silently lose production behavior during hardened-host re-rendering; (2) `ops/onboarding/Caddyfile` now includes a repo-managed `/webhooks/shopify` route targeting `proof-owner`, which matches the current likely migration target. Remaining blocker: the original owner bot still logs live `409 getUpdates conflict` errors on the learning host even after `cleveruseful-beta` was moved, which means another runtime outside the two managed hosts is still polling that bot. Subsequent owner clarification shows `justqriusmachine` uses a different bot token, so it is not the remaining owner-bot poller. Owner input is still required: either identify/stop the still-active runtime using the owner bot, or provide another replacement bot token for the owner if changing bot identity is acceptable.`
- `[Codex] 2026-03-10T14:55:48Z` Diagnostic correction: verified after the `cleveruseful-beta` rotation that its container now starts `@CleverBetabot` cleanly and no longer logs Telegram conflicts. The learning host still logs fresh `409 getUpdates conflict` errors for the owner's original bot, so there is still an unknown active poller on that token somewhere outside the managed hosts.`
- `[Codex] 2026-03-10T15:14:53Z` Migration execution update: reused `proof-owner` in place as the hardened-host owner tenant, switched both managed owner environments to the replacement owner bot identity, and kept `cleveruseful-beta` on its separate beta bot so the managed hosts now run one poller per bot with no observed `409` conflicts. The hardened host now serves repo-managed public `/webhooks/shopify` through `ops/onboarding/Caddyfile`, `shopify.setupWebhooks` registered a fresh hardened-host callback set, `shopify.installCron` installed refresh/daily-brief/alerts, `proof-owner` and `cleveruseful-beta` both passed smoke after cutover, public `/onboard` still returns `200`, public `/onboard/pending` stays blocked (`404`), and host-loopback `/onboard/pending` still returns `200`. Webhook processing proof was completed with a valid HMAC-signed synthetic Shopify callback because the live app token is read-only (`read_products`, `read_orders`, `read_inventory`, `read_customers`) and cannot mutate store objects to force a real webhook event; `shopify.status` on the hardened owner now records one processed webhook signal. Rollback was validated by stopping `proof-owner`, starting the learning-host gateway long enough to get a clean `shopify.status` response and `@Clawownerbot` startup line, then stopping the learning host again and returning `proof-owner` to service. Remaining open proof item: true Telegram inbound on the new owner bot still requires an operator-originated message; that cannot be self-generated from the bot side.`
- `[Codex] 2026-03-10T15:26:06Z` Telegram inbound fault isolation and fix: the owner's inbound Telegram message did reach `proof-owner`, but the hardened tenant failed before reply because the regenerated config had lost the learning-host `agents.defaults.model.primary = "ollama/gpt-oss:20b"` setting and silently fell back to `anthropic/claude-opus-4-6`, which has no configured API key on the host. Fixed in two layers: (1) `ops/render-tenant-config.py` now emits an explicit Ollama-backed default agent model whenever the tenant has an Ollama provider configured; (2) `ops/tenant-update.sh` now rerenders tenant config from the existing tenant/env shape before recreating the container, via new helper `ops/rerender-existing-tenant-config.py`, so future updates do not preserve stale model selection. Live owner remediation is complete: `proof-owner` was re-rendered and recreated, smoke passes again, and container startup now logs `agent model: ollama/gpt-oss:20b`. Pending final proof: one more operator-originated Telegram message to confirm inbound reply succeeds after the fix.`
- `[Codex] 2026-03-10T17:47:04Z` Final Telegram proof landed after the model-default fix: hardened-host `proof-owner` received the owner's message, ran the embedded agent on `ollama/gpt-oss:20b`, and sent the Telegram reply successfully (`sendMessage ok ... message=7`). This closes the earlier stale note about inbound still pending. Follow-up from OpenCode review was applied in code/docs: `ops/rerender-existing-tenant-config.py` now preserves unknown existing config keys via deep merge while still applying regenerated hardened-host values, and `ops/tenant-update.sh` now passes the resolved host-port fallback into that rerender helper so legacy tenants without `TENANT_HOST_PORT` in `.env` remain update-compatible. Remaining review-level open question is not a code bug but an acceptance-policy decision: the packet still uses a valid HMAC-signed synthetic callback for hardened-host webhook path proof because the Shopify app token is read-only and cannot force a real post-cutover mutation event on demand.`
- `[Codex] 2026-03-10T18:20:00Z` Applied the remaining repo-side reproducibility fix from OpenCode review. The hardened ingress route was already repo-managed in `ops/onboarding/Caddyfile`, but the extra Caddy-to-tenant Docker network attachment was not yet captured as canonical repo procedure. Added `ops/onboarding/attach-tenant-network.sh` as the host-side, idempotent source-of-truth step to connect `onboarding-caddy` to `<tenant>-net`, and documented that command in `docs/operations/remote-host.md`, `docs/operations/tenant-template.md`, and `REL-003` deploy notes. This closes the review finding about remembered manual `docker network connect` drift. With the earlier rerender/update fixes and the final Telegram inbound proof already landed, the only unresolved item left on `WP-021` is acceptance policy around AC6: whether the signed synthetic webhook callback is sufficient for close-out given the live app token cannot force a real Shopify mutation event on demand.`
- `[Owner] 2026-03-10T18:30:00Z` Approved close-out. Accepted the signed synthetic webhook callback plus real subscription cutover proof as sufficient for AC6 because the live Shopify app token is read-only and cannot force a mutation event on demand.`
- `[Codex] 2026-03-10T18:30:00Z` Packet closed. OpenCode review follow-ups are either fixed in repo (`attach-tenant-network.sh`, rerender/update safety, rollback docs, final Telegram proof) or explicitly accepted by owner (`AC6` synthetic webhook proof sufficiency under read-only token constraints). Ready to archive and clear `CURRENT.md`.`
