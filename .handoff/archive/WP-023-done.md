# Current Work Packet

## Header

- Packet ID: `WP-023`
- Title: Approved Provisioning From Pending Onboarding Requests
- Status: done
- Gate: `research/29` Stage 4 — managed beta readiness: reduce operator
  mediation after OAuth while preserving the validated trust boundary
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional — isolated investigation of
  pending-state format, provisioning error patterns, or host-side approval
  script behavior if useful)
- Support scope: isolated investigation only; does not own the main code path
- Research/design support: `Claude Code`
- Created: `2026-03-10T22:00:00Z`
- Updated: `2026-03-10T20:17:43Z`

## Problem

WP-019 proved the Shopify OAuth onboarding flow and WP-022 stabilized the
hardened host as the production boundary. A merchant can now connect their
store via OAuth, and the onboarding service stores a verified pending token
on the hardened host. But the gap between "merchant completes OAuth" and
"tenant is running" is still 5+ manual operator steps:

1. SSH to the host or tunnel to check `/onboard/pending`
2. Collect delivery info from the merchant out-of-band (Telegram chat ID,
   bot token preference)
3. Assemble the full `provision.ps1 -Action create` command with all
   required flags (`-Tenant`, `-StoreDomain`, `-RemoteShopifyTokenPath`,
   `-DeliveryChannel`, `-DeliveryTo`, `-TelegramBotTokenFile`, etc.)
4. Run the create command and watch for failures
5. Run smoke check, send first ready-state message, archive the pending
   entry

Steps 1 and 3 are the worst: the operator must manually discover the pending
entry, then manually re-enter the store domain and token path that the
onboarding service already knows. Step 5 is three separate commands with no
durable record of success or failure.

For a small beta cohort this is tolerable. But each new merchant means the
operator must recall the exact CLI shape, paths, and sequencing — and any
failure is visible only as a terminal error with no durable record for later
investigation.

This is not a feature gap. It is an operator-experience and reliability gap
that grows linearly with onboarded merchants.

## Vision Link

- `research/28` Phase B (production learning loop): proving a real merchant
  value loop requires reliable, repeatable onboarding. Manual parameter
  assembly and invisible failures are production-loop friction.
- `research/29` Stage 4 (managed beta): "safe onboarding" and "reliable
  operator visibility" — the operator needs a clear queue, one-command
  approval, and durable outcome records.
- `docs/engineering/01-product-doctrine.md` §2 (production comes first):
  reducing operator mediation is production work that directly improves the
  onboarding-to-value path.
- `docs/engineering/01-product-doctrine.md` §5 (reliability is part of the
  product): durable success/failure state for each onboarding request is a
  reliability feature, not a nice-to-have.
- `docs/engineering/02-engineering-doctrine.md` §10 (make risks visible):
  provisioning failures should produce visible, durable records instead of
  disappearing into terminal scrollback.

## Hypothesis

If we enrich the pending onboarding request with prefilled provisioning
inputs and add an operator-approved provisioning path that executes
create/smoke/ready-state/archive as one flow with durable outcome recording,
we can:

- reduce the normal-case operator flow to: review pending request → supply
  delivery config → approve
- eliminate manual parameter re-entry for inputs the onboarding service
  already knows
- make provisioning success and failure visible and durable
- preserve the explicit operator approval boundary without adding autonomous
  provisioning authority to the onboarding service

## Thin-Slice Scope

### 1. Enrich Pending Onboarding Request

After OAuth succeeds, the onboarding service already stores `shopify-token.txt`
and `metadata.json` (containing `shop`, `scopes`, `createdAt`) under
`/srv/openclaw-onboarding/pending/<store>/`.

Extend `metadata.json` to also include provisioning-relevant fields that are
safely derivable from the OAuth flow:

```json
{
  "shop": "example.myshopify.com",
  "scopes": ["read_orders", "read_products", "read_inventory", "read_customers"],
  "createdAt": "2026-03-10T22:00:00.000Z",
  "suggestedTenant": "example-myshopify-com",
  "shopifyTokenPath": "/srv/openclaw-onboarding/pending/example-myshopify-com/shopify-token.txt",
  "status": "pending"
}
```

**What can be prefilled safely:**

- `shop` / `storeDomain` — already known from OAuth
- `suggestedTenant` — derived from the sanitized store domain (same
  `sanitizeStoreDir()` function already in `server.mjs`); the operator can
  override this at approval time if needed
- `shopifyTokenPath` — deterministic from the pending directory layout
- `status` — lifecycle state: `pending` → `approved` → `succeeded` | `failed`

**What cannot be prefilled from OAuth and remains operator-supplied:**

- `deliveryChannel` and `deliveryTo` — merchant-specific delivery
  preferences (e.g., Telegram chat ID) that the OAuth flow does not capture
- `telegramBotTokenFile` — which bot identity to assign; operator decision
- `timezone` — merchant preference; defaults to `America/New_York` if omitted
- `webhookSecretFile` / `webhookPublicUrl` — not applicable for all tenants
- `ollamaApiKeyFile` / `ollamaModelId` / `ollamaBaseUrl` — operator decision
- `hostPort` — auto-allocated by `tenant-create.sh` unless overridden

This is a small additive change to `server.mjs` (`storePendingToken`
function). No new endpoints, no new services. The enriched metadata makes
the pending request self-describing for the approval step.

### 2. Host-Side Approve Script

Add a new host-local script `ops/approve-onboarding.sh` that:

1. **Reads** the pending request metadata from the specified store directory.
   If the metadata predates WP-023 (missing `suggestedTenant`,
   `shopifyTokenPath`, or `status`), the script derives them at read time:
   `suggestedTenant` from `metadata.shop` or the directory name,
   `shopifyTokenPath` from `<request-dir>/shopify-token.txt`, and `status`
   defaults to `pending`. This keeps pre-WP-023 entries on the same approve
   path without bifurcating the operator flow.
2. **Validates** status and tenant-existence preconditions:
   - If `status` is `pending`: proceed normally.
   - If `status` is `failed`: check whether the tenant already exists on the
     host (e.g., `docker inspect <tenant>`). If the tenant exists, refuse
     retry and print a clear message directing the operator to
     inspect/remove the existing tenant or use the manual fallback flow. If
     the tenant does not exist, allow retry (the previous attempt failed
     before or during creation).
   - If `status` is `approved` or `succeeded`: refuse — the request is
     already in progress or completed.
   - In all cases, verify the token file exists.
3. **Accepts** operator-supplied delivery config as CLI flags (same flag
   conventions as `tenant-create.sh`):
   - `--store <store-dir>` (required — identifies the pending request)
   - `--delivery-channel <channel>` (optional)
   - `--delivery-to <recipient>` (optional)
   - `--telegram-bot-token-file <path>` (optional)
   - `--timezone <iana>` (optional)
   - `--tenant <name>` (optional — overrides `suggestedTenant`)
   - `--host-port <port>` (optional — overrides auto-allocation)
   - `--webhook-secret-file <path>` (optional)
   - `--webhook-public-url <url>` (optional)
   - `--ollama-api-key-file <path>` (optional)
   - `--ollama-model-id <id>` (optional)
   - `--ollama-base-url <url>` (optional)
4. **Updates** `metadata.json` status to `approved` with the resolved
   provisioning parameters and a timestamp
5. **Invokes** `tenant-create.sh` with the assembled arguments (token path
   from metadata, store domain from metadata, operator-supplied delivery
   config, auto-allocated or overridden port)
6. **Runs** `tenant-smoke.sh` against the new tenant
7. **Sends** a first ready-state message via `docker exec <tenant> openclaw
   message send --channel <channel> --target <to> --message "Your Shopify
   assistant is connected and ready."` (only if delivery config was provided).
   This step is **best-effort**: if it fails, the tenant is still running
   and healthy. See step 8 for how the outcome is recorded.
8. **On success** (tenant created and smoke passed): updates `metadata.json`
   status to `succeeded` with timestamp, tenant name, and host port. If the
   ready-state message failed, adds a `lastWarning` field with the message
   step, exit code, and stderr summary — but status remains `succeeded`
   because the tenant itself is healthy. Moves the request directory from
   `pending/` to `provisioned/`.
9. **On failure at create or smoke step**: updates `metadata.json` status to
   `failed` with timestamp, failed step name (`create` or `smoke`), exit
   code, and stderr summary. Records whether the tenant was created (so
   retry validation in step 2 can make the right decision). Leaves the
   request in `pending/` for operator investigation. Exits non-zero.
   Ready-state message failure does NOT trigger this path — see step 8.

The script does NOT:

- read from or interact with the onboarding service process
- create Docker containers directly — it delegates to `tenant-create.sh`
- bypass any existing provisioning logic or security baseline
- run without explicit operator invocation

**Trust boundary**: the script runs as `root` on the hardened host (same
privilege level as the existing `tenant-create.sh`). It reads the pending
token file from `/srv/openclaw-onboarding/pending/<store>/`, which is the
same path that `provision.ps1 -RemoteShopifyTokenPath` already reads. No
new privilege escalation.

### 3. Workstation-Side Approve Action

Add an `approve` action to `ops/provision.ps1` that:

1. Syncs the repo working tree (same as `create`/`update`)
2. Stages any operator-supplied local secret files to the host temp dir
   (same `Stage-SecretFile` pattern as `create`)
3. Invokes `ops/approve-onboarding.sh` on the host via SSH with the
   operator-supplied flags
4. Cleans up the host temp dir (same `try/finally` pattern as `create`)

Operator command shape:

```powershell
# Minimal — delivery config already on host or not needed yet
pwsh -NoProfile -File ops/provision.ps1 `
  -Action approve `
  -Store example-myshopify-com

# With delivery config
pwsh -NoProfile -File ops/provision.ps1 `
  -Action approve `
  -Store example-myshopify-com `
  -DeliveryChannel telegram `
  -DeliveryTo 8370336410 `
  -TelegramBotTokenFile C:\path\to\telegram-bot-token.txt
```

**Action-specific parameter validation in `provision.ps1`:**

- `-Store` — **required for `approve`**. Identifies the pending request
  directory name (same as the sanitized store domain in
  `/srv/openclaw-onboarding/pending/<store>/`). Not used by other actions.
- `-Tenant` — **optional override for `approve`**. If provided, overrides
  `suggestedTenant` from the metadata. For other actions (`create`,
  `update`, `smoke`, `remove`), `-Tenant` remains required as today.

The `approve` action must validate: `-Store` is required; `-Tenant` is
optional. This is the inverse of `create`/`update`/`remove` where `-Tenant`
is required and `-Store` does not apply. The script should enforce this
per-action, not rely on PowerShell parameter sets alone, so the operator
gets a clear error if they mix up the two selectors.

All other flags (`-DeliveryChannel`, `-DeliveryTo`,
`-TelegramBotTokenFile`, etc.) are optional overrides, consistent with the
existing `create` flag conventions.

### 4. Durable Outcome State

Each onboarding request has a lifecycle recorded in its `metadata.json`:

- **`pending`**: OAuth succeeded, token stored, awaiting operator approval.
  Set by the onboarding service at OAuth callback time. Pre-WP-023 entries
  without an explicit `status` field are treated as `pending`.
- **`approved`**: operator approved with delivery config. Set by
  `approve-onboarding.sh` before invoking `tenant-create.sh`. Records the
  resolved provisioning parameters.
- **`succeeded`**: tenant created and smoke passed. Set by
  `approve-onboarding.sh` after create + smoke succeed. If the ready-state
  message failed, a `lastWarning` field records the failure details but
  status remains `succeeded` (the tenant is healthy). The request directory
  is moved to `provisioned/`.
- **`failed`**: tenant creation or smoke failed. Set by
  `approve-onboarding.sh` when `tenant-create.sh` or `tenant-smoke.sh`
  exits non-zero. Records the failed step (`create` or `smoke`), exit code,
  stderr summary, and whether a tenant was created (`tenantCreated: true |
  false`). The request directory stays in `pending/` for investigation.
  Retry from `failed` is allowed only if no tenant exists on the host; if
  the tenant exists, the operator must inspect/remove it first or use the
  manual fallback.

The operator can inspect any request's outcome via:

```bash
cat /srv/openclaw-onboarding/pending/<store>/metadata.json
# or
cat /srv/openclaw-onboarding/provisioned/<store>/metadata.json
```

Or via the existing `/onboard/pending` endpoint (which reads from the
pending directory). A future packet could extend the listing endpoint to
also show provisioned/failed entries, but that is not required for WP-023.

### 5. Documentation

Update the following docs to reflect the new approve flow:

- `docs/operations/tenant-template.md` — add the approve-based operator flow
  as the primary post-OAuth provisioning path, with the old manual
  `provision.ps1 -Action create -RemoteShopifyTokenPath` path retained as
  a documented fallback
- `docs/operations/remote-host.md` — add the approve script to the
  steady-state procedure and the routine health check section

## Out Of Scope

- Fully automatic provisioning triggered by OAuth success without operator
  approval
- Giving the onboarding service direct Docker or provisioning authority
- Removing the operator from the approval/provisioning chain
- Control-plane, API, or dashboard for onboarding management
- Automated Telegram chat ID capture (operator still collects this
  out-of-band)
- Database backend for onboarding state (filesystem metadata.json is
  sufficient for beta scale)
- Multi-store per merchant
- Rate limiting or abuse prevention beyond the operator approval gate
- Changes to the OpenClaw plugin or gateway
- Learning-host decommission planning (separate future packet per WP-022
  soak gate)
- Extending the `/onboard/pending` endpoint to show provisioned/failed
  entries (future packet if useful)
- Webhook ingress setup for new tenants (only the owner currently has webhook
  ingress; other tenants use polling)
- Changes to existing `tenant-create.sh`, `tenant-update.sh`,
  `tenant-remove.sh`, or `tenant-smoke.sh` (the approve script delegates to
  them, does not modify them)

## Affected Areas

- Files:
  - Modified: `ops/onboarding/server.mjs` — enrich `storePendingToken` to
    add `suggestedTenant`, `shopifyTokenPath`, and `status` fields to
    `metadata.json`
  - Modified: `ops/provision.ps1` — add `approve` action and `-Store`
    parameter
  - New: `ops/approve-onboarding.sh` — host-side approve/provision/
    smoke/ready-state/archive script with durable outcome recording
  - Modified: `docs/operations/tenant-template.md` — document the
    approve-based operator flow
  - Modified: `docs/operations/remote-host.md` — add approve script to
    steady-state procedure
- Systems:
  - Hardened host: new host-local script executed by operator via SSH
  - Onboarding service: minor metadata enrichment (no new endpoints, no new
    Docker containers, no process changes)
  - Workstation: additive `approve` action in `provision.ps1`
- Trust boundaries:
  - The approve script runs at the same privilege level as existing
    `tenant-create.sh` (root on hardened host)
  - The onboarding service gains no new authority — it still only writes to
    its own pending directory
  - The `shpat_` token path is read from metadata, not re-entered by the
    operator — but the token itself stays in the same filesystem location
    and is read by `tenant-create.sh` through the same mechanism as today
  - No new public endpoints, no new network exposure
  - No weakening of the server-side secret boundary established in D008

## References

### Internal

- `research/28-execution-roadmap-and-program-plan.md` — Phase B, production
  learning loop
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` —
  Stage 4, managed beta requirements
- `docs/engineering/01-product-doctrine.md` — production comes first,
  reliability is part of the product
- `docs/engineering/02-engineering-doctrine.md` — make risks visible
- `.handoff/archive/WP-019-done.md` — OAuth onboarding MVP, pending token
  storage, `-RemoteShopifyTokenPath` addition
- `.handoff/archive/WP-022-done.md` — post-migration stabilization,
  steady-state procedure
- `.handoff/DECISIONS.md` — D008 (server-side token handling), D007
  (container boundary)
- `.handoff/REVIEWS.md` — R005 (WP-019 review, including token boundary and
  pending endpoint findings)
- `.handoff/RELEASES.md` — REL-001 (WP-019 onboarding MVP deploy notes)
- `ops/onboarding/server.mjs` — current onboarding service (388 lines,
  `storePendingToken` at line 253, `metadata.json` shape at line 259,
  `sanitizeStoreDir` at line 96, `listPendingEntries` at line 274)
- `ops/provision.ps1` — current workstation provisioning wrapper (277 lines,
  `create` action at line 207, `Stage-SecretFile` at line 185,
  `Sync-RepoWorkingTree` at line 106)
- `ops/tenant-create.sh` — host-local tenant creation script
- `ops/tenant-smoke.sh` — host-local smoke check script
- `docs/operations/tenant-template.md` — WP-019 operator-mediated flow
  section
- `docs/operations/remote-host.md` — steady-state operator checklist

### External

- None new beyond existing references

## Acceptance Criteria

1. **Enriched pending metadata**: after OAuth success, `metadata.json`
   includes `suggestedTenant`, `shopifyTokenPath`, and `status: "pending"`
   in addition to the existing `shop`, `scopes`, and `createdAt` fields
2. **One approve command**: the operator can approve a pending onboarding
   request with a single `provision.ps1 -Action approve -Store <dir>`
   command (plus optional delivery flags), without manually re-entering
   store domain, token path, or tenant name
3. **Delegated provisioning**: the approve script invokes `tenant-create.sh`
   and `tenant-smoke.sh` — it does not implement its own container creation,
   config rendering, or smoke logic
4. **Ready-state message is best-effort**: if delivery config is provided,
   the approve script sends a first ready-state message to the merchant
   after smoke passes. If the message fails, the overall status is still
   `succeeded` (the tenant is healthy); the failure is recorded as a
   `lastWarning` in metadata, not as a provisioning failure. The operator
   sees a stderr warning and can re-send manually.
5. **Success archival**: on success (create + smoke passed), the request
   status is updated to `succeeded` in metadata (with optional
   `lastWarning` if ready-state failed), and the request directory is moved
   from `pending/` to `provisioned/`
6. **Failure recording**: on failure at the create or smoke step, the
   request status is updated to `failed` in metadata with the failed step,
   exit code, stderr summary, and a `tenantCreated` flag; the request
   directory stays in `pending/` for investigation; the script exits
   non-zero. Ready-state message failure does NOT produce `failed` status.
7. **Durable outcome state**: each onboarding request's `metadata.json`
   records its full lifecycle (`pending` → `approved` → `succeeded` |
   `failed`) with timestamps
8. **No autonomous provisioning**: the onboarding service does not invoke
   provisioning, create containers, or trigger the approve script — it only
   writes pending metadata; the operator must explicitly invoke the approve
   path
9. **No secret boundary weakening**: the `shpat_` token stays in the same
   filesystem path throughout; it is never copied to the workstation, never
   logged, and never passed as a CLI argument
10. **Operator override**: the operator can override `suggestedTenant`,
    `hostPort`, and all optional flags at approval time; the prefilled
    values are defaults, not locked constraints
11. **Fallback path preserved**: the existing manual
    `provision.ps1 -Action create -RemoteShopifyTokenPath` path continues
    to work unchanged; the approve path is additive, not a replacement
12. **Documentation updated**: `docs/operations/tenant-template.md` documents
    the approve-based operator flow as the primary post-OAuth provisioning
    path; `docs/operations/remote-host.md` includes the approve script in
    the steady-state procedure
13. **No existing script modifications**: `tenant-create.sh`,
    `tenant-update.sh`, `tenant-remove.sh`, and `tenant-smoke.sh` are not
    modified; the approve script composes them, not changes them
14. **Existing tenants unaffected**: the onboarding metadata enrichment and
    approve script do not affect existing running tenants on the hardened
    host
15. **Safe retry from failed**: if a previous approve attempt recorded
    `failed` status and the tenant does not exist on the host, re-running
    approve proceeds normally. If the tenant already exists, the script
    refuses retry with a clear message directing the operator to
    inspect/remove the tenant or use the manual fallback flow.
16. **Pre-WP-023 auto-upgrade**: pending entries created before the
    metadata enrichment (missing `suggestedTenant`, `shopifyTokenPath`, or
    `status`) are handled by the approve script through logical derivation
    from the directory layout and existing metadata, not rejected or
    diverted to the manual path
17. **Action-specific parameter validation**: `provision.ps1` enforces
    `-Store` as required and `-Tenant` as optional override for the
    `approve` action; `-Tenant` remains required for `create`/`update`/
    `remove`/`smoke` as today; the operator gets a clear error when
    selectors are mismatched for the requested action

## Tests And Evals

- Tests to add or update: none (no plugin code changes)
- Evals or scenarios to add or run: none
- Manual smoke checks:
  - Complete a fresh OAuth flow and verify `metadata.json` contains the new
    enriched fields (`suggestedTenant`, `shopifyTokenPath`, `status`)
  - Run `provision.ps1 -Action approve -Store <dir>` with delivery config
    and verify the full flow: create → smoke → ready-state message → archive
  - Verify `metadata.json` in `provisioned/` shows `status: "succeeded"`
    with timestamps, tenant name, and host port
  - Verify the new tenant passes smoke checks independently
  - Verify existing tenants (`proof-owner`, `cleveruseful-beta`) pass smoke
    checks after the new tenant is created (unaffected)
  - Simulate a provisioning failure (e.g., invalid store domain) and verify
    `metadata.json` shows `status: "failed"` with the failed step, error
    summary, and `tenantCreated` flag; verify the request stays in `pending/`
  - Simulate a ready-state message failure (e.g., invalid chat ID) after
    successful create + smoke and verify `metadata.json` shows
    `status: "succeeded"` with a `lastWarning` field; verify the request
    moves to `provisioned/` despite the message failure
  - Re-run approve on a `failed` request where no tenant exists and verify
    the retry proceeds normally
  - Re-run approve on a `failed` request where the tenant already exists
    and verify the script refuses with a clear message
  - Approve a pre-WP-023 pending entry (metadata without `suggestedTenant`,
    `shopifyTokenPath`, or `status`) and verify the script auto-derives the
    missing fields and proceeds normally
  - Verify the old manual `provision.ps1 -Action create
    -RemoteShopifyTokenPath` path still works unchanged
  - Run `provision.ps1 -Action approve` without `-Store` and verify a
    clear validation error; run with `-Store` and `-Tenant` together and
    verify `-Tenant` is treated as an override, not a conflict
  - Verify `/onboard/pending` still returns the pending queue correctly
    after metadata enrichment
  - Verify no `shpat_` token appears in any script argument list, log
    output, or workstation temp file during the approve flow
  - Verify the approve script exits non-zero on create/smoke failure and
    the operator sees a clear error message

## Deployment Impact

- Runtime or infrastructure impact:
  - No new Docker containers or services
  - One new host-local script (`ops/approve-onboarding.sh`) deployed via
    the normal repo sync
  - The onboarding service container must be rebuilt/restarted to pick up
    the metadata enrichment change in `server.mjs`
  - Existing tenants are not restarted or reconfigured
- Config or secret impact:
  - No new secrets or credentials required
  - The onboarding service env is unchanged
  - The approve script reads from the same pending directory the operator
    already has access to
- Observability impact:
  - Durable `metadata.json` outcome state is the primary observability
    mechanism for onboarding requests
  - The approve script logs to stdout/stderr on the host (visible via SSH)
  - No structured metrics or alerting changes

## Rollback Plan

1. **Approve script**: remove `ops/approve-onboarding.sh` from the host.
   The existing manual `provision.ps1 -Action create -RemoteShopifyTokenPath`
   path continues to work as before. Any tenants already created via the
   approve script remain running — they were created through the normal
   `tenant-create.sh` path and are not dependent on the approve script.

2. **Provision.ps1 approve action**: revert the additive `approve` action.
   The `create`, `update`, `smoke`, and `remove` actions are unchanged.

3. **Metadata enrichment**: revert the `server.mjs` change. New pending
   entries will have the old metadata format. Existing enriched entries
   remain valid (extra fields are additive and backward-compatible). Rebuild
   and restart the onboarding container.

4. **Documentation**: revert doc changes via `git revert`.

All changes are additive. No existing behavior is removed or modified.
Rollback at any point leaves the system in the pre-WP-023 state without
affecting running tenants or pending entries.

## Notes / Discussion

- `[Claude] 2026-03-10T22:00:00Z` Initial draft. This packet targets the
  middle option discussed before drafting: not just a wrapper script (too
  light), not autonomous provisioning (too heavy), but product-assisted
  pending requests with explicit operator approval.

  Key design choices explained:

  (1) **Prefill boundary**: the onboarding service prefills only what it
  knows safely from OAuth — store domain, sanitized tenant name suggestion,
  and the deterministic token path. Everything else (delivery config, bot
  identity, timezone, model provider) remains operator-supplied because it
  requires merchant communication or operator judgment. This keeps the
  onboarding service's authority narrow: it writes metadata, not config.

  (2) **Host-side script, not workstation-side logic**: the approve script
  lives on the hardened host (`ops/approve-onboarding.sh`) and delegates to
  existing `tenant-create.sh` and `tenant-smoke.sh`. The workstation wrapper
  (`provision.ps1 -Action approve`) is thin orchestration that syncs the repo
  and invokes the host script via SSH. This preserves the established
  pattern from WP-018: workstation syncs and invokes, host executes.

  (3) **Durable outcome in metadata.json**: recording success/failure state
  in the same `metadata.json` that the onboarding service already writes
  means no new state location, no new format, and the existing
  `/onboard/pending` endpoint can read it. The status lifecycle
  (`pending` → `approved` → `succeeded` | `failed`) is simple enough to
  be reliable and inspectable via `cat` on the host.

  (4) **Failure stays in pending/**: failed requests stay in `pending/` so
  the operator can investigate, fix the issue (e.g., stage missing secrets),
  and re-run the approve command. Only success moves the entry to
  `provisioned/`. This avoids the "failed and lost" problem.

  (5) **Ready-state message is best-effort**: if the delivery channel is
  configured, the approve script sends a first message. If it fails (e.g.,
  wrong chat ID), the overall flow still records success for the tenant
  creation itself — the ready-state message failure would be logged but
  would not block the tenant from being usable. The implementor should
  decide whether ready-state message failure is a hard failure (moves to
  `failed`) or a soft warning (moves to `succeeded` with a warning note).
  This is a trade-off worth discussing in feasibility review.

  (6) **No new onboarding service endpoints**: the onboarding service only
  gains enriched metadata output. It does not gain an "approve" endpoint or
  any provisioning authority. The approval path is entirely operator-side
  (workstation → SSH → host script → tenant-create.sh). This preserves the
  D008 trust boundary.

  Ambiguities from the initial draft, now resolved:

  (A) **Ready-state message failure handling** — resolved: soft warning.
  A failed first Telegram message records `status: "succeeded"` with a
  `lastWarning` field. Rationale: a hard failure would leave a healthy
  tenant recorded as `failed` in `pending/`, and a naive retry would
  collide with `tenant-create.sh`'s existing-tenant guard. The operator
  sees the warning on stderr and can re-send manually. (Codex feasibility
  clarification 1, Owner concurrence.)

  (B) **Re-run semantics for failed requests** — resolved: constrained by
  tenant existence. `tenant-create.sh` is not idempotent, so blind retry
  after a post-creation failure would break. The approve script checks
  whether the tenant exists on the host before allowing retry from `failed`
  status. If the tenant exists, the script refuses and directs the operator
  to inspect/remove or use the manual fallback. The `failed` metadata
  records a `tenantCreated` flag to assist this check. (Codex feasibility
  clarification 2, Owner concurrence.)

  (C) **Existing pending entries** — resolved: auto-upgrade at read time.
  The approve script derives missing fields (`suggestedTenant` from
  `metadata.shop` or directory name, `shopifyTokenPath` from the request
  directory, `status` defaults to `pending`). This keeps the operator flow
  unified regardless of when OAuth happened. (Codex feasibility
  clarification 3, Owner concurrence.)

  (D) **provision.ps1 parameter naming** — resolved: action-specific
  validation. `-Store` is required for `approve` and identifies the pending
  request directory. `-Tenant` is an optional override for `approve` (the
  suggested tenant name from metadata is the default). For all other
  actions, `-Tenant` remains required as today and `-Store` does not apply.
  The script enforces this per-action with clear error messages. (Codex
  feasibility clarification 4, Owner concurrence.)

- `[Codex] 2026-03-10T22:36:00Z` Feasibility review: direction is right,
  four clarifications requested. (1) Ready-state message failure should be
  a soft warning. (2) Retry semantics constrained by tenant existence.
  (3) Pre-WP-023 entries auto-upgraded. (4) `-Store`/`-Tenant`
  action-specific validation required. See resolved ambiguities above.

- `[Claude] 2026-03-10T23:15:00Z` Folded all four Codex feasibility
  clarifications into the packet with Owner concurrence. Changes:
  - Slice 2 step 1: auto-upgrade of pre-WP-023 metadata at read time
  - Slice 2 step 2: status + tenant-existence validation for retry safety
  - Slice 2 steps 7-9: ready-state as best-effort soft warning; failure
    recording scoped to create/smoke only; `tenantCreated` flag in failed
    metadata
  - Slice 3: explicit `-Store` required / `-Tenant` optional override for
    `approve`, with per-action validation requirement
  - Slice 4: lifecycle descriptions updated for soft warning, constrained
    retry, and auto-upgrade
  - AC4: ready-state is best-effort with `lastWarning`
  - AC6: failure scoped to create/smoke; `tenantCreated` flag required
  - AC15-17 added: safe retry, pre-WP-023 auto-upgrade, action-specific
    parameter validation
  - Smoke checks: added retry, auto-upgrade, message-failure, and
    parameter-validation scenarios
  - All four ambiguities marked resolved with rationale

- `[Codex] 2026-03-10T23:24:00Z` Re-review complete. The packet now matches
  the actual provisioning failure boundaries and I do not see a remaining
  feasibility blocker. The key correction is that retry safety is tied to
  tenant existence, not just request status, which is the right predicate
  given `tenant-create.sh` is non-idempotent. `-Store`/`-Tenant`
  responsibilities are now clear, legacy pending entries stay on the same
  path, and ready-state notification no longer corrupts provisioning state.
  Approval-ready.

- `[Codex] 2026-03-10T19:28:26Z` Owner approved. Starting implementation on
  the approved scope: onboarding metadata enrichment, host-side approve
  script, workstation-side `approve` action, and operator doc updates.

- `[Codex] 2026-03-10T19:39:54Z` Implementation complete; moving packet to
  `review-requested`.

  Repo changes completed:

  - `ops/onboarding/server.mjs`: pending metadata now writes
    `suggestedTenant`, `shopifyTokenPath`, and `status: "pending"`, and the
    host-loopback queue now also surfaces `suggestedTenant`/`status`
  - new `ops/approve-onboarding.sh`: host-side approve flow with
    pre-WP-023 metadata auto-upgrade, `pending -> approved -> succeeded|failed`
    lifecycle recording, safe retry gating on tenant existence, soft-warning
    handling for ready-state message failure, and success archival into
    `provisioned/`
  - `ops/provision.ps1`: added `approve` action, `-Store` selector,
    per-action validation, secret staging for approve, and execute-bit sync
    for the new host script
  - docs updated in `docs/operations/tenant-template.md` and
    `docs/operations/remote-host.md`

  Verification performed:

  - local syntax/parsing:
    - `bash -n ops/approve-onboarding.sh ops/tenant-create.sh ops/tenant-smoke.sh`
    - `node --check ops/onboarding/server.mjs`
    - PowerShell parser validation for `ops/provision.ps1`
  - wrapper validation:
    - `pwsh -NoProfile -File ops/provision.ps1 -Action approve` correctly
      fails with `-Store is required for approve`
    - `pwsh -NoProfile -File ops/provision.ps1 -Action smoke -Store pending-dir -Tenant demo`
      correctly fails with `-Store applies only to approve`
  - metadata-shape proof:
    - local transformed-module invocation of `storePendingToken()` wrote
      `suggestedTenant`, `shopifyTokenPath`, and `status: "pending"` into a
      disposable pending entry
  - hardened-host rollout:
    - rebuilt and recreated the `onboarding` container from the updated
      `ops/onboarding/Dockerfile`
    - verified host-loopback `http://127.0.0.1:19801/onboard/pending`
      remained healthy after rebuild
  - live approve-flow proofs on hardened host:
    - created disposable pending request `wp023-legacy` with pre-WP-023
      metadata (no `suggestedTenant`, `shopifyTokenPath`, or `status`)
    - `pwsh -NoProfile -File ops/provision.ps1 -Action approve -Store wp023-legacy -Tenant wp023-legacy-proof`
      succeeded, auto-derived the missing metadata, created disposable tenant
      `wp023-legacy-proof` on `127.0.0.1:19791`, archived the request into
      `provisioned/`, and recorded `status: "succeeded"`
    - created disposable pending request `wp023-warning` with current metadata
    - `pwsh -NoProfile -File ops/provision.ps1 -Action approve -Store wp023-warning -Tenant wp023-warning-proof -DeliveryChannel telegram -DeliveryTo 1 ...`
      succeeded, created disposable tenant `wp023-warning-proof` on
      `127.0.0.1:19792`, and recorded `lastWarning` after an intentional
      Telegram `chat not found` failure
    - `proof-owner` and `cleveruseful-beta` both passed smoke checks during
      and after the disposable proofs
  - cleanup:
    - removed both disposable proof tenants with
      `provision.ps1 -Action remove -DeleteData -Yes`
    - removed disposable onboarding request directories from
      `/srv/openclaw-onboarding/provisioned/`
    - confirmed `/onboard/pending` returned an empty queue afterward

  Known limits relative to the packet:

  - I did not perform a full real-merchant OAuth loop by myself, so the live
    metadata-enrichment path was proven by local invocation of the updated
    `storePendingToken()` implementation plus hardened-host deployment of the
    rebuilt onboarding container, not by a fresh owner-driven OAuth run in
    this turn.

- `[Codex] 2026-03-10T20:16:22Z` Addressed the non-blocking review
  observation about Ollama defaults in the `approve` action. The config
  renderer already gated Ollama activation on `OLLAMA_API_KEY_ENABLED=1`, so
  the earlier behavior was harmless in practice, but `ops/provision.ps1` now
  matches `create` exactly: `--ollama-model-id` and `--ollama-base-url` are
  only forwarded for `approve` when `-OllamaApiKeyFile` is actually staged.
  Re-ran PowerShell parser validation after the fix.

- `[Owner] 2026-03-10T20:17:43Z` Final approval granted. Close out `WP-023`.
