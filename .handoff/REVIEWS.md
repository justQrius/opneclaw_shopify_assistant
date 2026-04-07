# Review Log

Use this file to record durable review outcomes for active and completed work.

## Entry Format

### RXXX - Title (UTC timestamp)

- Packet:
- Reviewer:
- Review type:
- Outcome:
- Key findings:
- Required follow-up:

## Entries

### R001 - WP-015 tenant template review (2026-03-08T16:18:00Z)

- Packet: `WP-015`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet delivered a repeatable tenant template validated on the real host
  - tenant template docs are concrete and operator-usable
  - remaining same-user host isolation gap is documented honestly instead of overclaimed
  - no code changes or new OpenClaw-specific coupling were introduced
- Required follow-up:
  - future hardening packet for stronger host-level isolation
  - future onboarding/provisioning work should build on `docs/operations/tenant-template.md`

### R002 - WP-016 host-level isolation hardening review (2026-03-09T02:44:35Z)

- Packet: `WP-016`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet closed the primary same-user filesystem isolation gap documented in `WP-015` and `D006`
  - separate hardened Docker host proved stronger filesystem, process, and network isolation without touching the working owner host
  - container artifacts stayed minimal and fail-fast, with hardened-host issues 10-14 documented in `docs/operations/remote-host.md`
  - remaining gaps are recorded honestly, especially the temporary `gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true` workaround
  - non-blocking image-size observation was addressed by tightening `.dockerignore` to an allowlist-style runtime context
- Required follow-up:
  - replace the hardened-host Control UI host-header fallback with explicit allowed origins or a different network binding strategy before customer-facing use
  - turn the validated hardened boundary into repeatable onboarding / provisioning work for future tenants

### R003 - WP-017 hardened tenant provisioning review (2026-03-09T06:10:00Z)

- Packet: `WP-017`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet turned the validated WP-016 manual hardened-host lifecycle into reusable operator scripts for create, update, remove, and smoke-check
  - real-host proof succeeded for disposable tenant `wp017-proof` without affecting `proof-owner` or the real owner host
  - the scripts enforce the per-tenant security baseline automatically, including generated gateway tokens, `tools.deny`, and LF-normalized file generation
  - the review observation about the inline config template was addressed by extracting config rendering into `ops/render-tenant-config.py`
  - four new real-host provisioning issues were documented in the ops docs instead of being hidden
- Required follow-up:
  - build the next packet around onboarding / provisioning beyond operator-only SSH workflows
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback` workaround before customer-facing use

### R004 - WP-018 operator onboarding / provisioning flow review (2026-03-09T08:45:00Z)

- Packet: `WP-018`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet delivered a thin PowerShell workstation-side wrapper that reduces each tenant lifecycle action to a single operator command — no manual SSH sessions, no manual secret staging on the host
  - the wrapper is genuinely thin (257 lines of pure orchestration) — it contains zero tenant lifecycle logic; all config generation, port allocation, container management, and security baseline enforcement stay in the WP-017 host-local scripts
  - secure secret transport uses `mktemp -d` with `umask 077`, `scp` into the temp dir, and `try/finally` cleanup — no secrets appear as CLI arguments on either machine
  - repo sync transfers the current working tree (not `git archive HEAD`) via tar-over-SSH with `.git` exclusion, matching the validated WP-013/WP-017 operator workflow
  - real workstation-to-host lifecycle proof succeeded for `wp018-proof` (create, smoke, update, remove) without affecting `proof-owner` or the real owner host
  - SSH quoting uses the canonical `'"'"'` single-quote escape pattern for shell injection prevention
  - implementation lesson about serialized provisioning actions was documented honestly as Issue 19 in `docs/operations/remote-host.md`
  - no host-local scripts were modified; no plugin or product-code changes
- Required follow-up:
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback` workaround before customer-facing use
  - if new `ops/` scripts are added in future packets, the `Sync-RepoWorkingTree` chmod list in `provision.ps1` will need to be extended to cover them

### R005 - WP-019 customer onboarding / store connection MVP review (2026-03-10T04:30:00Z)

- Packet: `WP-019`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet delivered the first customer-facing onboarding seam: a minimal
    Node.js service (388 lines, zero external dependencies) that handles
    Shopify OAuth token exchange, post-exchange verification, and secure
    per-merchant token storage on the hardened host
  - the onboarding service runs as an isolated Docker container with its own
    Caddyfile for HTTPS termination; it shares no networks or state with
    tenant containers
  - security implementation is strong: timing-safe HMAC validation, 24-byte
    random CSRF state with TTL and one-time-use consumption, strict
    `*.myshopify.com` domain validation preventing open redirects, safe path
    sanitization, and HTML escaping on all user-facing output
  - post-exchange token verification (scope-set check + shop identity API
    call) prevents storing unusable or mis-scoped tokens, as required by
    Codex feasibility clarification 3
  - the `/onboard/pending` operator endpoint has two independent privacy
    boundaries: Caddy path allowlist excludes it (404), and Docker publishes
    it only on `127.0.0.1:19801`
  - the `shpat_` token stays server-side throughout the entire chain (OAuth
    callback → pending directory → `tenant-create.sh` → tenant `.env`),
    as required by Codex feasibility clarification 1 and `D008`
  - the `-RemoteShopifyTokenPath` addition to `provision.ps1` is clean and
    minimal: one new parameter, mutual exclusivity guard, conditional token
    path selection (~5 lines additive in the create block)
  - real end-to-end proof succeeded: OAuth for `cleveruseful.myshopify.com`,
    verified pending token with all four read scopes, provisioning from
    host-side path, smoke on `127.0.0.1:19790`, first Telegram message
    (`messageId 28`), `proof-owner` and real owner host both healthy
  - three new real-host operational issues (20–22) were documented honestly
    in `docs/operations/remote-host.md`: Partners app redirect URL release,
    Docker loopback vs in-container remote address, PowerShell tar pipeline
    corruption
  - the tar-over-pipe sync in `Sync-RepoWorkingTree` was also refactored to
    temp-file-plus-scp to fix Issue 22 (binary corruption on real path);
    this goes slightly beyond the scoped `-RemoteShopifyTokenPath` change
    but is a necessary bug fix, well-documented, and does not change
    provisioning semantics
  - `buildAuthorizeUrl` does not include `grant_options[]=offline` as the
    packet scope specified; functionally correct since Shopify defaults to
    offline tokens, but adding it explicitly would be a useful safety belt
  - no OpenClaw plugin changes, no host-local provisioning script changes
- Required follow-up:
  - replace the hardened-host `dangerouslyAllowHostHeaderOriginFallback`
    workaround before broader customer-facing use
  - consider adding `grant_options[]=offline` to the OAuth URL as an
    explicit safety belt for permanent access tokens
  - if the sslip.io hostname changes (host IP change), the Shopify Partners
    app redirect URL must be updated and released before OAuth will work
    again (Issue 20)

### R006 - WP-020 hardened host origin and control UI hardening review (2026-03-10T07:00:00Z)

- Packet: `WP-020`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - packet closed the last documented bridge-stage security workaround on the
    hardened host: `dangerouslyAllowHostHeaderOriginFallback=true` is fully
    removed from all implementation code and active tenant configs
  - the replacement is explicit per-tenant `gateway.controlUi.allowedOrigins`
    using both `http://127.0.0.1:<port>` and `http://localhost:<port>`, derived
    from the tenant's published loopback port at config generation time
  - `render-tenant-config.py` uses a `require_env` helper that fails fast with
    a clear error if `TENANT_HOST_PORT` is missing, preventing silent generation
    of malformed origin lists
  - `tenant-create.sh` now passes `TENANT_HOST_PORT` to the renderer; the env
    file already recorded this value, so the change is minimal and consistent
  - real-host proof covered all three tenant lifecycles: two existing tenants
    (`proof-owner`, `cleveruseful-beta`) survived config regeneration and
    restart with smoke checks passing, and a disposable proof tenant
    (`wp020-proof`) received the safe config automatically and was removed
    cleanly
  - positive proof confirmed `allowedOrigins` present in all active tenant
    configs with correct port-specific values; SSH tunnel test returned 200
    for the Control UI page
  - negative proof confirmed zero remaining `dangerouslyAllowHostHeaderOriginFallback`
    across all active tenant configs via explicit grep
  - Issue 23 in `docs/operations/remote-host.md` honestly documents the
    `TENANT_HOST_PORT` backfill discovery for pre-WP-017 tenants — a useful
    migration lesson
  - the onboarding flow, real owner host, and all existing tenants remained
    healthy throughout
  - D009 in DECISIONS.md records the chosen model with rationale
  - change surface is appropriately narrow: one `controlUi` block replacement
    in a 110-line Python file, plus documentation updates
- Non-blocking observation:
  - the SSH tunnel positive proof tested at port 29789 (likely a different
    local tunnel port than the published 19789), which would pass a `curl` GET
    but not exercise browser-based CORS origin validation; operators should
    tunnel with the same local port as the published port for full interactive
    Control UI access — the docs already guide this correctly
- Required follow-up:
  - this was the last required follow-up item flagged in R002 through R005;
    no new required follow-up items from this review
  - consider adding a REL-002 entry in RELEASES.md for the WP-020 deployment

### R007 - WP-021 owner migration review (2026-03-10T17:47:04Z)

- Packet: `WP-021`
- Reviewer: `OpenCode`
- Review type: implementation / acceptance review
- Outcome: `changes-requested`
- Key findings:
  - webhook-path proof is still weaker than the literal packet wording because
    the recorded event is a valid HMAC-signed synthetic callback rather than a
    Shopify-originated post-cutover event
  - hardened ingress routing was initially fragile because the Caddy-to-tenant
    network attachment was not captured as reproducible repo procedure
  - `tenant-update.sh` rerender initially risked both legacy host-port
    incompatibility and silent config drift from a narrowed projection
  - packet/release notes were stale about Telegram inbound until the post-fix
    owner message was verified
  - rollback docs were split between the old learning-host-only flow and the
    new two-host owner rollback flow
- Required follow-up:
  - decide whether `WP-021` accepts the signed synthetic webhook proof or
    requires a true Shopify-originated post-cutover event before close-out
  - keep the two-host ingress/network procedure and rerender/update behavior
    documented together with the packet
    when closing out the packet

### R008 - WP-021 close-out acceptance (2026-03-10T18:30:00Z)

- Packet: `WP-021`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - the ingress reproducibility, rerender/update safety, rollback-documentation,
    and Telegram-proof findings from `R007` were resolved before close-out
  - active owner webhook subscriptions were cut over to the hardened host and
    the hardened endpoint processed a valid HMAC-signed callback after cutover
  - owner accepted that synthetic webhook proof as sufficient for `AC6`
    because the live Shopify app token is read-only and cannot force a real
    mutation event on demand
- Required follow-up:
  - none required for `WP-021`

### R009 - WP-022 post-migration stabilization review (2026-03-10T21:00:00Z)

- Packet: `WP-022`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - all four slices landed cleanly: webhook cleanup, standby exit criteria,
    steady-state operator procedure, and rollback/doc verification
  - the webhook cleanup took the strongest possible path — full API deletion
    of all 8 stale subscriptions — rather than the documented fallback of
    scope-blocker documentation, because the read-only owner token was
    sufficient to delete app-owned subscriptions
  - the steady-state operator checklist in `docs/operations/remote-host.md`
    is concrete and copy-pasteable with real commands for all five required
    scenarios (post-Caddy recreation, post-reboot, post-sync, post-tenant-
    change, routine health check)
  - the soak criteria correctly separate scheduled-work proof (daily brief)
    from webhook-path proof (at least one event since cutover), addressing
    the Codex feasibility clarification about conflated mechanisms
  - the rollback doc update is the most safety-critical change: it correctly
    warns that post-WP-022 rollback to the learning host no longer has
    automatic webhook delivery and subscriptions must be re-created, which
    prevents a silent failure mode during an actual incident
  - D011 in DECISIONS.md and REL-004 in RELEASES.md are well-formed and
    consistent with the implementation
  - `dangerouslyAllowHostHeaderOriginFallback` appears only in Issue 12
    historical context (WP-016→WP-020 progression), not as current practice
  - no host runtime or config changes were made; the only live state change
    was Shopify webhook subscription cleanup via the Admin API
- Non-blocking observation:
  - line 22 of `docs/operations/remote-host.md` still reads "Public webhook
    URL retained for rollback" but the Shopify subscription set pointing at
    that URL no longer exists after WP-022; the Caddy route is retained but
    Shopify will not deliver to it unless subscriptions are re-created; a
    small clarification would make this unambiguous
- Required follow-up:
  - none required for `WP-022`
  - the natural next decision point is `2026-03-24` when the 14-day soak
    window closes and the owner can evaluate learning-host disposition

### R010 - WP-022 close-out acceptance (2026-03-10T21:15:00Z)

- Packet: `WP-022`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - all acceptance criteria were satisfied
  - the one non-blocking observation from `R009` was addressed by clarifying
    that the learning-host Caddy route remains but Shopify subscriptions to
    that URL were removed in `WP-022`
  - no required follow-up remains for `WP-022`
- Required follow-up:
  - none required for `WP-022`

### R011 - WP-023 approved provisioning review (2026-03-11T00:30:00Z)

- Packet: `WP-023`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - all 17 acceptance criteria pass against the implementation
  - the approve script (`ops/approve-onboarding.sh`, 408 lines) is
    well-structured: embedded Python for JSON metadata operations with
    `shlex.quote` for shell safety, process substitution with stdout/stderr
    capture, and clean delegation to `tenant-create.sh` and `tenant-smoke.sh`
  - the `server.mjs` change is minimal (5 additive lines) and correctly
    enriches `storePendingToken` metadata with `suggestedTenant`,
    `shopifyTokenPath`, and `status: "pending"`; the `listPendingEntries`
    endpoint also surfaces the new fields with a `?? "pending"` fallback for
    pre-WP-023 entries
  - `provision.ps1` adds the `approve` action with action-specific parameter
    validation: `-Store` required for `approve`, `-Tenant` optional override;
    `-Tenant` remains required for all other actions; `-Store` rejected for
    non-`approve` actions
  - the pre-WP-023 auto-upgrade logic derives missing metadata fields from
    the directory layout and writes them back to `metadata.json`, keeping the
    operator flow unified regardless of when OAuth happened
  - retry safety is correctly gated on `tenant_exists` (Docker inspect +
    directory check), not just on the recorded `tenantCreated` flag, which
    handles the edge case where a tenant was created outside the approve flow
  - ready-state message failure is correctly handled as a soft warning:
    `lastWarning` recorded in metadata, `status` remains `succeeded`, request
    moves to `provisioned/`
  - the `shpat_` token never appears in CLI arguments, logs, or workstation
    staging; only the file path crosses SSH boundaries
  - the `Sync-RepoWorkingTree` chmod list now includes both
    `approve-onboarding.sh` and `attach-tenant-network.sh`, addressing the
    WP-018 review (R004) follow-up about extending the list for new scripts
  - the four existing tenant scripts (`tenant-create.sh`, `tenant-update.sh`,
    `tenant-remove.sh`, `tenant-smoke.sh`) have zero diff
  - documentation updates in `tenant-template.md` and `remote-host.md` are
    concrete and operator-usable, with the approve flow as the primary
    post-OAuth path and the manual create flow retained as a documented
    fallback
  - live proof was strong: two disposable tenants on the hardened host, one
    with legacy metadata auto-upgrade, one with intentional Telegram
    soft-warning; `proof-owner` and `cleveruseful-beta` passed smoke checks
    throughout
  - the one known limit (no fresh real-merchant OAuth loop) is honestly
    documented; the `storePendingToken` enrichment was proven by direct
    invocation plus live deployment of the rebuilt onboarding container
- Non-blocking observation:
  - in `provision.ps1`, the `approve` action passes `--ollama-model-id` and
    `--ollama-base-url` unconditionally because those parameters have
    defaults (`"gpt-oss:20b"` and `"https://ollama.com"`); the `create`
    action gates them behind `$OllamaApiKeyFile`; verify this is harmless or
    gate the two params behind `$OllamaApiKeyFile` as `create` does
- Required follow-up:
  - none required for `WP-023`

### R012 - WP-023 close-out acceptance (2026-03-10T20:17:43Z)

- Packet: `WP-023`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - all 17 acceptance criteria were satisfied
  - the non-blocking observation from `R011` was addressed by making
    `provision.ps1 -Action approve` forward Ollama model/base-url overrides
    only when `-OllamaApiKeyFile` is actually staged
  - the live proof covered legacy metadata auto-upgrade, success archival,
    soft-warning handling, and unaffected existing tenants, with cleanup
    returning the hardened host to the steady-state baseline afterward
- Required follow-up:
  - none required for `WP-023`

### R013 - WP-024 harness retrofit review (2026-03-25T16:58:41Z)

- Packet: `WP-024`
- Reviewer: `Codex`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - the retrofit completes the missing harness layer for this repo: implementation-phase doctrine, first-principles/design-thinking doctrine, and the first repo-local enforcement layer
  - packet/template/doctrine vocabulary is now aligned around the stronger packet shape, including user job, UX constraint, root constraint, assumptions, learning slice, and integration checks
  - review-identified enforcement gaps were fixed before close-out: nested untracked harness files are now detected at file granularity, the CI workflow is part of the required baseline, and the packet template now matches the status vocabulary accepted by the scripts
  - the remaining `audit_harness.py` inconsistency from the temporary scaffold smoke test is documented honestly as upstream tooling behavior rather than overclaimed as a full pass
- Required follow-up:
  - none required for `WP-024`

### R014 - WP-024 close-out acceptance (2026-03-25T16:58:41Z)

- Packet: `WP-024`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner directed review and close-out after the enforcement-layer findings were addressed
  - repo-local audit and scope checks pass with the retrofitted baseline
  - no packet-blocking issues remain for this harness slice
- Required follow-up:
  - none required for `WP-024`

### R015 - WP-025 NemoClaw runtime evaluation review (2026-03-25T19:17:15Z)

- Packet: `WP-025`
- Reviewer: `Claude Code` (recorded by `Codex`)
- Review type: packet / acceptance review
- Outcome: `approve`
- Key findings:
  - packet conclusion is explicit and decision-grade: `adopt later` for a bounded bridge-runtime or self-hosted/private-tier experiment, `do not adopt now` for hosted managed-beta core, and `do not treat NemoClaw as a platform pivot`
  - recommendation is internally consistent with the scored rubric and thresholds: strong trust-boundary and self-hosted fit signals are outweighed by explicitly documented alpha / early-preview / not-production-ready maturity constraints for hosted-core adoption
  - evidence grounding meets the packet gate: local canon anchors (`research/05`, `18`, `22`, `29`) plus primary-source NemoClaw runtime/security/maturity evidence are recorded, and the bridge-only architectural invariant is preserved
  - required follow-up spike shape is explicitly specified (environment, baseline, success metrics, failure criteria, rollback, timebox, artifacts), enabling a future `later` packet without scope ambiguity
- Required follow-up:
  - owner close-out disposition for `WP-025` when ready

### R017 - WP-027 closed beta end-to-end merchant experience review (2026-03-26T22:00:00Z)

- Packet: `WP-027`
- Reviewer: `Claude Code`
- Review type: implementation review
- Outcome: `approve`
- Key findings:
  - All five work areas land as specified: onboarding Telegram connect flow, idempotency state machine, persona injection, brief/alert tone upgrade, merchant status page with HMAC session cookie, and disconnect/uninstall chain.
  - Security-critical paths are correct: `verifyShopifyHmac` unchanged and intact; `verifySessionCookie` compares base64url cookie strings with `timingSafeEqual` after a length guard; `isMalformedStoreKey` + `isWithinPluginRoot` double-fence the uninstall path traversal; the `/internal/tenant-remove` endpoint is 404 when `lifecycleApiToken` is unset.
  - CLAUDE.md execute signature convention is followed throughout; `watchlistAdd` registration in `index.ts` uses `(_toolCallId, args)` correctly.
  - Stale provisioning recovery is passive and correctly placed in `readProvisioningState` (called on every `/onboard/status` poll).
  - `triggerProvisioning` idempotency guard is functional: the state machine prevents re-entry via the atomic metadata write; `provisioningSpawnedAt` is written before spawn.
  - Persona template renders `{{STORE_DOMAIN}}` and produces `SOUL.md`; correctly injected via `tenant-create.sh` for every new tenant, not only the owner.
  - Brief tone matches `research/05` vision example: "Good morning! ☀️ Here's your overnight summary…", "Anything you want to dig into?". Warm and Telegram-friendly.
  - Lifecycle callback chain is wired: `app/uninstalled` webhook → `handleUninstall` → `notifyLifecycleRemoval` → `/internal/tenant-remove`.
- P2 items (non-blocking, tracked):
  1. `/onboard/complete` has no CSRF token binding the Telegram connect form submission to the OAuth session. An attacker who knows the shop domain could POST during the onboarding window to redirect the first brief to their own chat ID. Acceptable for single-owner controlled beta; should be hardened before multi-merchant rollout.
  2. `triggerProvisioning` has a narrow double-spawn race between the `provisioningSpawnedAt` check and the write. Node.js async mitigates this significantly but does not eliminate it. Acceptable for single-host beta; use a mutex or advisory lock at scale.
  3. `executeDisconnect` awaits the tenant-remove shell script synchronously on the HTTP response thread. For beta with a single user and a fast Docker remove, this is fine; at scale, move to fire-and-poll.
- Required follow-up:
  - Hardened host redeployment: onboarding container must be redeployed with `SESSION_SECRET`, `TELEGRAM_BOT_USERNAME`, `LIFECYCLE_API_TOKEN` (optional), and updated command wiring (see `docs/operations/remote-host.md`).
  - Telegram bot `/start` handler must be configured to reply with the user's chat ID (bot configuration, not a code change).
  - Owner-tenant dogfood persona apply: one-time manual step on the hardened host to copy `system-prompt.txt` rendering to the owner tenant's `SOUL.md`.
  - P2 CSRF and double-spawn items are deferred to a post-beta hardening packet.

### R018 - WP-027 close-out acceptance (2026-03-26T01:57:19Z)

- Packet: `WP-027`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - packet implementation is accepted for archive after `R017` with no remaining packet-blocking findings
  - repo-level verification is complete: automated tests passed and harness checks are clean
  - remaining work is operational deployment and merchant-zero validation on the hardened host, not further repo implementation before close-out
- Required follow-up:
  - redeploy onboarding with the required env and command wiring
  - configure the Telegram bot `/start` handler to return the chat ID
  - apply the persona once to the owner tenant and run the merchant-zero beta flow

### R016 - WP-025 close-out acceptance (2026-03-25T23:59:27Z)

- Packet: `WP-025`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - packet delivered a decision-grade NemoClaw recommendation without weakening
    the repo canon that OpenClaw remains bridge-runtime territory
  - close-out accepts the `adopt later` conclusion only as guidance for a
    future narrow experiment; no hosted-beta core change or platform pivot is
    authorized from this packet alone
  - no packet-blocking review items remain after `R015`
- Required follow-up:
  - none required for `WP-025`

### R019 - WP-028 onboarding runtime hardening review (2026-03-26T15:40:31Z)

- Packet: `WP-028`
- Reviewer: `Codex`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - prior P1 retry-wedge issue is resolved in `ops/onboarding/server.mjs`: retry paths now clear stale spawn/failure markers before guard evaluation, so failed requests can reprovision without manual operator cleanup
  - prior P2 close-out ordering issue is resolved in `ops/approve-onboarding.sh`: request archival move and post-move `shopifyTokenPath` rewrite happen before final `status: provisioned` metadata write
  - prior P3 coverage gap is resolved for critical server paths: `ops/onboarding/server.test.mjs` now includes direct regression tests for spawn-failure retry behavior and merchant-status precedence
  - packet verification commands pass on current tree: `node --test ops/onboarding/server.test.mjs`, `node --check ops/onboarding/server.mjs`, `bash -n` for `ops/approve-onboarding.sh` and `ops/onboarding/deploy.sh`, plus `python scripts/audit_repo.py .` and `python scripts/check_packet_scope.py .`
  - host validation evidence in packet notes is consistent with acceptance intent: fresh approve flow reached `provisioned` and authenticated merchant status rendered live tenant details
- Required follow-up:
  - owner-run clean-browser merchant-zero pass remains the final acceptance item before packet close-out

### R020 - WP-028 / WP-029 sequencing review (2026-03-26T16:08:25Z)

- Packet: `WP-028`
- Reviewer: `Codex`
- Review type: workflow / sequencing review
- Outcome: `approve`
- Key findings:
  - WP-028 implementation remains approved under `R019`; no new packet-blocking code findings were introduced while drafting next-step planning docs
  - the next real blocker is Shopify app distribution scope for external stores, so drafting WP-029 as distribution unlock before Stripe billing is correct gate sequencing
  - handoff continuity is preserved: CURRENT notes record the blocker transition and BACKLOG now contains a concrete WP-029 draft packet candidate
- Required follow-up:
  - owner close-out acceptance for WP-028 still requires the clean-browser merchant-zero pass

### R022 - WP-031 install-aware onboarding review (2026-03-27T02:30:00Z)

- Packet: `WP-031`
- Reviewer: `Claude Code`
- Review type: implementation review
- Outcome: `approve`
- Key findings:
  - `validateShopifyLaunch` initially checked `client_id` mismatch before HMAC validation, allowing unsigned requests to probe app identity via differentiated 409 vs 401 responses; fixed in second pass: HMAC validation now runs first, `client_id` check is only reachable after HMAC passes
  - `hasShopifyLaunchContext` initially triggered on any single param from a broad set (`shop`, `timestamp`, `hmac`, `host`, `embedded`, `client_id`), causing `/onboard?host=X` to error instead of showing the website-first form; fixed: now gates on `hmac` presence only
  - regression test added confirming that stray non-signed params (`host`, `embedded`) keep `/onboard` on the website-first form path
  - `verifyShopifyHmac` is correctly implemented: timing-safe equal, correct sort algorithm, `hmac` and `signature` excluded from message
  - `findActiveProvisionedLocation` is correctly narrow for the launch redirect path: only `status: "provisioned"` with no `disconnectedAt` triggers skip-to-status
  - already-provisioned redirect sets a session cookie so the merchant lands at `/status` without re-auth-gating
  - `startAuth` receives the `sanitizeShopDomain`-validated shop value from `validateShopifyLaunch`, not the raw URL param
  - `loadConfig` bug fix (env parameter threaded through `requireEnv`) is correct; tests use explicit env objects and do not read `process.env`
  - all required test branches present: launch continuation, already-provisioned redirect, HMAC failure, app-identity mismatch, website-first fallback
- Required follow-up:
  - manual dogfood with constrained custom-distribution app on the allowed store to confirm real Shopify-signed launch params validate correctly end-to-end (unit tests use an internally consistent HMAC helper; Shopify API compatibility requires live proof)

### R023 - WP-031 close-out acceptance (2026-03-27T04:30:00Z)

- Packet: `WP-031`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the packet after the live constrained custom-distribution proof succeeded on `agentpi.myshopify.com`
  - install-aware `/onboard` behavior was proven against real Shopify-signed launch parameters, eliminating the post-install store-domain re-entry loop
  - the temporary onboarding app-identity rotation and rollback path both worked on the hardened host, and the owner-approved rollback restored the original app identity cleanly
  - a real operator bug in `ops/onboarding/rotate-shopify-app.sh` was exposed and fixed during the proof, strengthening the later WP-030 cutover path
- Required follow-up:
  - resume `WP-029` as the next packet for public-app review readiness and submission

### R021 - WP-028 close-out acceptance (2026-03-26T16:10:51Z)

- Packet: `WP-028`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner completed the merchant-zero dogfood flow on `cleveruseful.myshopify.com`, confirming the hosted onboarding/runtime slice works end to end for the active app identity
  - follow-up hardening for already-provisioned shops landed cleanly: the onboarding service now redirects active provisioned stores to status instead of attempting duplicate tenant creation
  - the remaining external-store failure is correctly identified as a Shopify app distribution boundary, not a host/runtime regression inside WP-028
  - WP-028 is complete enough to archive, and backlog sequencing is correctly shifted so WP-029 becomes the next blocker-removal packet
- Required follow-up:
  - activate WP-029 to unlock a partner-managed multi-store app identity before resuming external beta onboarding

### R024 - WP-032 composite runtime foundation draft review (2026-03-30T23:59:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: draft / feasibility review
- Outcome: `approve with notes`
- Key findings:
  - packet is well-scoped and tightly linked to D014; hypothesis is testable
    and "done" is unambiguous
  - root constraint is explicit: "the runtime surface must not own final
    authority for durable or side-effectful work"
  - rollback is real: OpenClaw stays frozen, not removed; rollback is a config
    cutback, not a rebuild
  - out-of-scope is disciplined: no full codebase port, no LangGraph adoption,
    no distribution work, no full control plane
  - assumptions-to-test section is honest, especially "Hermes plugin hooks are
    sufficient for first-slice tool mediation" and "one owner-first durable
    flow is enough to evaluate whether the composite architecture is actually
    a better product"
- Notes for implementation:
  1. **Scope is large for one packet.** Four major infrastructure deliverables
     (Hermes deployment, policy mediation, typed contracts, Temporal + first
     workflow). Recommend explicit sub-milestones so partial progress is visible
     and the packet can fail fast at milestone 1 (Hermes stability on host)
     instead of sinking time into downstream layers on an unstable foundation.
  2. **"First owner flow" is unspecified.** The driver should name the specific
     flow before implementation starts. Candidates in order of increasing
     complexity: store status check, data sync + brief delivery, full daily
     brief pipeline.
  3. **Two-language boundary needs early validation.** Existing Shopify domain
     logic is TypeScript, Hermes is Python. The integration shape (HTTP service
     boundary, full Python port, or MCP adapter) should be decided early as it
     affects everything downstream.
  4. **Temporal resource requirements on the current host.** The hardened host
     is a small DigitalOcean VM. Temporal single-node has real resource needs
     (Java runtime + persistence). Confirm headroom or evaluate `temporalite`
     / Temporal Cloud free tier as alternatives.
- Security notes:
  - policy mediation via Hermes hooks is correctly framed as Phase 1 risk
    reduction, not the final trust boundary (per Codex synthesis on research/35)
  - Hermes gateway auth model (DM pairing with cryptographic codes) should be
    validated as active and not bypassed on the cloud host
  - existing owner Shopify credentials must not be exposed through Hermes'
    broader tool surface; policy mediation layer should explicitly deny any
    tools not in the owner allowlist
- Required follow-up:
  - driver should address the four implementation notes before moving to
    approved status
  - owner approval to move from draft to approved

### R025 - WP-032 M0/M1 implementation review (2026-03-31T02:00:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: implementation review (M0 close + M1 partial)
- Outcome: `approve with notes`
- Key findings:
  - **M0 is closed.** Dedicated proof host `hermes-proof-wp032` provisioned on
    DigitalOcean (`s-4vcpu-8gb`, Ubuntu 24.04, `142.93.157.121`). Measured
    headroom (4 vCPU, ~7.4 GiB available RAM, ~153 GiB disk) comfortably
    passes the viability thresholds. D015 host-separation requirement is
    satisfied: Hermes runs on the proof host, OpenClaw hardened host is stopped
    cleanly.
  - **M1 is partially proven.** `hermes-gateway.service` is installed and
    running under the `hermes` user as a systemd service. External dependency
    probes all passed (Telegram bot auth 200, Ollama `/v1/models` 200,
    `/v1/chat/completions` 200). A direct non-interactive Hermes query returned
    OK. The remaining gap is real Telegram inbound/outbound smoke through the
    live owner chat.
  - **Provisioning is repeatable.** Five PowerShell wrapper scripts
    (`provision-droplet.ps1`, `bootstrap-system.ps1`, `install-hermes.ps1`,
    `configure-owner-runtime.ps1`, `install-gateway.ps1`) each follow the
    established `scp` + `tr -d '\r'` + remote bash pattern, correctly handling
    CRLF line-ending drift from Windows→Linux transfer. Tag-creation permission
    fallback in `provision-droplet.ps1` is a good defensive touch.
  - **Credential migration is handled safely.** `configure-owner-runtime.ps1`
    pulls the owner `.env`, `SOUL.md`, and `openclaw.json` from the frozen
    OpenClaw host, extracts the relevant values (Telegram bot token, allowlist,
    home channel, Ollama API key), renders a Hermes-native `.env`, and installs
    it with `0600` permissions under the `hermes` user home. Secrets never
    appear in CLI arguments or script output. Pre-existing config files are
    backed up with `.wp032.bak` suffix.
  - **Repo structure enforces D014.** `runtime/hermes/` and
    `runtime/openclaw/` directories with README boundary contracts codify the
    one-primary-runtime / one-frozen-reference split. The READMEs are
    essentially architectural guard rails, not just documentation.
  - **Hermes config template is minimal and correct.**
    `config.owner-template.yaml` sets Docker terminal backend, security
    redaction, and custom model provider pointing at Ollama Cloud. No
    unnecessary surface area.
  - **Host viability check is well-designed.** `check-host-viability.sh`
    supports a `RUNTIME_USER` parameter that resolves commands through the
    runtime user's PATH (not just root), which is exactly what caught the
    initial M0 failure on the hardened host and what makes it pass correctly
    on the proof host.
  - **Operations doc is comprehensive.** `hermes-proof-host.md` documents host
    shape, access model, provisioning surface, M0 findings, Temporal proof
    mode, and known gaps. This is the kind of operational documentation that
    makes rollback and re-provisioning possible without tribal knowledge.
- Notes for M1 completion and M2 readiness:
  1. **Complete M1 with live Telegram smoke.** Send and receive a real message
     through the owner Telegram chat. Until this is observed, M1 is "API probe
     proven" but not "product surface proven."
  2. **Playwright browser dependency failure** is correctly documented as a
     known gap and correctly scoped as non-blocking for the Telegram-first
     path. Do not attempt to fix this until browser-backed tools are in scope.
  3. **Container memory limit in config template.** `container_memory: 5120`
     (5 GiB) in `config.owner-template.yaml` would consume most of the host's
     available RAM if Hermes actually allocates a Docker container at that
     limit. Verify that the terminal backend container is only created on
     demand and that this limit is a ceiling, not a reservation. If it's a
     reservation, lower it for the proof phase.
  4. **Temporal proof mode is sound.** `temporal server start-dev` is the right
     choice for the proof phase — no Java runtime dependency (the Go binary
     embeds everything), minimal resource footprint, and real workflow
     semantics. Confirm the Go binary is installable on the proof host before
     M4.
  5. **Rollback path integrity.** The hardened OpenClaw host is stopped, not
     destroyed. R024 note 4 (confirm Temporal fits host resources) is now
     resolved by D015's dedicated-host decision. The rollback plan simplifies
     to: stop proof host services, restart hardened host services.
- Security observations:
  - `OPENAI_API_KEY` in the Hermes `.env` is mapped from the Ollama Cloud key,
    not an actual OpenAI key. The naming follows Hermes convention but could
    confuse operators. Consider adding a comment in the `.env` template.
  - `install-gateway.sh` exports `HOME=/home/hermes` before running the
    installer as root. Verify that the `hermes gateway install` command does
    not write root-owned files into `/home/hermes/.hermes/` that would later
    block the `hermes` user. The `--run-as-user hermes` flag should handle
    this, but worth confirming.
  - SSH `StrictHostKeyChecking=accept-new` in all wrappers is appropriate for
    first-time provisioning but should be tightened to `yes` once the host
    fingerprint is known, to prevent MITM on re-runs.
- Required follow-up:
  - complete M1 with live Telegram smoke test
  - verify container memory ceiling vs. reservation behavior
  - move to M2 (runtime-neutral HTTP seam) once M1 is fully closed

### R026 - WP-032 M1 closure confirmation (2026-03-31T02:15:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: milestone closure review
- Outcome: `approve`
- Key findings:
  - **M1 is closed.** Live Telegram smoke confirmed: owner sent messages through
    `@Clawownerbot`, Hermes gateway processed them, and replies were delivered
    back at `2026-03-31 02:11:14 UTC` and `2026-03-31 02:11:46 UTC`. This
    closes the gap between "API probe proven" and "product surface proven."
  - R025 machine-side notes are resolved: `container_memory` lowered to `3072`
    (confirmed as a hard `docker run --memory` cap, not a reservation), and
    `hermes:hermes` ownership under `/home/hermes/.hermes` is clean after the
    gateway/bootstrap re-run.
  - Stale persona content (SOUL.md still says "OpenClaw Assistant") is a
    cosmetic issue from the migrated baseline, not a runtime or delivery
    problem. Bot identity at the Telegram surface level is correct
    (`Ownerbot` / `@Clawownerbot`). Persona cleanup is approved to proceed
    in parallel with M2 without blocking it.
- Required follow-up:
  - proceed to M2 (runtime-neutral HTTP seam from Hermes into TypeScript
    domain logic)
  - clean up SOUL.md identity line (cosmetic, non-blocking)

### R027 - WP-032 M2 runtime-neutral seam review (2026-03-31T02:45:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: implementation review (M2 + persona fix)
- Outcome: `approve`
- Key findings:
  - **M2 is proven.** The first runtime-neutral HTTP seam is live on the proof
    host. `POST /v1/shopify/status` on `127.0.0.1:8787` returned a valid
    `connectionOk=true` payload, and the Python client called it end-to-end
    successfully. This validates the core D014 thesis: Hermes (Python) can call
    into existing TypeScript domain logic through a typed boundary without
    porting business logic.
  - **Zero duplicated business logic.** `http-server.ts` imports `status`
    directly from `extensions/shopify-assistant/src/status.ts`. The HTTP server
    is a thin adapter (136 lines), not a reimplementation. This is exactly the
    design pattern D014 mandates.
  - **Contract-first typed boundary.** `shared/contracts/shopify-status.ts`
    defines `ShopifyStatusRequest` and `ShopifyStatusResponse` types with
    explicit `parse*` validation functions that produce discriminated
    `ParseSuccess | ParseFailure` unions. Both sides of the seam can validate
    independently. The contract is runtime-neutral — no Hermes or OpenClaw
    imports.
  - **`plugin-sdk-compat.ts` breaks the OpenClaw runtime dependency.** Instead
    of requiring `openclaw/plugin-sdk` (which only exists inside the OpenClaw
    monorepo), Codex extracted the three needed file-system primitives
    (`readJsonFileWithFallback`, `withFileLock`, `writeJsonFileAtomically`)
    into a self-contained compatibility shim. `storage.ts` now imports from
    this shim instead of the SDK. This is the minimal change needed to make the
    existing domain logic runnable outside OpenClaw — no rewrites, no new
    abstractions.
  - **Server design is correct.** `http-server.ts` uses dependency injection
    for both `loadPluginConfig` and `executeStatus`, which keeps the server
    testable without Shopify credentials. Body size is capped at 64 KiB.
    Localhost-only binding (`127.0.0.1`) prevents external access. Health check
    at `/healthz`. All non-matching routes return 404.
  - **Test coverage is adequate.** Three test cases cover healthz, valid status
    request with config forwarding, and malformed body rejection. The tests use
    the injected dependencies, not real Shopify calls.
  - **Python client is minimal and correct.** `shopify_status_client.py` uses
    only stdlib (`urllib.request`) — no pip dependencies. Validates that the
    response has a non-empty `text` field. This is the right weight for a proof
    client.
  - **Persona fix is clean.** `SOUL.owner-template.md` establishes Hermes-
    native identity (`Ownerbot`), explicit operating rules (including "do not
    describe yourself as OpenClaw"), and template variables for store context.
    `configure-owner-runtime.ps1` now renders from this template instead of
    copying the legacy OpenClaw SOUL.md. Proof host confirms Hermes now self-
    identifies as `Ownerbot`.
  - **Repo structure continues to enforce D014.** New directories follow the
    established pattern: `services/domain-shopify/` for the boundary service,
    `shared/contracts/` for typed seams, `runtime/hermes/` for Hermes-side
    adapter code. READMEs in `services/`, `services/policy-broker/`,
    `services/workflows/`, and `shared/contracts/` document scope and purpose.
  - **`tsx` added as a production dependency.** This is correct: the domain
    service runs TypeScript directly via `tsx` on the proof host, matching the
    existing OpenClaw development workflow pattern. No build step required.
  - **Vitest config updated.** `services/**/*.test.ts` added to the include
    pattern. Tests pass alongside existing extension tests.
- Notes for M3:
  1. **No authentication on the HTTP seam.** `127.0.0.1` binding is sufficient
     for same-host proof, but M3's policy mediation layer should be positioned
     between Hermes and this service, not bolted on after. Confirm the M3
     design places the policy broker in the call chain rather than as a
     sidecar.
  2. **Config reload on every request.** `loadPluginConfig` is called per
     request in the current implementation. For the proof phase this is fine
     (picks up config changes without restart), but for M4/M5 consider
     caching with file-watch invalidation if latency matters.
  3. **`probe-status.ts` is a developer tool.** It uses the same contract
     validation as the Python client but from the TypeScript side. Good for
     verifying the seam from either language — keep it.
  4. **Rollback scripts.** `ops/hosts/openclaw-rollback/` with start/stop
     wrappers confirms the rollback path from D015 is codified, not just
     documented.
- Security observations:
  - localhost-only binding is the right default. If this service ever needs to
    be exposed beyond the host (e.g., for a separate policy broker service),
    add bearer token auth before changing the bind address.
  - `plugin-sdk-compat.ts` file lock uses PID-based lock files with stale
    detection. This is fine for single-process access patterns on the proof
    host. If multiple service instances ever share state directories, move to
    OS-level advisory locks.
- Required follow-up:
  - proceed to M3 (policy mediation and audit around the seam)
  - confirm M3 policy broker is in the Hermes→service call chain, not a
    sidecar

### R028 - WP-032 M3 policy mediation review (2026-03-31T03:00:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: implementation review (M3)
- Outcome: `approve`
- Key findings:
  - **M3 is proven.** The policy broker is live on `127.0.0.1:8788` as a systemd
    service, sitting in the actual call chain: Hermes client → policy broker →
    domain service. This confirms the R027 recommendation — the broker is
    in-chain, not a sidecar.
  - **Deny-by-default is correctly implemented.** `resolveRule()` returns a
    `deny` decision with an explicit reason for any operation not in the
    configured policy set. This is the right default for a trust boundary and
    directly addresses R024's security note about denying tools not in the
    owner allowlist.
  - **Three-outcome model is clean.** `allow` (forward to domain service and
    return result), `deny` (reject with reason, do not forward), `pending`
    (acknowledge but do not forward — reserved for M4 Temporal workflow
    handoff). `shopify.status` is allowed, `shopify.syncNow` is gated as
    `pending`. This is exactly the seam M4 needs to wire durable execution.
  - **Actor scope enforcement is correct.** `enforceActorScope()` checks
    `allowedChannels` and `allowedSubjects` independently, denying with a
    specific reason if the actor doesn't match. An operation can be `allow` in
    the policy set but still denied for the wrong actor — good separation of
    operation-level and actor-level authorization.
  - **Contract is well-typed.** `PolicyExecuteRequest` carries `operation`,
    `actor` (with runtime, channel, subject, sessionId), and optional `input`.
    `PolicyExecuteResponse` carries `decision`, `operation`, `message`, and
    optional `result`. Parse/validate functions follow the same discriminated
    union pattern as the Shopify status contract.
  - **Audit is append-only JSONL.** `writePolicyAuditEvent()` writes one JSON
    line per decision to date-partitioned files under a configured `auditDir`.
    Every event captures timestamp, operation, decision, reason, actor
    identity, forwarding status, and optional result outcome. The audit
    directory is created with `0700` permissions. This is the first structured
    observability artifact in the composite architecture.
  - **Python client correctly interprets policy responses.** The updated
    `shopify_status_client.py` now calls the broker (not the domain service
    directly), checks the `decision` field, and only extracts `result.text`
    on `allow`. Non-allow decisions produce a clear stderr message and
    non-zero exit. The client also loads the Hermes `.env` for broker URL
    and actor defaults — practical for both manual and gateway-invoked use.
  - **Test coverage covers the three decision paths.** Allow with audit
    verification, pending for gated write, and invalid request rejection.
    Tests use dependency injection, not live services.
  - **Config-driven rule set.** The policy set is loaded from a JSON config
    file per request (same reload-on-every-request pattern as the domain
    service), allowing live rule changes without restart. The config schema
    is validated at load time with clear error messages.
- Notes for M4:
  1. **`pending` → Temporal handoff.** The `pending` decision for
     `shopify.syncNow` is the natural entry point for M4. When the Temporal
     workflow is wired, the broker should submit the workflow execution and
     return a `pending` response with a workflow run ID, so the caller can
     poll or await completion.
  2. **Audit file rotation.** Date-partitioned JSONL is fine for the proof
     phase. For longer-running deployments, consider retention/cleanup to
     prevent unbounded disk growth.
  3. **No audit on errors.** If the broker itself errors (500 path), no audit
     event is written. For the proof phase this is acceptable, but the error
     path should eventually be audited too so that crashes are observable.
  4. **Config validation exports.** `PolicyBrokerConfig` is exported from the
     server module and used by tests — this is the right pattern for keeping
     test fixtures type-safe.
- Security observations:
  - the broker correctly validates and re-serializes both the inbound policy
    request and the domain service response through their respective contract
    parsers. No raw passthrough.
  - `callShopifyStatus` validates the domain service response through
    `parsePolicyBrokerShopifyStatusResult` before returning it to the caller.
    A compromised or buggy domain service cannot inject arbitrary JSON through
    the broker.
  - the `input` field on `PolicyExecuteRequest` is typed as `unknown` and
    passed through without broker-level validation beyond the operation-
    specific parser (e.g., `parsePolicyBrokerShopifyStatusInput` for
    `shopify.status`). This is correct — input validation is operation-
    specific, not broker-generic.
- Required follow-up:
  - proceed to M4 (wire `owner refresh-and-brief` through Temporal behind the
    broker's `pending` seam)

### R029 - WP-032 M4 durable owner flow review (2026-03-31T03:45:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: implementation review (M4)
- Outcome: `approve`
- Key findings:
  - **M4 is proven.** The full composite chain is live end-to-end on the proof
    host: Hermes client → policy broker (`127.0.0.1:8788`) → workflow service
    (`127.0.0.1:8789`) → Temporal (`127.0.0.1:7233`) → existing TypeScript
    sync/brief domain logic → Telegram completion delivery. The Python client
    received a real workflow ID/run ID, polled for progress, and got the final
    brief for `cleveruseful.myshopify.com`.
  - **Temporal workflow is correctly structured.** `ownerRefreshAndBriefWorkflow`
    uses `proxyActivities` with a 10-minute `startToCloseTimeout` and 3 retry
    attempts. Progress is exposed via a Temporal query
    (`getRefreshAndBriefProgressQuery`), enabling the status endpoint to return
    live workflow state without polling Temporal's internal storage. The
    workflow progresses through explicit stages: `queued` → `syncing` →
    `briefing` → `notifying` → `completed` (or `failed`).
  - **Activities reuse existing domain logic — zero duplication.**
    `runShopifySync` calls `syncNow` from the existing plugin. `generateDailyBrief`
    calls `dailyBrief`. `sendOwnerTelegramMessage` calls the Telegram Bot API
    directly. `getStoreDomain` reads from the shared config. The activities are
    thin wrappers that adapt the plugin's return format through
    `extractToolExecutionResult` — no business logic was ported or duplicated.
  - **The `pending` seam works as designed.** The policy broker's M3
    `shopify.syncNow` handler now submits the workflow through
    `callRefreshAndBriefWorkflow`, validates the response through the typed
    contract, and returns `decision: "pending"` with the workflow submission
    payload as `result`. The broker explicitly guards that `shopify.syncNow`
    must remain `pending`-gated (not `allow`-gated), enforcing the invariant
    that write operations go through durable execution.
  - **Contract is comprehensive.** `refresh-and-brief.ts` defines
    `RefreshAndBriefStartRequest/Response`, `RefreshAndBriefStatusRequest/Response`,
    and `RefreshAndBriefProgress` with explicit stage/status enums, ISO
    timestamps, optional `resultText` and `error` fields, and full
    `parse*` validation. The progress type supports both in-flight queries
    and terminal state reporting.
  - **Workflow service co-hosts worker and HTTP API.** The `main()` function
    creates both a Temporal `Worker` (which processes activities) and an HTTP
    server (which accepts start/status requests). The worker's run promise
    is monitored — if it fails, the HTTP server closes. Graceful shutdown
    handles SIGINT/SIGTERM with proper connection cleanup. This is the right
    single-process architecture for a proof host.
  - **Python sync client is well-designed.** `shopify_sync_client.py` supports
    `--wait` for synchronous completion polling (3-second intervals with
    stage-change output) and fire-and-forget without it. It validates every
    response field defensively. The polling loop correctly distinguishes
    `succeeded` (print result, exit 0) from `failed` (print error, exit 1).
  - **Temporal dev server uses persistent SQLite.** The systemd unit runs
    `temporal server start-dev --db-filename /home/hermes/.temporal/dev.db`,
    so workflow history survives service restarts. Good for the proof phase.
  - **Deployment lesson captured in automation.** The install script restarts
    `policy-broker` after installing the workflow service, ensuring the broker
    picks up the new `callRefreshAndBriefWorkflow` code path. This was learned
    from a real M4 bring-up failure and codified immediately.
  - **Test coverage.** Three test cases: start workflow, query status, and
    malformed request rejection. Tests use dependency injection without
    requiring a running Temporal instance.
- Notes for M5:
  1. **Telegram notification happens inside the workflow, not through Hermes.**
     `sendOwnerTelegramMessage` calls the Telegram Bot API directly from the
     activity, bypassing Hermes entirely. This is the right choice for
     progress/completion delivery (Temporal owns the lifecycle), but means the
     owner receives two notification paths: Hermes for conversational replies,
     workflow service for durable flow progress. Confirm this dual-path UX
     is acceptable during M5 rollback testing.
  2. **Workflow ID includes a timestamp and UUID.** The format
     `owner-refresh-and-brief:{subject}:{timestamp}:{uuid}` prevents collisions
     but doesn't deduplicate rapid re-triggers. For the proof phase this is
     fine; for production, consider idempotency keys or Temporal's built-in
     workflow-ID-based dedup.
  3. **`@temporalio/*` packages are production dependencies.** Three packages
     (`client`, `worker`, `workflow`) plus their transitive deps (gRPC, protobuf)
     are now in the dependency tree. `@rollup/rollup-win32-x64-msvc` in
     `optionalDependencies` is a platform-specific build artifact for the
     Windows dev environment — confirm it doesn't affect the Linux proof host
     install.
  4. **Config is reloaded per activity execution.** `loadWorkflowConfig` reads
     the JSON file on every sync/brief/message call. Same pattern as M2/M3
     services — fine for proof, consider caching for production latency.
- Security observations:
  - `TELEGRAM_BOT_TOKEN` is passed to the workflow service via the systemd
    `EnvironmentFile` directive, not as a CLI argument or hardcoded value.
    This is correct — the token never appears in process listings.
  - the workflow service validates its own response through
    `parseRefreshAndBriefStartResponse` before returning it to callers. The
    broker also validates the response through the same parser. Double
    validation at both boundaries is defensive and correct.
  - the `postTelegramMessage` function validates the Telegram API response
    (`response.ok` and `payload.ok === true`) before considering delivery
    successful. A failed Telegram send will cause the activity to throw,
    which Temporal will retry up to 3 times.
  - Temporal dev server binds to `127.0.0.1:7233` (localhost only) and the
    UI to `127.0.0.1:8233`. Neither is externally accessible. The gRPC
    port has no authentication in dev mode, which is acceptable for
    same-host proof but would need mTLS for multi-host deployment.
- Required follow-up:
  - proceed to M5 (rollback drill — stop proof host services, restart
    hardened OpenClaw host, verify owner delivery path, then restore)

### R030 - WP-032 full packet review (M5 closure + acceptance) (2026-03-31T19:30:00Z)

- Packet: `WP-032`
- Reviewer: `Claude Code`
- Review type: full packet acceptance review (all milestones)
- Outcome: `approve`
- Key findings:

  **M5 rollback drill is proven.** The full rollback cycle was exercised live:
  Hermes proof host stopped → hardened OpenClaw host restarted → `proof-owner`
  passed smoke (after gateway startup grace) → real owner Telegram delivery
  succeeded (`Message ID: 264`) → rollback host stopped → Hermes restored →
  durable `owner refresh-and-brief` re-proven via `shopify_sync_client.py
  --wait`. This is the complete cycle that D015 and the rollback plan required.

  **Operator automation is hardened.** The `stop-services.sh` and
  `start-services.sh` scripts handle the systemd exit-code-143 issue
  (`reset-failed` on both stop and start paths), and the service ordering is
  correct: stop is reverse-dependency (workflow-service first, hermes-gateway
  last), start is dependency-forward (shopify-domain first, hermes-gateway
  last). The startup grace lesson (OpenClaw gateway needs time to bind before
  smoke) is documented in the rollback runbook.

  **All 14 acceptance criteria are satisfied.** Verified against the evidence:

  1. `[x]` Dedicated proof host provisioned — `hermes-proof-wp032` on
     DigitalOcean, documented in `hermes-proof-host.md`.
  2. `[x]` Hermes deployed as owner runtime — `hermes-gateway.service` running,
     live Telegram inbound/outbound proven at `2026-03-31 02:11`.
  3. `[x]` OpenClaw frozen as rollback — no feature changes, rollback host
     intact, rollback proven in M5 drill.
  4. `[x]` Hardened OpenClaw host stoppable/restartable — proven live in M5
     with documented `stop-services.ps1`/`start-services.ps1` for both hosts.
  5. `[x]` Policy mediation — `policy-broker.service` on `:8788`, allow/deny/
     pending decisions, structured JSONL audit trail.
  6. `[x]` Runtime-neutral typed contracts — `shared/contracts/` with
     `shopify-status.ts`, `policy-broker.ts`, `refresh-and-brief.ts`. No
     Hermes or OpenClaw imports.
  7. `[x]` TS/Python boundary — localhost HTTP JSON with Python clients calling
     TypeScript services. No business logic ported.
  8. `[x]` Resource headroom measured — 4 vCPU, ~7.4 GiB RAM, ~153 GiB disk.
     Temporal dev server justified against measurement.
  9. `[x]` Temporal runs without destabilizing rollback — separate hosts per
     D015, Temporal on proof host only.
  10. `[x]` `owner refresh-and-brief` end-to-end — full chain proven with real
      workflow ID/run ID, sync, brief, and Telegram completion delivery.
  11. `[x]` Real owner store data — `cleveruseful.myshopify.com`, not mocked.
  12. `[x]` Deployment and rollback documented — `hermes-proof-host.md` covers
      the full provisioning chain, service surface, M5 drill, and operator
      notes.
  13. `[x]` No Shopify distribution work — WP-029/WP-030 remain paused.

  **Root constraint honored throughout.** The runtime surface (Hermes) never
  owns final authority for durable or side-effectful work. The sync/brief/
  notification lifecycle is owned by Temporal. Policy mediation gates every
  tool call. Business logic lives in the existing TypeScript domain code, not
  in Python rewrites. Zero duplicated business logic across runtimes.

  **The packet delivered what it hypothesized.** The composite architecture
  is not just a cleaner diagram — it's a running product on a cloud host that
  the owner can use daily through Telegram, with durable execution, policy
  mediation, structured audit, and a proven rollback path.

- Packet-level observations:
  1. **Execution velocity was exceptional.** Six milestones (M0–M5) completed
     in a single session, each building on the previous with clear evidence
     gates. The sub-milestone structure from R024 was the right call — it made
     partial progress visible and enabled fail-fast at each layer.
  2. **Deployment lessons were captured immediately.** The broker restart
     requirement (M4), the systemd exit-code-143 fix (M5), and the gateway
     startup grace (M5) were all discovered during live proof and codified in
     automation, not left as tribal knowledge.
  3. **The repo structure physically enforces the architecture.** `runtime/
     hermes/`, `runtime/openclaw/`, `services/`, `shared/contracts/` — each
     directory has a README that defines scope, non-scope, and the
     directionality rule (adapters call services, not the reverse).
  4. **Five systemd services on one host.** `hermes-gateway`, `shopify-domain`,
     `policy-broker`, `temporal-dev`, `workflow-service` — all localhost-bound,
     all running as the `hermes` user. For the proof phase this is correct.
     Future packets should evaluate whether the service count warrants
     containerization or a process supervisor.

- Items for the next packet (not blockers for WP-032 close-out):
  1. **Wire Hermes tool calls through the broker natively.** The proof used
     standalone Python clients. The next step is a Hermes plugin that routes
     tool calls through the policy broker as part of normal conversation flow.
  2. **Cron-triggered `refresh-and-brief`.** The proof flow is manual-trigger
     only. The daily owner brief should be a Temporal schedule.
  3. **Audit retention and rotation.** JSONL files grow unbounded. Add a
     retention/cleanup mechanism.
  4. **Temporal dev server → production mode.** `start-dev` with SQLite is
     fine for proof; production needs a persistent backing store and proper
     retention.
  5. **Host fingerprint pinning.** SSH `StrictHostKeyChecking=accept-new`
     should be tightened now that the host is stable.

- Required follow-up:
  - owner close-out approval to move WP-032 to `done` and archive

### R031 - WP-032 close-out acceptance (2026-03-31T19:34:39Z)

- Packet: `WP-032`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R030` packet review and the live evidence for all six
    milestones (`M0`-`M5`)
  - the composite runtime proof is accepted as the new owner-first mainline:
    Hermes surface, brokered trust boundary, Temporal durable flow, and proven
    rollback to the frozen OpenClaw baseline
  - no additional follow-up is required to close `WP-032`; next work moves to
    a new packet rather than extending this one
- Required follow-up:
  - none

### R032 - WP-033 Hermes brokered Shopify integration review (2026-03-31T23:58:00Z)

- Packet: `WP-033`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - **M0** (`shopify_status`): Plugin module at `runtime/hermes/plugins/shopify_broker/`
    registers the tool via Hermes' plugin API. Handler calls the broker at
    `:8788/v1/policy/execute` with `operation=shopify.status`, same payload shape
    as the existing Python reference clients. `build_actor()` derives `runtime`,
    `channel`, `subject`, and `sessionId` from env vars / conversation context,
    matching the contract the broker expects. Live owner-chat proof confirmed
    the tool fires and returns store status in Telegram without SSH-script
    invocation.
  - **M1** (`shopify_sync`): Uses identical adapter pattern with
    `operation=shopify.syncNow`. On `pending` response, returns a
    user-facing acknowledgment instructing the owner to wait for Telegram
    delivery. Workflow ID and run ID are not exposed to the LLM or the owner —
    test explicitly asserts this. Deny paths return graceful messages, not raw
    errors.
  - **M2** (Temporal Schedule): `install-refresh-schedule.sh` creates a Temporal
    Schedule using `ownerRefreshAndBriefWorkflow` as the workflow type, same task
    queue as WP-032. Reads timezone from `shopify-assistant.config.json` (the same
    config file the OpenClaw plugin uses), with fallback to `America/Toronto`.
    One-minute proof schedule fired and was confirmed before installing the
    daily cron. Parallel `.ps1` runner copies the script to the remote host and
    passes env vars over SSH.
  - **M3** (persona + error polish): `SOUL.owner-template.md` explicitly instructs
    the LLM to call `shopify_status` or `shopify_sync` for store questions, to
    wait for Telegram delivery after sync submission, and to say plainly when a
    capability is not yet wired. `config.owner-template.yaml` restricts the
    Telegram platform toolset to `clarify`, `shopify`, and `tts` — blocking
    non-brokered tools from the owner-facing surface.
  - **Zero business logic in Python**: `broker_tools.py` imports only stdlib
    (`urllib.request`, `json`, `pathlib`, `os`). All Shopify domain logic
    remains in the TypeScript plugin services. Rollback is clean: remove the
    plugin directory and restart Hermes.
  - **Audit trail intact**: Every tool call hits the broker at `:8788`, which
    writes to its JSONL audit log — same as the existing Python CLI clients.
  - Unit tests (6 tests): `test_build_actor_uses_default_subject_and_session`,
    `test_execute_policy_operation_posts_expected_payload`,
    `test_render_status_result_returns_text_for_allow`,
    `test_render_sync_result_hides_workflow_ids`,
    `test_render_status_result_denies_gracefully`,
    `test_render_sync_result_denies_gracefully`. All mock the broker responses
    and assert the correct payload shape, actor metadata, and user-message
    content. Deny-path tests confirm no raw error text leaks into user-facing
    output.
  - `audit_repo.py` and `check_packet_scope.py` both pass cleanly.
- Required follow-up:
  - none

### R033 - WP-033 close-out acceptance (2026-04-01T00:36:47Z)

- Packet: `WP-033`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R032` review outcome and the live proof that Ownerbot
    now uses brokered Shopify tools during normal Telegram conversation
  - the packet is accepted as the completion of the "native Hermes tool path"
    follow-up identified at the end of `WP-032`
  - the remaining product gap is capability breadth, not runtime wiring:
    `shopify_status` and `shopify_sync` are now native, while broader reads
    such as products/orders/customers remain future packet work
- Required follow-up:
  - none

### R034 - WP-034 brokered Shopify read expansion review (2026-04-01T02:20:00Z)

- Packet: `WP-034`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:

  **All 15 acceptance criteria are satisfied.** Verified against code review
  and local test execution (18 TypeScript tests, 10 Python tests — all pass).

  **Contracts (M0/M2):** `shared/contracts/shopify-products.ts` and
  `shared/contracts/shopify-orders.ts` follow the established
  `ParseSuccess<T> | ParseFailure` pattern exactly. Both enforce `MAX_FIRST = 25`
  (tightened from the packet's original `max 50` per Codex's scope-tightening
  note). Products contract validates each `ShopifyProductSummary` field
  individually. Orders contract validates `ShopifyOrderSummary` with
  `customerFirstName` as optional — correct for PII minimization. Both
  contracts export request parsers with sensible defaults (`first: 10`,
  orders `status: "any"`).

  **Domain service (M0/M2):** `services/domain-shopify/http-server.ts` adds
  two new endpoints (`/v1/shopify/products`, `/v1/shopify/orders`) with clean
  GraphQL queries. Products query uses `variantsCount { count }` (aggregate,
  not full variant list) and `priceRangeV2` for display pricing. Orders query
  requests only `customer { firstName }` — no last name, email, phone, or
  address touches the wire. Both use `displayFulfillmentStatus` (Shopify's
  user-facing string) instead of raw enums. The `formatEnumLabel()` helper
  converts `SNAKE_CASE` to `Title Case` for Telegram readability.
  `parseDomainConfig()` extracts config-loading into a shared function,
  reducing duplication between the three executor functions.

  Both executors self-validate by running their output through the contract's
  `parseShopifyXxxResponse()` before returning — this is a defense-in-depth
  pattern that catches field-shape drift between the GraphQL response mapping
  and the contract. The `ShopifyClient` is properly closed in `finally` blocks.

  **Policy broker (M1/M2):** `services/policy-broker/http-server.ts` adds
  `callShopifyProducts()` and `callShopifyOrders()` following the identical
  pattern as `callShopifyStatus()`. The `executePolicyRequest()` routing adds
  two `if` branches for the new operations. Deny-by-default for unknown
  operations is unchanged. The `policy-broker.ts` contract adds four new
  thin parse helpers (`parsePolicyBrokerShopifyProductsInput/Result`,
  `parsePolicyBrokerShopifyOrdersInput/Result`) that delegate to the domain
  contracts — no duplicated validation logic.

  **Hermes plugin (M1/M2):** `broker_tools.py` adds `shopify_products_handler`
  and `shopify_orders_handler` with the same `execute_policy_operation()` call
  pattern. The products handler maps the LLM's `limit` parameter to the
  contract's `first` field and passes the optional `query` string. The orders
  handler validates the `status` enum before including it. Both render
  functions follow the same `allow -> extract text, deny -> graceful message`
  pattern. Tool registrations include proper OpenAI-format schemas with
  `minimum`/`maximum` constraints on `limit` and `enum` on `status`.
  `plugin.yaml` lists all four tools.

  **SOUL template (M3):** `SOUL.owner-template.md` replaces the "capability
  not wired yet" catch-all with specific tool-use instructions for
  `shopify_products` and `shopify_orders`. The remaining "not wired yet"
  line correctly narrows to "customers or other store data" — accurate
  scope boundary.

  **PII safety:** Orders GraphQL query requests only `customer { firstName }`.
  The `customerFirstName` field is optional in the contract and conditionally
  included only when non-empty. No last name, email, phone, address, or
  customer ID in any response shape. This matches the `snapshots.ts` no-PII
  rule.

  **Test coverage is solid:**
  - 3 contract tests for products (default limit, out-of-range rejection,
    valid response parsing)
  - 3 contract tests for orders (default shape, invalid status rejection,
    valid response parsing)
  - 7 HTTP server tests for domain service (healthz, status, products valid/
    invalid, orders valid/invalid, bad body rejection)
  - 5 broker tests (status allow + audit, products allow, orders allow,
    pending write path, invalid body rejection)
  - 10 Python tests covering actor building, policy operation payload shape,
    all four render functions for allow and deny paths, and workflow ID
    suppression

  **Config deployment:** `configure-owner-runtime.ps1` adds the two new
  operations to the generated `policy-broker.config.json` with the same
  `allow` decision, channel restriction, and subject restriction as
  `shopify.status`. Placement is correct (between `shopify.status` and
  `shopify.syncNow`).

  **Live proof evidence:** Codex reports gateway logs showing tool invocations
  at `2026-04-01T02:03:45Z` (`shopify_products`) and `2026-04-01T02:04:09Z`
  (`shopify_orders`) during live Telegram conversation with the owner. All
  three service layers (domain, broker, Hermes) were proven on the proof host
  at `142.93.157.121`.

  **Architectural validation:** This packet proves the marginal-cost
  hypothesis from the packet draft — adding a new brokered read operation
  is a bounded, mechanical exercise: one contract, one domain endpoint, one
  broker handler, one Python tool, one SOUL line, one config entry. No new
  infrastructure, no new services, no new ports. The pattern scales.

- Observations:
  1. The `buildOrdersQuery()` function in the domain service calls itself
     twice on line 372 (`buildOrdersQuery(args.status)` appears in both the
     condition and the spread). This is harmless (pure function, same input)
     but slightly wasteful — a `const q = buildOrdersQuery(...)` binding
     would be cleaner. Not a blocker.
  2. The `formatProductPrice()` type annotation uses a complex conditional
     type extraction that is hard to read. A simple `(node: { priceRangeV2?: ... })`
     parameter type would be clearer. Not a blocker.
  3. The `__pycache__` directories from the Python test run should be
     `.gitignore`d if they aren't already. Minor hygiene.

- Required follow-up:
  - owner close-out approval to move WP-034 to `done` and archive

### R035 - WP-034 close-out acceptance (2026-04-01T14:17:23Z)

- Packet: `WP-034`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R034` review outcome and approved packet close-out
  - the owner-facing Hermes runtime now supports native brokered Shopify reads
    for products and orders in normal Telegram conversation
  - the next gap is capability breadth beyond products/orders, not the
    underlying brokered read architecture
- Required follow-up:
  - none

### R036 - WP-035 agentic surface upgrade review (2026-04-02T02:50:00Z)

- Packet: `WP-035`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - `WP-035` is correctly marked `review-requested` in `.handoff/CURRENT.md`, and
    the late packet notes document completion of the remaining Telegram proof gate.
  - The late behavioral fix in `4d42b90` is substantive and correctly scoped:
    `runtime/hermes/SOUL.owner-template.md` now requires fresh brokered reads
    before product/catalog opinions and requires a fresh order-aware read in the
    same turn before making buying-pattern commentary.
  - The same SOUL update explicitly blocks stale-memory-only catalog opinions and
    blocks product-only evidence from being used to infer order behavior.
  - The two companion commits are documentation-state updates only:
    `cfe48a5` records program direction (`D017` + backlog sequencing), and
    `2aeba34` marks packet status / reviewer-facing evidence in `CURRENT.md`.
  - No executable write-path expansion appears in the late commits, and no new
    Shopify mutation/scope changes are introduced by those changes.
  - Acceptance review is approved on repo evidence plus packet-recorded proof notes;
    no blocking trust-boundary regressions were found in this pass.
- Observations:
  - Fresh-read enforcement for catalog opinions is primarily SOUL/prompt policy
    enforcement (not a hard runtime guard), so this area should stay under focused
    regression attention in follow-on packets.
  - `cfe48a5` expands future program planning docs; this review approves `WP-035`
    implementation/acceptance status, not automatic acceptance of future packets.
- Required follow-up:
  - owner close-out approval to move `WP-035` to `done` and archive
  - continue SOUL quality/routing hardening in `WP-036` per `D017`

### R037 - WP-035 close-out acceptance (2026-04-02T02:02:48Z)

- Packet: `WP-035`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R036` review outcome and approved packet close-out
  - the owner-facing Hermes runtime now has a proven operator-style read surface
    built on brokered attention, order drill-down, inventory lookup, and broad
    cross-store search
  - the final late guardrail for catalog-opinion prompts now requires fresh
    brokered reads before commentary, reducing the stale-memory failure mode
  - the next product gap is continuity, voice, and proactive follow-through,
    which is already sequenced into `WP-036` by `D017`
- Required follow-up:
  - none

### R038 - WP-036 operator voice and continuity review (2026-04-02T13:03:59Z)

- Packet: `WP-036`
- Reviewer: `OpenCode`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - operator voice and graceful capability-gap redirects are clearly encoded in
    `runtime/hermes/SOUL.owner-template.md`, including the final
    brief-context-first routing rules for "that issue" style follow-ups
  - brief continuity is implemented in `extensions/shopify-assistant/src/brief.ts`
    via persisted `brief-latest.json` summaries and continuity-line rendering
  - the brief-to-chat seam is wired end to end through the new typed
    `shopify.briefContext` contract, domain endpoint, broker operation, and
    Hermes tool exposure
  - local validation was rerun and passed: `vitest` (`24/24`), Hermes Python
    tests (`27`), `audit_repo.py`, and `check_packet_scope.py`
  - packet evidence supports Codex's `6/7` scenario tally, which exceeds the
    packet threshold of `>=5/7`
- Required follow-up:
  - keep broad-session continuity feel under follow-on surface work in
    `WP-037` / `WP-038`
  - add stronger eval fixtures or transcript-based checks for
    `briefContext -> fresh read` follow-up behavior when that work is revisited

### R039 - WP-036 close-out acceptance (2026-04-02T13:04:30Z)

- Packet: `WP-036`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R038` review outcome and approved packet close-out
  - the owner-facing Hermes runtime now has a proactive brief, cross-day
    continuity in the brief itself, and a brokered brief-to-chat handoff for
    follow-up questions about recent flagged issues
  - the remaining product gap is broader cross-session continuity feel, which
    is accepted as follow-on work rather than a close-out blocker for this packet
- Required follow-up:
  - none

### R040 - WP-037 broad read-surface expansion review (2026-04-02T16:00:40Z)

- Packet: `WP-037`
- Reviewer: `OpenCode`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - `WP-037` closed the remaining broad read-surface gaps with three coherent
    brokered capability families: `shopify.metrics`, `shopify.changes`, and
    `shopify.get`
  - the `M0` routing gate passed at `11/12 = 91.7%`, which satisfied the
    packet's sequencing rule that routing quality had to be proven before more
    surface breadth was added
  - live proof notes and Telegram traces now account for all seven `M4`
    scenario categories, with the five packet-final prompts plus two still-valid
    live proofs carried forward from the current surface
  - local validation passed on the final implementation state: focused Vitest
    suites, Hermes Python tests, `audit_repo.py`, and `check_packet_scope.py`
  - the remaining softness is synthesis/tone polish rather than a routing,
    capability-family, or trust-boundary defect
- Required follow-up:
  - continue response-shaping and broader "agentic feel" work in `WP-038`
  - keep transcript-based routing and tone regressions under focused review as
    the Hermes surface expands further

### R041 - WP-037 close-out acceptance (2026-04-02T16:05:17Z)

- Packet: `WP-037`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner approved close-out after the `M4` scenario-accounting clarification
    removed the final evidence-format gap
  - Ownerbot can now answer materially broader store questions with brokered
    metrics, changes, and single-entity detail paths while preserving the
    existing read-only trust boundary
  - the next priority shifts from read-surface breadth to tiered runtime power
    and broader research capability, which is already queued as `WP-038`
- Required follow-up:
  - none

### R042 - WP-039 packet approval review (2026-04-04T10:28:00Z)

- Packet: `WP-039`
- Reviewer: `Claude Code`
- Review type: packet approval review (pre-implementation)
- Outcome: `approve`
- Key findings:
  - **Correct problem framing.** The packet correctly identifies that the gap is
    surface feel (open-ended, runtime-native, operator behavior), not capability
    count or architecture missingness. Research 45 makes this case clearly:
    "open-ended at the surface, personalized through use, durable through routine."
  - **Aligned with D020-D024.** Parity classification is explicit (Hermes-first
    implementation with parity preparation for WP-042), runtime-native sourcing
    is first priority, and vision-first framing is preserved throughout.
  - **Concrete eval set.** M0 requires a stored 12-prompt eval set with explicit
    distribution across operational, support, product, competitor, strategic, and
    vague prompts. This makes "less tool-shaped" testable rather than aspirational.
  - **Version assumptions stated.** M1 records Hermes v0.6.0/v2026.3.30 and
    OpenClaw v2026.4.2 as assumptions to verify against official changelogs.
    This prevents designing around stale runtime snapshots (per D021).
  - **Appropriate scope constraint.** Broad write authority is explicitly out of
    scope. The read/investigate plane is the right first expansion before
    authority-gated action loops (WP-041) or routine formation (WP-040).
  - **Test expectations clear.** Routing behavior tests for broad prompts and
    regression tests for existing brokered tool paths are explicitly required.
  - **Rollback strengthened.** Rollback now includes "restore prior Hermes
    SOUL/persona/runtime config if the new operator behavior regresses."
- Observations:
  - The packet correctly positions itself as surface-first, not architecture-first.
  - M1's requirement to verify version assumptions against official changelogs is
    important — it prevents the repo from designing around stale runtime snapshots.
  - The parity classification ("Hermes-first implementation with explicit parity
    preparation for WP-042") is the right framing: defer full parity without
    ignoring it.
- Required follow-up:
  - Codex may begin M0 (Surface Contract And Eval Set) as driver
  - Next checkpoint is M0 completion, which produces `.handoff/wp-039-eval-prompts.md`

### R043 - WP-039 M1 capability sourcing review (2026-04-04T19:55:00Z)

- Packet: `WP-039`
- Reviewer: `Claude Code`
- Review type: milestone review (M1)
- Outcome: `approve`
- Key findings:
  - **Version verification correct.** Hermes assumption was stale (v0.6.0/v2026.3.30
    → v2026.4.3, released 2026-04-03). OpenClaw assumption still holds (v2026.4.2).
    The sourcing note correctly updates the Hermes version from official GitHub
    releases.
  - **Sourcing matrix well-structured.** Surface-oriented matrix correctly classifies:
    runtime-native in both (web, browser, scheduled briefs), official ecosystem
    (Skills Hub, ClawHub), OpenClaw stronger (Task Flow, Lobster), and still
    custom (merchant-specific routines, authority policy, Shopify semantics).
  - **M1 verdict supports packet hypothesis.** The conclusion — "WP-039 does not
    need another custom capability layer to feel broader" — directly supports
    D022/D024 and the packet's core assumption that the gap is capability
    exposure, not capability absence.
  - **Sources are official and correctly cited.** All sources are official
    (GitHub releases, Hermes docs, OpenClaw docs). No anecdotal sources used
    for capability claims. Matches D021/D022 requirements.
  - **M2 direction is clear.** The sourcing note correctly recommends leaning
    on native web, browser, skills, memory, session_search, cronjob, and MCP
    before adding new custom helpers.
- Observations:
  - Hermes v2026.4.3 changelog should be scanned for breaking changes during M2
    deployment — the sourcing note identifies the new version but doesn't
    summarize what changed.
  - The sourcing matrix could link to specific docs sections for M2
    implementation convenience — minor enhancement, not blocking.
- Required follow-up:
  - Proceed to M2 (First Open-Ended Surface Upgrade)
  - Verify Hermes v2026.4.3 changelog for any deprecations or config changes
    affecting the proof host

### R044 - WP-040 OpenClaw operator surface catch-up review (2026-04-05T19:25:00Z)

- Packet: `WP-040`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - the packet correctly proves the `D020` dual-runtime doctrine on a real
    owner-facing surface: OpenClaw is now a live owner runtime, not a
    rollback-only environment
  - the major runtime catch-up work was configuration and surface exposure, not
    new architecture: latest-stable OpenClaw, OpenAI-compatible `glm-5:cloud`,
    Telegram plugin allowlisting, token-file sync, and single-poller ownership
  - runtime-native and official ecosystem sourcing is documented in
    `.handoff/wp-040-capability-sourcing.md` and supports the packet hypothesis
    that OpenClaw already has the needed native substrate
  - real `M3` dogfood evidence was captured on the live owner surface and
    recorded honestly: `What should I care about today?` is near the intended
    operator path, while `Anything weird going on in the store right now?`,
    `What admin stuff should I handle today?`, and the vague `Handle this`
    prompt still expose product-surface gaps in routing feel, latency, repeated
    `shopify.query` dependence, and missing admin/operator breadth
  - the parity-gap map in `.handoff/wp-040-parity-gap-map.md` cleanly separates
    closed config/adapter gaps, open plugin/adaptor surface gaps, missing
    business/admin capability breadth, and runtime-native product differences
  - non-blocking quality issues are correctly deferred in `.handoff/QUALITY.md`
    (`Q003`, `Q004`) instead of hijacking the packet
  - harness verification is now explicit in packet notes and passes:
    `python scripts/audit_repo.py .` and `python scripts/check_packet_scope.py .`
- Required follow-up:
  - owner close-out approval to move `WP-040` to `done` and archive
  - draft `WP-041` as broader business/admin operator capability expansion,
    using the `WP-040` parity-gap map as the sequencing input

### R045 - WP-040 close-out acceptance (2026-04-05T20:05:00Z)

- Packet: `WP-040`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R044` review outcome and approved packet close-out
  - OpenClaw is now accepted as a real owner-facing runtime rather than a
    rollback-only environment
  - the parity-gap map correctly shows that the next mainline gap is broader
    business/admin capability breadth, not more OpenClaw bootstrap work
  - deferred quality issues remain in `.handoff/QUALITY.md` and do not block
    mainline product expansion
- Required follow-up:
  - draft and approve `WP-041` for broader business/admin operator capability
    expansion

### R046 - WP-041 business/admin capability expansion review (2026-04-06T01:05:00Z)

- Packet: `WP-041`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - the packet achieves its main product goal: OpenClaw is no longer limited to
    a Shopify-centric owner surface because inbox triage, grounded email reads,
    calendar agenda review, and meeting prep are now first-class plugin tools
    on the live owner runtime
  - the important architectural correction is sound: first-class plugin tools
    were the right fix over `exec` allowlists plus skill prose because the
    agent can now discover and select the Google Workspace lane through its
    normal tool surface
  - tool registration in `extensions/shopify-assistant/index.ts` uses the
    correct OpenClaw execute signature and matches the existing plugin pattern
  - `extensions/shopify-assistant/src/admin-tools.ts` is defensive and keeps the
    packet's read/prepare trust boundary intact through explicit validation,
    bounded inputs, and narrow wrapper-backed operations
  - focused tests pass and now include explicit wrapper-path resolution
    coverage for both the default bin-dir fallback and the environment override
  - live packet evidence in `.handoff/CURRENT.md` supports the claim that the
    new slice materially improves real admin/business prompt classes while the
    remaining thinness is now correctly concentrated in bookkeeping/finance
    breadth rather than Gmail/Calendar discoverability
- Required follow-up:
  - owner close-out approval to move `WP-041` to `done` and archive

### R047 - WP-041 close-out acceptance (2026-04-06T01:43:29Z)

- Packet: `WP-041`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R046` review outcome and approved packet close-out
  - OpenClaw now has a real first-class admin lane for inbox triage, grounded
    email reads, calendar agenda review, and meeting prep on the live owner
    surface
  - the next mainline gap is broader finance/bookkeeping prep capability, not
    more Gmail/Calendar substrate work and not a premature jump to routines
- Required follow-up:
  - draft `WP-042` around finance/bookkeeping operator capability expansion

### R048 - WP-042 finance/bookkeeping capability expansion review (2026-04-06T03:01:02Z)

- Packet: `WP-042`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - the packet follows the intended doctrine shape: a thin repo-owned finance
    extension over official Shopify order-financial data, instead of jumping
    prematurely into external accounting integrations
  - `operator.financePrep` and `operator.financeFollowups` are first-class
    plugin tools on the OpenClaw owner surface, stay inside the
    read/investigate/prepare boundary, and explicitly state current unknowns
    around payouts, disputes, processor fees, and external ledgers
  - live `M3` evidence shows the new finance lane is genuinely discoverable
    from broad natural prompts, not only from direct tool invocation:
    bookkeeping prep now routes into the finance lane and finance follow-up
    prompts route cleanly and quickly
  - the remaining thinness is correctly identified as the next product gap:
    richer document / spreadsheet / review-packet context for bookkeeper prep,
    not another narrow finance-specific wrapper
  - the one non-blocking test-gap concern from review was addressed by expanding
    `extensions/shopify-assistant/src/finance-tools.test.ts` to cover
    empty-surface fallback behavior, boundary fallback, and safe error handling
- Required follow-up:
  - owner close-out approval to move `WP-042` to `done` and archive

### R049 - WP-042 close-out acceptance (2026-04-06T03:02:42Z)

- Packet: `WP-042`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R048` review outcome and approved packet close-out
  - OpenClaw now has a real first-class finance-prep lane for bookkeeping and
    payout-review preparation on the live owner surface
  - the next mainline product gap is broader review-packet context around
    documents, spreadsheets, payout artifacts, and bookkeeper-facing prep,
    rather than more local finance-prompt tuning
- Required follow-up:
  - draft the next packet when the owner is ready to move into broader
    documents/spreadsheets/review-packet capability expansion

### R050 - WP-043 documents/spreadsheets/review-packet capability review (2026-04-06T04:45:00Z)

- Packet: `WP-043`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - the packet follows the intended doctrine shape: extend the already-proven
    OpenClaw Google Workspace lane with thin read-only Drive / Docs / Sheets
    wrappers instead of widening into MCP servers, gateways, or broad custom
    document infrastructure
  - `operator.reviewArtifactSearch`, `operator.reviewDocumentRead`,
    `operator.reviewSheetRead`, and `operator.reviewPacketPrep` are first-class
    plugin tools on the OpenClaw owner surface and keep the packet inside the
    read/investigate/prepare boundary
  - live `M3` evidence shows broad review-prep prompts now reach the right lane
    and materially improve bookkeeper-review, payout-review, and supplier-review
    preparation compared with the pre-`WP-043` surface
  - the remaining thinness is correctly classified as a non-blocking quality
    and relevance issue: answers can still be verbose or generic when the
    connected workspace content is real but not strongly merchant-specific
  - the targeted plugin test suite was rerun after the packet write-up and
    passes: `65 passed` across `index.test.ts`, `admin-tools.test.ts`,
    `finance-tools.test.ts`, and `review-tools.test.ts`
- Required follow-up:
  - owner close-out approval to move `WP-043` to `done` and archive

### R051 - WP-043 close-out acceptance (2026-04-06T06:05:00Z)

- Packet: `WP-043`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted the `R050` review outcome and approved packet close-out
  - OpenClaw now has a real first-class review-packet preparation lane backed
    by Google Workspace artifact search, document reads, sheet reads, and
    packet prep on the live owner surface
  - the next mainline product gap is merchant-specific relevance and emergent
    routines across the broader operator surface, not another documents/sheets
    substrate packet
- Required follow-up:
  - draft `WP-044` around merchant-specific memory and emergent routines

### R052 - WP-044 merchant-specific memory and emergent routines packet review (2026-04-06T07:30:00Z)

- Packet: `WP-044`
- Reviewer: `Claude Code`
- Review type: packet draft review (pre-implementation)
- Outcome: `conditionally approve for owner refinement`
- Key findings:
  - the packet correctly targets the next mainline gap identified in WP-043's M4
    decision: merchant-specific relevance across repeated work, not more substrate
    expansion
  - sequencing is sound: WP-041/042/043 proved breadth (admin, finance, review-packet),
    so the operator now has enough surface for memory/routines to compound
  - hypothesis is testable: "add thin merchant-specific memory → product feels less
    generic" with proper constraints (no broad action authority, prefer runtime-native)
  - vision alignment is strong: research doc `45` correctly defines the routine
    lifecycle (Observation → Suggestion → Confirmation → Durable Execution) and
    the packet explicitly excludes workflow-editor UX
  - runtime-agnostic doctrine is maintained: both Hermes and OpenClaw stay in view
  - the gap map from WP-043 is correctly interpreted and extended
  - M0/M1 need sharpening:
    - M0 should define specific eval scenarios for "feels like *my* operator"
    - M1 should name the concrete memory/session substrates to audit in each runtime
  - acceptance criteria are structural but don't define how to know personal
    relevance improved
  - the packet could explicitly connect research doc `45`'s routine lifecycle phases
    to M2/M3 scope
- Required follow-up:
  - owner should approve or refine the M0 leading candidates
  - owner should confirm whether Confirmation phase (merchant approval of suggested
    routine) is in or out of M2 scope
  - owner should confirm the memory scope (facts about merchant, interaction
    patterns, or both)
  - once clarified, packet is ready for Codex implementation

### R053 - WP-044 rereview after packet revision (2026-04-06T07:50:00Z)

- Packet: `WP-044`
- Reviewer: `Claude Code`
- Review type: packet draft review (post-revision)
- Outcome: `approve for owner consideration`
- Key findings:
  - the packet now addresses all major gaps from R052:
    - M0 has concrete cross-session eval prompts for "feels like my operator"
    - M0 prioritizes bookkeeping prep as primary slice, follow-ups as secondary
    - M1 names explicit substrates: OpenClaw memory/session/plugin config, Hermes memory/session APIs
    - M2 clearly limits scope to observation + suggestion + confirmation, excludes autonomous execution
    - memory scope is explicit: both facts/preferences AND interaction patterns
  - the first-slice hypothesis is sound: bookkeeping prep already proved capability
    in WP-042/043, so the remaining gap is personal relevance for that workflow
  - eval prompts now test memory across sessions, not just single-turn capability
  - scope boundary is explicit: no autonomous durable execution, no workflow-editor UX
  - runtime-agnostic doctrine maintained: M1 audits both runtimes
  - acceptance criteria now includes explicit cross-session prompt eval bar
- Minor considerations for M1/M2 investigation:
  - runtime-native memory may be session-scoped rather than cross-session persistent
  - explicit facts vs inferred patterns have different confirmation requirements
  - confirmation UX should stay conversational, not become a workflow approval UI
- Required follow-up:
  - owner approval to activate WP-044 for implementation
  - M1 substrate audit should explicitly check cross-session persistence capability

### R054 - WP-044 packet approval (2026-04-06T08:05:00Z)

- Packet: `WP-044`
- Reviewer: `Owner`
- Review type: packet approval / activation
- Outcome: `approve`
- Key findings:
  - owner accepted the sharpened `WP-044` draft after `R053`
  - the first proving target is bookkeeping review prep preferences, with
    recurring follow-up patterns as the secondary target
  - conversational confirmation is in scope for the first slice; workflow-style
    approval UX and autonomous durable execution remain out of scope
- Required follow-up:
  - move `WP-044` into implementation starting with `M0`

### R055 - WP-044 implementation review (2026-04-06T19:15:00Z)

- Packet: `WP-044`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - the packet achieves its primary hypothesis: the operator now anchors answers on
    confirmed merchant preferences for at least one repeated prep class (bookkeeping)
  - implementation is thin and correctly layered on workspace-native memory:
    - `operator.preferenceContext` reads confirmed preferences and observed patterns
      from managed `USER.md` block
    - `operator.preferenceConfirm` records conversational confirmation/rejection
    - `operator.reviewPacketPrep` composes preference context into bookkeeping prep
  - architecture correctly separates explicit facts/preferences from inferred patterns:
    - explicit preferences can be saved immediately after owner input
    - inferred patterns are surfaced as suggestions and only become durable after
      confirmation
  - rejected patterns are tracked to avoid re-surfacing the same unhelpful suggestion
  - live M3 evidence confirms the primary slice worked: answers now use language like
    "Based on your confirmed preference to start with outstanding issues"
  - remaining gap (broader follow-up/morning-priority prompts routing unevenly) is
    correctly identified as Q007, a runtime quality issue not a product-slice failure
  - tests pass: 68/68 across all plugin test files
  - harness checks pass: `audit_repo.py` and `check_packet_scope.py` both clean
  - non-blocking quality issue Q007 is correctly logged in `QUALITY.md`
- Required follow-up:
  - owner close-out approval to move `WP-044` to `done` and archive

### R056 - WP-044 owner close-out (2026-04-06T19:35:00Z)

- Packet: `WP-044`
- Reviewer: `Owner`
- Review type: close-out approval
- Outcome: `approve`
- Key findings:
  - owner accepted `WP-044` close-out after `R055`
  - the packet proved the first merchant-specific preference-memory slice on the
    live owner surface
  - the remaining generic runtime memory seam (`Q007`) should stay deferred and
    should not block moving to the next queued product packet
- Required follow-up:
  - archive `WP-044`
  - move the repo forward to the next queued packet draft

### R057 - WP-045 packet approval / activation (2026-04-06T20:45:00Z)

- Packet: `WP-045`
- Reviewer: `Owner`
- Review type: packet approval / activation
- Outcome: `approve`
- Key findings:
  - owner approved the strategic reset from narrow task packets to capability
    substrate coverage and tooling installation
  - planning should optimize for tool/substrate/data availability first, with
    task handling and evaluation following later
  - the packet should keep the broader entrepreneur framing rather than stop at
    store operations
- Required follow-up:
  - move `WP-045` into implementation starting with `M0`

### R058 - WP-045 M1 sourcing review (2026-04-06T22:30:00Z)

- Packet: `WP-045`
- Reviewer: `Claude Code`
- Review type: milestone review (`M1`)
- Outcome: `approve`
- Key findings:
  - the sourcing matrix is complete and covers all 15 entrepreneur capability families
    derived from research `39` through `46`
  - each family is audited with current status, substrate candidates, host winner,
    complexity, breadth unlock, and recommendation
  - the quick-win versus investment-install distinction is now explicit and usable
  - the chosen first install wave is sound:
    - `P1` follow-ups / tasks / reminders / open loops
    - `P2` founder strategy / market research / decision support
    - `P3` supplier coordination
  - the sourcing correctly applies the "best agent-native" rule rather than forcing
    OpenClaw-native choices
- Required follow-up:
  - tighten `M2` so `P1`, `P2`, and `P3` have concrete substrate composition before
    implementation starts

### R059 - WP-045 implementation review (2026-04-07T05:45:00Z)

- Packet: `WP-045`
- Reviewer: `Claude Code`
- Review type: implementation / acceptance review
- Outcome: `approve`
- Key findings:
  - `WP-045` successfully broadened the entrepreneur/operator capability base
    before returning to narrower packets
  - the first install wave is materially real on the active owner runtime:
    - `P1` durable follow-ups / open loops
    - `P3` supplier coordination
    - `P2` founder strategy / research via the installed web substrate
  - architecture choices are sound:
    - durable workspace-file persistence in `OPEN_LOOPS.md` and `SUPPLIERS.md`
    - capability composition from supplier context into the new follow-up lane
    - no redundant second web stack for founder research
  - acceptance criteria are met for the packet's main question:
    whether the installed capability base can be broadened materially before
    resuming narrower product packets
  - remaining issue `Q008` is correctly classified as a non-blocking
    discoverability/exposure gap for the founder-research lane, not a failure of
    the broader packet
- Required follow-up:
  - owner close-out approval for `WP-045`
  - keep `Q008` deferred unless the owner wants one bounded follow-on inside
    `WP-045`

### R060 - WP-045 close-out acceptance (2026-04-07T06:25:00Z)

- Packet: `WP-045`
- Reviewer: `Owner`
- Review type: close-out / acceptance disposition
- Outcome: `approve`
- Key findings:
  - owner accepted `WP-045` close-out after `R059`
  - the packet succeeded at its main job: the entrepreneur/operator capability
    base is materially broader before the roadmap returns to narrower packets
  - the founder-research discoverability seam remains correctly deferred as
    `Q008` rather than blocking close-out
- Required follow-up:
  - archive `WP-045`
  - advance the queue to the next packet draft
