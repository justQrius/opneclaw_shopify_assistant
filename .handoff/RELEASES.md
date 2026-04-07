# Release Log

Use this file to record meaningful deployable changes.

## Entry Format

### REL-XXX - Title (UTC timestamp)

- Version or identifier:
- Scope:
- Risk:
- Deploy notes:
- Rollback notes:
- Follow-up:

## Entries

### REL-016 - WP-045 first capability install wave (2026-04-07T03:20:00Z)

- Version or identifier: `WP-045`
- Scope:
  - installed the first capability-coverage wave on the active OpenClaw owner
    runtime instead of adding another narrow prompt packet
  - added first-class durable follow-up tools to the plugin:
    - `operator.followupList`
    - `operator.followupUpsert`
    - `operator.followupResolve`
  - added first-class supplier coordination tools to the plugin:
    - `operator.supplierUpsert`
    - `operator.supplierContext`
  - seeded tenant workspaces with durable substrate files:
    - `OPEN_LOOPS.md`
    - `SUPPLIERS.md`
  - installed a deliberate founder-research lane on top of the already
    available runtime-native web substrate through
    `runtime/openclaw/skills/oc-founder-research/SKILL.md` and updated tenant
    workspace guidance
  - kept the install wave inside read/investigate/prepare plus local workspace
    memory writes; no broad external authority was added
- Risk:
  - moderate, because the active owner runtime now has additional durable
    follow-up and supplier-coordination write surfaces inside the tenant
    workspace
  - bounded by the fact that the new writes are limited to repo-managed local
    workspace files and do not broaden external side effects
- Deploy notes:
  - `proof-owner` was redeployed with
    `ops/provision.ps1 -Action update -Tenant proof-owner`
  - live direct invocation on the hardened host succeeded for:
    - `operator.followupUpsert`
    - `operator.followupList`
    - `operator.supplierUpsert`
    - `operator.supplierContext`
  - `P2` research remains runtime-native by design:
    no second custom web stack was added because `web_search`, `web_fetch`, and
    `browser` are already installed on the active owner runtime
- Rollback notes:
  - revert the new plugin tools and workspace-file seeding, then redeploy
    `proof-owner`
  - remove the added OpenClaw skills if the first capability wave needs to be
    backed out completely
- Follow-up:
  - run `M3` owner-surface verification on the three installed families
  - then use that evidence to decide whether `P4` business review/reporting or
    another broader substrate family should lead next

### REL-015 - WP-044 first merchant-memory lane (2026-04-06T12:35:00Z)

- Version or identifier: `WP-044`
- Scope:
  - added the first thin merchant-memory layer to the active OpenClaw plugin
    surface through:
    - `operator.preferenceContext`
    - `operator.preferenceConfirm`
  - seeded tenant workspaces with repo-managed `USER.md` and `MEMORY.md` so the
    owner surface has a human-readable place for confirmed preferences and
    durable working context
  - composed the bookkeeping review-prep lane with remembered preferences and
    repeated-pattern suggestions, instead of leaving personal relevance as a
    pure prompt-layer concern
  - kept the slice inside observation, suggestion, and merchant confirmation;
    no autonomous durable execution or broad action authority was added
- Risk:
  - moderate, because the owner-facing OpenClaw surface can now persist
    merchant-specific operator preferences inside the tenant workspace
  - bounded by the narrow write surface: only repo-managed workspace memory
    files are touched, and inferred patterns still require merchant
    confirmation before becoming durable
- Deploy notes:
  - no live owner deployment yet in this release note; `M3` still needs
    OpenClaw owner-surface dogfood on the approved repeated cross-session
    prompts
  - targeted plugin verification currently passes:
    - `68 passed` across `index.test.ts`, `admin-tools.test.ts`,
      `finance-tools.test.ts`, `review-tools.test.ts`, and
      `memory-tools.test.ts`
- Rollback notes:
  - remove the merchant-memory tool registrations and the review-prep
    composition hook, then reseed or restore workspace `USER.md` / `MEMORY.md`
    as needed to return to the prior `WP-043` surface
  - because the slice only writes repo-managed workspace files, rollback does
    not require external credential or API changes
- Follow-up:
  - deploy to `proof-owner` and run the repeated bookkeeping/follow-up prompts
    to see whether the operator now feels more like this merchant's operator
    instead of a generic prep assistant

### REL-014 - WP-043 review-packet prep lane (2026-04-06T04:18:00Z)

- Version or identifier: `WP-043`
- Scope:
  - added first-class review-prep tools to the active plugin surface:
    `operator.reviewArtifactSearch`, `operator.reviewDocumentRead`,
    `operator.reviewSheetRead`, and `operator.reviewPacketPrep`
  - extended the proven OpenClaw Google Workspace lane with thin read-only
    Drive / Docs / Sheets wrappers instead of adopting a broader MCP or gateway
    substrate
  - shaped the first review-packet slice around bookkeeper-review prep by
    composing Google Workspace artifact search with the existing finance-prep
    lane
  - kept the slice inside the read/investigate/prepare boundary and preserved
    explicit unknowns for PDFs, non-Google files, payouts, fees, disputes, and
    external ledger state
- Risk:
  - moderate, because the owner-facing OpenClaw surface widened again and now
    depends on Google Drive / Docs / Sheets API access in addition to the
    existing Gmail / Calendar auth path
  - bounded by the continued lack of mutation authority and by the fact that
    the new lane is still preparation-only rather than a file-management UI
- Deploy notes:
  - `proof-owner` was redeployed with the widened Google Workspace scopes and
    refreshed tenant-local GWS token cache
  - direct live proof succeeded for:
    - `operator.reviewArtifactSearch`
    - `operator.reviewDocumentRead`
    - `operator.reviewPacketPrep`
  - the current owner Google Drive content is real but generic, so the live
    review packet is grounded yet not merchant-specific until more relevant
    docs/sheets exist in the connected workspace
- Rollback notes:
  - remove the review-prep tool registrations and wrappers, then redeploy the
    tenant to return to the prior Gmail/Calendar + finance-prep surface
  - no new mutation scopes or external gateways were introduced, so rollback is
    tool-surface-only
- Follow-up:
  - `M3` live dogfood confirmed the lane is discoverable from broad owner
    prompts and materially improves review-packet preparation
  - the remaining gap is relevance and answer quality across generic workspace
    content, which points toward merchant-specific memory/routines rather than
    another docs/sheets substrate packet

### REL-013 - WP-042 first finance-prep lane (2026-04-06T02:38:29Z)

- Version or identifier: `WP-042`
- Scope:
  - added first-class finance-prep tools to the active plugin surface:
    `operator.financePrep` and `operator.financeFollowups`
  - shaped the first bookkeeping/payout-review lane around official Shopify
    order-financial data instead of introducing a new external accounting
    integration first
  - kept the slice inside the read/investigate/prepare boundary and made the
    current unknowns explicit: payouts, processor fees, disputes, and external
    accounting-ledger state remain out of the current surface
  - updated seeded tenant workspace guidance so future tenants prefer the
    finance-prep lane when it is available
- Risk:
  - low to moderate, because the owner-facing OpenClaw tool surface widened
    again, but only with read-only finance-prep capability
  - bounded by the continued lack of any write authority and by the explicit
    unknown/limitation framing in the report output
- Deploy notes:
  - `proof-owner` was redeployed with `ops/provision.ps1 -Action update -Tenant proof-owner`
  - direct gateway tool proof succeeded for:
    - `operator.financePrep`
    - `operator.financeFollowups`
  - first live output on the owner tenant showed an honest but thin finance
    packet because no payment-status exceptions or refund activity surfaced in
    the sampled orders and the tenant lacked recent KPI snapshot data
- Rollback notes:
  - remove the finance tool registrations from the plugin and redeploy the
    tenant to return to the prior Gmail/Calendar-only admin surface
  - no credentials or new external finance systems were introduced, so rollback
    is tool-surface-only
- Follow-up:
  - run `WP-042 M3` dogfood on broad finance prompts to verify that the owner
    surface actually chooses the new finance lane
  - if the slice still feels too thin after prompt-level proof, decide whether
    the next escalation is Shopify Payments payout/dispute visibility or a
    later external finance integration

### REL-012 - WP-041 OpenClaw Google Workspace admin lane (2026-04-05T23:03:22Z)

- Version or identifier: `WP-041`
- Scope:
  - added first-class OpenClaw admin/operator tools to the active plugin surface:
    `operator.inboxTriage`, `operator.emailRead`, `operator.calendarAgenda`,
    and `operator.meetingPrep`
  - kept the Google Workspace substrate narrow by routing those tools through
    the existing repo-managed `oc-gws-*` read/prepare wrappers instead of
    exposing raw `gws` or broad mail/calendar mutation authority
  - fixed the hosted tenant rerender path so Google Workspace-enabled tenants
    keep the intended `exec` allowlist and fresh config shape across updates
  - proved the live OpenClaw owner surface now chooses the Gmail/Calendar lane
    on inbox and calendar prompts
- Risk:
  - moderate, because the owner-facing OpenClaw tool surface widened and now
    depends on external Google Workspace auth plus the wrapper command path
  - bounded by the continued read/prepare-only authority, plugin-level tool
    registration, and the fact that the bookkeeping/finance lane remains
    unimplemented rather than partially privileged
- Deploy notes:
  - `proof-owner` was redeployed with `ops/provision.ps1 -Action update -Tenant proof-owner`
  - the tenant must have Google Workspace credentials staged and Gmail +
    Calendar APIs enabled for the new tools to work
  - live proof showed material improvement on:
    - `What unread Gmail should I handle this morning?`
    - `What is on my calendar today?`
    - `Draft the customer replies I should send this morning.`
    - `Prepare my supplier call for today.`
- Rollback notes:
  - remove the `operator.*` tool registrations from the plugin and redeploy the
    tenant to return to the prior Shopify-centric admin surface
  - Google Workspace credentials and wrapper assets can remain staged because
    the rollback is tool-surface-only
- Follow-up:
  - decide whether the next admin/business capability family should be
    finance/bookkeeping or another broader workspace lane
  - keep OpenClaw/Hermes portability in view, but do not let parity-only work
    hijack the business/admin expansion packet

### REL-001 - WP-019 onboarding MVP (2026-03-10T04:10:00Z)

- Version or identifier: `WP-019`
- Scope:
  - minimal Shopify OAuth onboarding service on the hardened host
  - host-side pending/provisioned token storage for merchant onboarding
  - additive `-RemoteShopifyTokenPath` support in `ops/provision.ps1`
  - operator docs for onboarding -> provision -> first-message flow
- Risk:
  - moderate, because it adds a new public HTTPS OAuth surface on the hardened host
  - low impact on existing tenants, which remain isolated from the onboarding service
- Deploy notes:
  - onboarding requires a Shopify Partners app with the hardened-host onboarding URL and callback URL released in app config
  - onboarding service runs in its own Docker container on the hardened host
  - `/onboard/pending` must remain host-loopback only; public access stays blocked through Caddy routing
- Rollback notes:
  - stop/remove the onboarding and onboarding-caddy containers
  - existing tenants remain unaffected
  - pending entries can be removed or left in place on the hardened host
- Follow-up:
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback` workaround before broader customer-facing use
  - plan the next reduction in operator mediation without breaking the server-side token boundary

### REL-002 - WP-020 control UI origin hardening (2026-03-10T13:24:29Z)

- Version or identifier: `WP-020`
- Scope:
  - removed hardened-host `gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true`
  - replaced Control UI trust with explicit per-tenant `allowedOrigins`
  - updated tenant provisioning so new hardened tenants render safe loopback-origin config automatically
  - documented the hardened-host origin model and migration note for pre-WP-017 tenants
- Risk:
  - low to moderate, because existing hardened-host tenants require config regeneration and restart
  - low impact on the learning host and onboarding service, which are unchanged by the control-ui config shift
- Deploy notes:
  - pre-WP-017 hardened tenants may need `TENANT_HOST_PORT` backfilled before config regeneration
  - operators should SSH-tunnel using the tenant's published loopback port for Control UI access
  - active hardened-host tenant configs should contain only explicit `allowedOrigins`, with no host-header fallback
- Rollback notes:
  - revert `ops/render-tenant-config.py` to the fallback model
  - regenerate tenant configs and restart affected hardened-host tenant containers
  - tenant state and onboarding state remain intact because the change is config-only
- Follow-up:
  - plan owner-tenant migration from the learning host shape to the hardened boundary
  - continue reducing operator mediation in onboarding without weakening the server-side secret boundary

### REL-003 - WP-021 owner migration to hardened host (2026-03-10T15:14:53Z)

- Version or identifier: `WP-021`
- Scope:
  - moved the active owner deployment onto the hardened host by reusing `proof-owner`
  - added repo-managed hardened-host `/webhooks/shopify` ingress via `ops/onboarding/Caddyfile`
  - preserved owner refresh, daily brief, and alerts settings in rendered tenant config
  - registered hardened-host owner webhook subscriptions and installed owner cron jobs
  - moved the learning host into stopped-gateway standby and validated rollback
- Risk:
  - moderate, because it changes the active owner runtime, bot identity, and webhook ingress path
  - low impact on the non-owner hardened tenant, which remained isolated and healthy through the cutover
- Deploy notes:
  - the active owner runtime is now hardened-host tenant `proof-owner` on `127.0.0.1:19789`
  - `cleveruseful-beta` must remain on its separate beta bot token to avoid Telegram polling conflicts
  - public `/webhooks/shopify` now routes through the hardened-host onboarding Caddy container to `proof-owner`
  - after recreating `onboarding-caddy` or changing the owner webhook target, rerun `bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner` so `proof-owner:18789` resolves from the proxy container again
  - owner cron continuity now depends on the hardened-host installed jobs, not the learning-host empty cron registry
- Rollback notes:
  - stop `proof-owner`, start the learning-host gateway, and use the preserved learning-host config/env as the fallback owner runtime
  - existing learning-host webhook subscriptions still point at the old sslip.io URL, so brief rollback does not require immediate subscription rewrite
  - restart `proof-owner` and stop the learning host again to return to the hardened boundary
- Follow-up:
  - decide when to remove stale webhook subscriptions that still point to the learning host and historical Tailscale callback URLs

### REL-004 - WP-022 post-migration stabilization (2026-03-10T18:40:39Z)

- Version or identifier: `WP-022`
- Scope:
  - removed 8 stale app-owned Shopify webhook subscriptions that still pointed
    at the historical Tailscale and learning-host endpoints
  - documented the hardened-host steady-state operator checklist in
    `docs/operations/remote-host.md`
  - documented learning-host standby soak / exit criteria and current standby
    cost
  - updated rollback guidance to reflect that the stale learning-host webhook
    subscription set no longer exists
- Risk:
  - low to moderate, because Shopify webhook subscription deletions are
    irreversible
  - no host runtime/config risk, because no tenant containers, configs, or
    host services were changed
- Deploy notes:
  - post-cleanup steady state is exactly 4 active owner webhook subscriptions,
    all pointing at `https://143.110.219.117.sslip.io/webhooks/shopify`
  - the current owner app token was sufficient to list and delete its own stale
    subscriptions despite only carrying the existing commerce read scopes
  - learning-host standby remains in place; this packet defines exit criteria
    but does not decommission the host
- Rollback notes:
  - documentation changes are reversible in git
  - deleted stale Shopify subscriptions are not automatically restorable; if
    needed, recreate them explicitly via the Admin API or `shopify.setupWebhooks`
- Follow-up:
  - if the hardened host satisfies the full soak criteria through
    `2026-03-24`, draft a separate decommission-planning packet for the
    learning host

### REL-005 - WP-023 approved provisioning from pending requests (2026-03-10T20:17:43Z)

- Version or identifier: `WP-023`
- Scope:
  - enriched onboarding `metadata.json` with `suggestedTenant`,
    `shopifyTokenPath`, and durable `status`
  - added host-side `ops/approve-onboarding.sh` to compose
    create -> smoke -> ready-state -> archive from a pending onboarding request
  - added `approve` support and action-specific `-Store` / `-Tenant`
    validation to `ops/provision.ps1`
  - updated operator docs so approve is the primary post-OAuth path and the
    manual create flow remains documented fallback
- Risk:
  - moderate, because it changes the live onboarding-to-provisioning operator
    path on the hardened host
  - low impact on existing tenants, which remained healthy through the live
    disposable proof runs
- Deploy notes:
  - the onboarding container must be rebuilt/restarted to pick up the metadata
    enrichment in `ops/onboarding/server.mjs`
  - `provision.ps1 -Action approve -Store <pending-dir>` is now the primary
    workstation entrypoint for pending onboarding requests
  - pre-`WP-023` pending entries are auto-upgraded logically by the host-side
    approve script when missing `suggestedTenant`, `shopifyTokenPath`, or
    `status`
  - ready-state Telegram failure is recorded as `lastWarning` in metadata and
    does not reclassify a healthy tenant as failed
- Rollback notes:
  - remove `ops/approve-onboarding.sh`, revert the additive `approve` action
    in `ops/provision.ps1`, and rebuild the onboarding container with the old
    `server.mjs`
  - tenants already created through the approve flow remain ordinary
    `tenant-create.sh` tenants and do not depend on the approve script
- Follow-up:
  - observe real merchant/operator usage of the approve path and refine failure
    visibility only if actual onboarding friction appears

### REL-006 - WP-032 composite runtime proof host (2026-03-31T19:34:39Z)

- Version or identifier: `WP-032`
- Scope:
  - provisioned a dedicated Hermes proof host at `142.93.157.121`
  - added the runtime-neutral local service chain on that host:
    `shopify-domain`, `policy-broker`, `workflow-service`, and
    `temporal-dev`
  - proved the first owner durable flow
    `owner refresh-and-brief` end to end through Telegram
  - preserved the hardened OpenClaw host at `143.110.219.117` as a restartable
    rollback baseline and exercised that rollback path once
- Risk:
  - moderate, because the active owner runtime now depends on a five-service
    proof-host stack and new host-level operator automation
  - bounded by the proven rollback host, localhost-only service binds, and the
    fact that Shopify public-distribution work remains paused outside this packet
- Deploy notes:
  - Hermes remains the owner-facing runtime on the dedicated proof host
  - durable or side-effectful owner work now flows through
    `policy-broker -> workflow-service -> Temporal`, not directly through the
    Hermes runtime
  - proof-host operator commands are documented in
    `docs/operations/hermes-proof-host.md`
  - rollback-host stop/start commands remain documented in
    `docs/operations/remote-host.md`
- Rollback notes:
  - stop proof-host services with
    `ops/hosts/hermes-proof/stop-services.ps1`
  - start the hardened OpenClaw rollback host with
    `ops/hosts/openclaw-rollback/start-services.ps1`
  - verify owner delivery on `proof-owner`, then stop the rollback host and
    restart Hermes with `ops/hosts/hermes-proof/start-services.ps1`
- Follow-up:
  - move Hermes tool invocation into a native brokered Hermes plugin flow
  - convert the owner daily refresh/brief into a Temporal schedule
  - harden audit retention, host fingerprint pinning, and Temporal persistence

### REL-007 - WP-033 Hermes brokered Shopify integration (2026-04-01T00:36:47Z)

- Version or identifier: `WP-033`
- Scope:
  - added a repo-owned Hermes plugin that exposes `shopify_status` and
    `shopify_sync` as native brokered tools for Ownerbot
  - added proof-host installers for the Hermes Shopify plugin and the
    Temporal daily refresh-and-brief schedule
  - narrowed the owner Telegram tool surface to `clarify`, `shopify`, and
    `tts`
  - updated the owner Hermes persona so unsupported Shopify asks fail plainly
    instead of falling back to terminal/file inspection
- Risk:
  - low to moderate, because the owner-facing Telegram behavior changed
    materially and now depends on Hermes tool registration plus the broker
  - bounded by the existing broker/workflow services, the proven rollback to
    the OpenClaw baseline, and the fact that no new business logic moved into
    Python
- Deploy notes:
  - proof-host plugin deployment is handled by
    `ops/hosts/hermes-proof/install-hermes-shopify-plugin.ps1`
  - the daily Temporal schedule is managed by
    `ops/hosts/hermes-proof/install-refresh-schedule.ps1`
  - owner-facing Shopify reads and manual sync now route through Hermes
    conversation flow rather than requiring SSH-side Python clients
- Rollback notes:
  - remove or disable the `shopify_broker` plugin on the Hermes host and
    restart `hermes-gateway`
  - delete the Temporal schedule to stop the daily brief without affecting the
    underlying workflow service
  - if needed, use the existing D015 host-level rollback to restart the frozen
    OpenClaw baseline
- Follow-up:
  - extend the brokered Hermes capability surface with high-value read tools
    such as products/orders/customers
  - add audit retention/rotation for the growing proof-host JSONL logs

### REL-008 - WP-034 brokered Shopify products and orders reads (2026-04-01T14:17:23Z)

- Version or identifier: `WP-034`
- Scope:
  - added typed brokered read contracts for `shopify.products` and
    `shopify.orders`
  - added live Shopify-backed domain endpoints
    `/v1/shopify/products` and `/v1/shopify/orders`
  - extended the policy broker and Hermes `shopify_broker` plugin so Ownerbot
    can answer product and recent-order questions in normal Telegram chat
  - updated the owner Hermes persona and proof-host policy config to expose the
    new read capabilities safely
- Risk:
  - low to moderate, because the owner-facing Telegram surface now invokes two
    additional live Shopify reads and depends on broader broker/domain routing
  - bounded by the existing localhost-only service chain, broker mediation, and
    the fact that the new capabilities remain read-only
- Deploy notes:
  - domain service and policy broker must be restarted to pick up the new
    endpoints and operation handlers
  - the Hermes `shopify_broker` plugin and owner runtime config must be
    re-rendered on the proof host to expose `shopify_products` and
    `shopify_orders`
  - live proof was completed through Ownerbot Telegram conversation on the
    Hermes proof host at `142.93.157.121`
- Rollback notes:
  - remove the new broker operations and Hermes tool registrations, then
    restart the affected proof-host services
  - full host-level rollback remains the existing D015 path:
    stop Hermes proof-host services and restart the hardened OpenClaw host
- Follow-up:
  - add the next high-value brokered read capability, likely customers or
    richer order/product detail flows
  - consider small follow-up hygiene for shared graceful runtime error handling
    across all Hermes broker tools

### REL-009 - WP-035 owner agentic surface upgrade (2026-04-02T02:02:48Z)

- Version or identifier: `WP-035`
- Scope:
  - added deterministic operator issue derivation and upgraded the daily brief
    to include `Attention Now` plus operator-style framing
  - added brokered `shopify_attention`, richer `shopify_orders`, live
    `shopify_inventory`, and broad `shopify_search` capability-family support
  - widened the Hermes owner surface so common prompts can trigger multi-tool
    investigation instead of a single point-tool reply
  - tightened Ownerbot SOUL guidance so broad catalog opinions require fresh
    brokered reads and cannot rely on stale session memory for buying-pattern
    commentary
  - recorded the next operator-product program shape in `D017`
- Risk:
  - moderate, because the owner-facing Telegram behavior changed materially and
    now depends more heavily on SOUL/tool-routing quality in addition to the
    existing broker/domain chain
  - bounded by the unchanged read-only trust boundary, broker mediation,
    localhost-only service binds, and the fact that no new write-path authority
    was introduced
- Deploy notes:
  - proof-host domain service, policy broker, and Hermes runtime must be
    refreshed together to pick up the widened read surface
  - live Telegram proof on the Hermes host showed correct routing for
    `what needs attention`, `how is the store doing`, specific order lookup,
    inventory lookup, and cross-store search prompts
  - the late SOUL guardrail for catalog opinions was also proven live by
    requiring fresh `shopify_products` and `shopify_orders` reads in the same
    turn before commentary about buying patterns
- Rollback notes:
  - revert the widened read-surface registrations and SOUL refinements, then
    restart the affected Hermes/domain/broker services on the proof host
  - the host-level rollback from `D015` remains available: stop Hermes proof-host
    services and restart the hardened OpenClaw rollback host
- Follow-up:
  - move from capability-family foundation to continuity, voice, and proactive
    brief/chat handoff in `WP-036`
  - keep SOUL quality and tool-routing behavior under focused regression review
    as the surface broadens

### REL-010 - WP-036 operator voice and continuity (2026-04-02T13:04:30Z)

- Version or identifier: `WP-036`
- Scope:
  - upgraded Ownerbot's affirmative operator voice and capability-gap redirects
  - made the daily brief read like a proactive operator check-in and persist
    a `brief-latest.json` continuity summary
  - added the brokered `shopify.briefContext` seam so follow-ups on recent
    briefed issues can recover continuity context before refreshing current facts
  - tightened Hermes routing so brief follow-ups widen to the relevant current
    read surface instead of collapsing into stale memory or arbitrary single-order guesses
- Risk:
  - low to moderate, because the owner-facing Hermes surface and brief/chat
    behavior changed materially
  - bounded by the unchanged broker/domain/workflow trust boundary, read-only
    authority, and the fact that no new backend services or Shopify scopes were introduced
- Deploy notes:
  - proof-host service refresh must include the domain service, policy broker,
    Hermes runtime render, and Hermes gateway restart
  - stale `tsx` cache on the proof host can mask TypeScript changes; clear
    `/tmp/tsx-1000` before restart when behavior does not match repo code
  - live Telegram proof confirmed `shopify.briefContext -> shopify.orders`
    routing for `Show me the orders behind that`
- Rollback notes:
  - revert the SOUL and brief-context changes, remove the `shopify.briefContext`
    seam, and restart the affected proof-host services
  - host-level rollback remains the existing D015 path:
    stop Hermes proof-host services and restart the hardened OpenClaw rollback host
- Follow-up:
  - continue continuity-feel hardening and broader session evaluation in `WP-037`
  - consider stronger transcript-based eval fixtures for continuity regressions

### REL-011 - WP-037 broad read-surface expansion and routing eval (2026-04-02T16:05:17Z)

- Version or identifier: `WP-037`
- Scope:
  - added three broad brokered read families for the Hermes owner surface:
    `shopify.metrics`, `shopify.changes`, and `shopify.get`
  - expanded the domain service, policy broker, typed contracts, Hermes plugin,
    and tests so natural owner prompts can reach trend questions, recent-change
    questions, and single-entity detail drill-downs without exposing direct
    Shopify access to Hermes
  - refined Ownerbot routing guidance so fresh reads are enforced for current
    store facts and single-entity prompts prefer the coherent `shopify_get`
    family when appropriate
  - hardened proof-host service reinstall scripts after discovering real deploy
    traps around stale `tsx` cache, copied `node_modules`, `esbuild` execute
    bits, and broker restarts after domain-service reinstalls
  - proved the broadened surface live in Telegram across all seven `M4`
    scenario categories, including metrics, changes, detail drill-down,
    inventory-risk, ambiguous broad search/get choice, and brief-follow-up
    continuity
- Risk:
  - moderate, because the owner-facing Hermes surface is materially broader and
    now depends on more routing combinations across the same broker/domain chain
  - bounded by the unchanged read-only trust boundary, localhost-only brokered
    access, and the lack of any new Shopify scopes or write authority
- Deploy notes:
  - proof-host refresh must include the domain service, policy broker, Hermes
    plugin sync, owner-runtime render, and Hermes gateway restart
  - the proof-host install scripts now wait on health endpoints more cleanly
    and the domain reinstall path explicitly restarts the broker afterward
  - live Telegram proof covered `How are sales trending?`, `What changed since
    yesterday?`, `Show me #1001`, `Tell me about AgentPi Starter`, `Show
    inventory for AgentPi`, plus the already-proven broad-search and
    brief-follow-up scenarios on the same current surface
- Rollback notes:
  - revert the new broker/domain/routes/contracts and SOUL routing refinements,
    then refresh the affected proof-host services to return to the `WP-036`
    surface
  - host-level rollback remains the existing `D015` path: stop Hermes proof-host
    services and restart the hardened OpenClaw rollback host
- Follow-up:
  - move from broad store-read coverage to tiered runtime power and research
    capability in `WP-038`
  - continue transcript-based routing/tone evaluation as the Hermes surface
    becomes more agentic
