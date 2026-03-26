# Current Work Packet

## Header

- Packet ID: `WP-027`
- Title: Closed Beta End-to-End Merchant Experience
- Status: done
- Gate: Phase B — G1 prerequisite: establishes the merchant-zero baseline required before G1 cohort metrics can be measured. G1 itself (median TTFV < 10 min, provisioning success ≥ 95%, completion ≥ 60%) requires a real beta cohort and is out of scope for this packet.
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional — UI polish, status page scaffolding, persona drafting)
- Support scope: isolated work on onboarding UI polish, dashboard page layout, or system prompt drafting only — must not touch provisioning chain or tenant isolation code without explicit handoff
- Research/design support: `research/05` (experience vision), `research/12` (G1/G2 gate criteria), `research/28` (Phase B definition)
- Created: `2026-03-26T01:00:00Z`
- Updated: `2026-03-26T01:57:19Z`

## Problem

The bridge-stage backend is proven: hardened host, isolated tenant provisioning, Shopify plugin with data sync, brief, alerts, and cron all running on the hardened host. But the product is not yet merchant-usable end-to-end. The owner cannot experience the product the way a beta merchant would — the onboarding flow requires operator shell shortcuts, the agent has no polished persona, brief messages are plain text data dumps, and there is no merchant-facing status or disconnect path.

The gap is not the backend. It is the **merchant-facing experience layer**: onboarding to completion, first-value quality, and self-serve lifecycle (status, disconnect, uninstall).

## User / Job To Be Done

The owner (as first beta merchant) needs to:

1. Start from a clean browser — no shell, no repo, no operator help
2. Enter a store domain and connect via Shopify OAuth
3. Connect their Telegram account as the delivery channel — following in-page instructions, no operator help
4. Watch provisioning happen with visible progress and clear failure states
5. Reach first value in under 10 minutes: first sync, first brief, working query path, working alerts
6. Have a minimal merchant status page showing connection status, sync health, and alerts
7. Approve at least one meaningful action through the intended UX (not a shell command)
8. Disconnect or uninstall cleanly with correct state cleanup — no operator intervention required

Until the owner can complete this flow unassisted, the product is not beta-ready.

## Vision Link

- `research/05`: "Agentic at the product surface. Deterministic at the trust boundary." — the experience must feel like a product, not a prototype. The morning brief example ("Good morning! Here's your overnight summary...") is the quality bar.
- `research/12`: G1 (onboarding reliability — median TTFV < 10 min, provisioning success ≥ 95%, completion ≥ 60%) and G2 (PMF loop: brief → alert → approved action → measurable outcome) are the gate definitions this packet must satisfy before broader rollout
- `research/28`: Phase B primary goal — "prove one high-value Shopify loop in a deployed environment" — requires a merchant-usable beta loop, not just a working backend

## Hypothesis

If the owner can complete the 8-step merchant-zero flow from clean browser to first brief, entirely without operator shell commands, and reports "this feels like a real product," the G1 prerequisite is satisfied and beta merchant recruitment can begin. Formal G1 gate closure requires cohort-level metrics (median TTFV < 10 min, provisioning success ≥ 95%, onboarding completion ≥ 60%) measured over real beta merchants — this packet creates the conditions to measure those metrics but does not itself satisfy G1. G2 work is not unlocked until G1 metrics are green.

## User Outcome / UX Constraint

Outcome:
- Owner completes the 8-step merchant-zero flow in one sitting, reaching first value (first brief received) in under 10 minutes from provisioning completion
- Agent responses feel like a real Shopify business partner, not a generic AI
- Disconnect/uninstall works cleanly and leaves no orphaned state

Constraint:
- No operator shell commands required once the onboarding flow starts
- Existing owner tenant on the hardened host must remain operational throughout packet execution
- Security invariants from `research/09` remain active: HMAC validation, tenant isolation, no write scopes without explicit product approval

## Root Constraint / Invariant

- Per-tenant isolation stays in place (one container, one state dir, one gateway token per tenant)
- The onboarding server's HMAC validation and state-token protection must remain correct after any changes
- No Stripe billing or payment flows required in this packet; the owner self-provisions as the first beta merchant
- No runtime migration, NemoClaw adoption, or platform-layer work — this is product polish, not architecture

## Assumptions To Test

- The Telegram bot's `/start` handler can be added/configured without architectural changes to the onboarding server
- The per-shop metadata file is an adequate single-server idempotency lock for beta traffic volumes (assumption: low concurrency, single host)
- `render-tenant-config.py` can accept a `systemPrompt` parameter (or read from a template file) without breaking existing tenant config structure
- The provisioning chain (`approve-onboarding.sh` → `tenant-create.sh`) can write a terminal status back to the metadata file reliably (i.e., it does not exit silently on partial failure)

## Smallest Learning Slice

The owner goes through the 8-step flow and reports: "this feels like a real beta product."

## Thin-Slice Scope

### 1 — Onboarding flow completion

Current state: The onboarding server (`ops/onboarding/server.mjs`) handles Shopify OAuth correctly (HMAC validation, state tokens, token exchange, scope verification, pending token storage). The callback page says "An operator will complete setup shortly." Channel and chat ID are not captured anywhere in the flow. Provisioning is operator-mediated.

#### 1a — Telegram channel connect flow (beta channel: Telegram only)

Discord is explicitly out of scope for this packet. Telegram only. The onboarding form must guide a clean-browser merchant to their Telegram chat ID without operator help.

Required flow after Shopify OAuth callback succeeds:

1. Show a "Connect Telegram" step with:
   - A deep link button: "Open Telegram bot →" pointing to `https://t.me/{BOT_USERNAME}` (bot username stored as server env var)
   - Instruction text: "Click the button above, then send `/start` to the bot. It will reply with your Chat ID."
   - An input field: "Paste your Chat ID here" (validates: integer, non-zero, required)
   - A "Complete setup" submit button
2. The bot must have a `/start` handler that replies: "Your Chat ID is: `{chatId}`. Paste this into the onboarding form to complete setup."
   - This bot handler is the responsibility of whoever operates the Telegram bot; document the required command in the deployment runbook
3. On submit: store `{ channel: "telegram", chatId }` in the pending metadata JSON; validate chatId is a valid non-zero integer before accepting
4. Render a "Setting up your assistant..." progress page; do not show "operator will complete setup shortly"

This flow is fully self-serve. The merchant needs only a Telegram account and the bot username (which is on the page). No operator instruction, no side channel.

#### 1b — Auto-provisioning with idempotency guard

Current state: provisioning chain (`approve-onboarding.sh` → `tenant-create.sh` → `tenant-smoke.sh`) is operator-mediated. Moving it behind the public web flow requires an explicit state machine to prevent duplicate triggers.

Required idempotency model:

- The pending metadata JSON (`metadata.json`) is the per-shop state record
- State field: `status` — transitions: `pending` → `provisioning` → `provisioned` | `failed`
- Before triggering the chain: read the state file; if status is `provisioning` or `provisioned`, skip trigger and return the appropriate progress/success page instead
- On trigger: atomically write `status: provisioning` to the state file before launching the subprocess; log the trigger timestamp
- The provisioning chain updates the state file on completion: `status: provisioned` (success) or `status: failed` with `lastError` (failure)
- The progress polling page reads `status` from the state file; transitions to success or failure page accordingly
- Duplicate callbacks (page refresh, retry) read the existing state and show the correct page without re-triggering

This is a single-file lock on a single-server deployment — no distributed coordination needed for beta. The state file path is deterministic per shop domain.

The progress page polls `/onboard/status?shop={shop}` (new route) which returns the current `status` and `lastError` from the state file. The merchant sees: "Setting up..." → "Your assistant is ready!" or "Setup failed — [reason]. Try again or contact support."

#### Stale provisioning recovery

If the provisioning process crashes after writing `status: provisioning` but before writing a terminal state, the polling page would spin indefinitely and future requests for the same shop would be suppressed by the idempotency guard. Explicit recovery is required.

Recovery model:
- The state file records `provisioningStartedAt` (ISO timestamp) when status transitions to `provisioning`
- The `/onboard/status` route checks: if `status === provisioning` and `provisioningStartedAt` is older than **15 minutes**, treat the run as stale
- On stale detection: atomically write `status: failed`, `lastError: "provisioning_timeout"` to the state file
- The status route returns `failed` and the progress page shows: "Setup took too long and was stopped. Please try connecting again." with a "Try again" button
- "Try again" navigates to `/onboard` (the start of the flow); on next submission, the server sees no active `provisioning` state and allows a fresh run
- The 15-minute threshold is based on expected provisioning time (typically < 2 min); configurable via `PROVISIONING_TIMEOUT_MS` env var for operator tuning
- Stale detection is passive (checked only on status poll) — no background watchdog needed at beta scale

### 2 — Shopify expert persona

Current state: The agent has no product-specific system prompt. It is a generic OpenClaw agent with Shopify tools available. Every provisioned tenant starts with generic behavior.

Work:
- Write the system prompt for the Shopify assistant persona: proactive business partner, knows the store inside out, uses plain language, flags what matters before being asked, always reachable
- Tone reference: the morning brief example in `research/05` — warm, direct, emoji-appropriate, business-contextual
- **The system prompt must be injected through `render-tenant-config.py` (or `tenant-create.sh`) so that every newly provisioned tenant automatically receives it** — not just the owner tenant. This is the correct delivery path for the persona to appear in the merchant-zero flow.
- Store the system prompt text as a versioned template artifact in the repo (e.g., `ops/templates/system-prompt.txt` or inline in `render-tenant-config.py`) so it is tracked in git and updated consistently
- Also apply to the owner tenant config manually (one-time) for immediate dogfood validation before the full beta flow is run; this is a parallel validation step, not the canonical delivery path
- Validate via owner dogfood: send 5 test queries and confirm the responses feel like a real business partner, not a generic AI

### 3 — Brief and alert message formatting

Current state: `extensions/shopify-assistant/src/brief.ts` produces plain text ("Daily Brief — store.myshopify.com\nRevenue: $4,821"). Alerts are similarly plain.

Work:
- Upgrade brief output to warm, emoji-rich format matching the vision doc ("Good morning! ☀️ Here's your overnight summary: ...") — revenue, orders, AOV, top products, low-stock alerts, WTD line
- Upgrade alert format to feel urgent and actionable ("⚠️ Alert: Blue Cap - Large is at 2 units, below your threshold of 5. Want me to add it to your restock list?")
- Keep data correctness unchanged; change presentation only
- Add a brief "Anything you want to dig into?" close to the daily brief

### 4 — Minimal merchant status page

Current state: After provisioning, there is no page the merchant can visit to see their status.

Work:
- Extend the onboarding server with a `/status` route
- **Access gate: Shopify OAuth re-auth with signed session cookie** — the merchant re-authenticates via Shopify OAuth to reach their status page; re-use the existing HMAC validation and state-token flow; on successful re-auth, issue a **short-lived HMAC-signed session cookie** (`shop` + `issuedAt` + HMAC over both using a server secret from env). Cookie TTL: 1 hour. The server verifies the cookie signature and expiry on every status-page request; expired or tampered cookies redirect to re-auth. Do NOT store session state in the per-shop metadata file — that file is the provisioning state record; mixing session auth into it creates a dual-purpose blob with conflicting lifecycles
- Status page shows: store domain, last sync time, next sync time, active alerts summary, Telegram channel configured
- **Disconnect button auth**: once the merchant has completed Shopify re-auth and is on the status page, the disconnect button does NOT require another OAuth round-trip — instead it presents a **confirmation step** (a "Are you sure? This will remove your Shopify assistant." confirmation page with a destructive "Yes, disconnect" button). The confirmation is sufficient authorization for a beta with a known small cohort; the Shopify re-auth already established identity.
- On confirmed disconnect: call `tenant-remove.sh` path — clean up container, state dir, secrets; show "Disconnected" final page

### 5 — Clean uninstall / disconnect path

Current state: `ops/tenant-remove.sh` exists. The `app/uninstalled` webhook is tracked in the plugin (`SKILL.md`), but the actual cleanup behavior (stop container, delete state, revoke) needs to be confirmed end-to-end.

Work:
- Confirm `app/uninstalled` webhook → tenant state cleanup is wired and tested
- Disconnect via status page → same `tenant-remove.sh` path
- Document the expected cleanup behavior (what is deleted, what is retained for audit, expected latency)

### Step 7 — Approve a meaningful action: DECIDED Option A

Agent surfaces a low-stock alert and asks "Want me to add [product] to your restock watchlist?" Owner approves; plugin writes a local watchlist file in the tenant state dir. This is a `draft_only` tier action — local state only, no Shopify API writes, no outbound messages.

Scope constraints:
- A new `shopify.watchlistAdd` tool (or equivalent) writes to a `restock-watchlist.json` in the tenant state dir
- The agent surfaces the suggestion proactively when alert evaluation finds a product at or below the low-stock threshold
- The owner's approval is explicit ("yes", "add it", etc.) — the agent does not auto-add without confirmation
- The watchlist is readable via `shopify.query` ("show my restock watchlist") and `shopify.status`
- No Shopify API writes, no email sends, no external side effects in this packet
- Watchlist is cleared/migrated as part of tenant-remove cleanup

## Out Of Scope

- Stripe billing or payment flows
- Public marketing landing page or acquisition funnel
- Admin write actions against the Shopify API (refunds, order edits, fulfillment triggers)
- Multi-tenant auto-scale or control-plane services
- NemoClaw or runtime migration work
- Branding/naming beyond a working product name placeholder (the system prompt can use a placeholder name)
- Privacy policy, terms of service, or legal documents
- Broad feature expansion (competitor monitoring, email marketing, etc.)
- Learning host decommission (deferred to WP-026 in BACKLOG)
- **Discord channel support** — Telegram only for this packet; Discord requires server + channel + bot invite setup and does not tighten the learning loop

## Affected Areas

- Files:
  - `ops/onboarding/server.mjs` — channel capture step, auto-provisioning trigger, status page route
  - `ops/approve-onboarding.sh` — may need to accept channel/chatId params
  - `ops/tenant-create.sh` — may need channel/chatId injected into tenant config
  - `ops/render-tenant-config.py` — may need to accept channel/chatId as input
  - `extensions/shopify-assistant/src/brief.ts` — format upgrade
  - New: `ops/templates/system-prompt.txt` (or inline in `render-tenant-config.py`) — persona template injected at provisioning time
  - Tenant config on hardened host (`~/.openclaw/openclaw.json` for owner tenant) — one-time manual persona apply for dogfood
  - `ops/onboarding/Caddyfile` — may need routing updates for new server routes
  - `ops/onboarding/Dockerfile` — no changes expected, verify
- New env vars required on onboarding server:
  - `TELEGRAM_BOT_USERNAME` — bot username shown in the "Connect Telegram" step
  - `SESSION_SECRET` — server secret for HMAC-signing session cookies (must not be shared with any other secret)
  - `PROVISIONING_TIMEOUT_MS` — optional, defaults to 900000 (15 min)
- Systems:
  - Onboarding server container on hardened host
  - Tenant provisioning pipeline
  - OpenClaw tenant config
  - Shopify `app/uninstalled` webhook path

## References

### Internal

- `research/05-full-product-vision.md` — experience vision, morning brief example, assistant persona
- `research/12-execution-gates-beta-learning-ai-agents.md` — G1/G2 gate definitions and SLO targets
- `research/28-execution-roadmap-and-program-plan.md` — Phase B goal definition
- `research/09-security-and-access.md` — security invariants that must remain active
- `ops/onboarding/server.mjs` — existing onboarding server (OAuth, HMAC, pending token storage)
- `ops/approve-onboarding.sh`, `ops/tenant-create.sh`, `ops/tenant-smoke.sh` — provisioning chain
- `ops/tenant-remove.sh` — teardown path
- `ops/render-tenant-config.py` — config generation (needs channel/chatId input)
- `extensions/shopify-assistant/src/brief.ts` — brief format to upgrade
- `docs/operations/remote-host.md` — hardened host configuration reference
- `docs/operations/deploy.md` — deployment reference

### External

- Official docs:
  - Shopify OAuth callback validation and access-token exchange flow
  - Shopify webhook uninstall lifecycle semantics
  - OpenClaw bootstrap/context file behavior used for persona delivery
- Reference implementations / repos / examples:
  - None required beyond the current bridge-stack repo for this implementation slice

## Acceptance Criteria

- [ ] Owner starts from clean browser — no shell access, no repo access — and reaches the onboarding URL
- [ ] Onboarding form presents a "Connect Telegram" step with bot deep link and `/start` instruction; merchant can find their chat ID without operator help
- [ ] Telegram bot `/start` handler replies with the user's chat ID
- [ ] Chat ID is validated (non-zero integer) before the form accepts it
- [ ] Shopify OAuth completes with HMAC validation intact (verify existing behavior is unbroken)
- [ ] Provisioning state machine prevents duplicate triggers: second callback/refresh for the same shop returns the current state page, not a new provisioning run
- [ ] Stale provisioning detection: if `status: provisioning` persists beyond 15 minutes, the status route transitions to `status: failed` and the merchant sees a "try again" path — no permanent dead-end
- [ ] Provisioning triggers automatically after successful callback + channel capture; no operator shell command required
- [ ] Merchant sees provisioning progress polling page; transitions to success or failure state when chain completes
- [ ] Tenant is live and crons are installed automatically
- [ ] First brief arrives in the configured channel within 10 minutes of provisioning completion (or at next scheduled brief time if outside morning window; on-demand trigger acceptable for testing)
- [ ] Brief message is warm, emoji-rich, and conversational — matches the vision doc format
- [ ] Alert messages feel urgent and actionable, not like a plain text data dump
- [ ] Agent has a Shopify expert persona injected via `render-tenant-config.py` / `tenant-create.sh`; a freshly provisioned tenant starts with the persona — not just the owner tenant
- [ ] Owner tenant also receives the persona (manual one-time apply); test query feels like a real business partner, not a generic AI
- [ ] Merchant status page is accessible after provisioning: shows store domain, last sync time, active alerts, channel configured
- [ ] Status page requires Shopify re-auth; on success, an HMAC-signed session cookie is issued (TTL 1 hour)
- [ ] Expired or tampered session cookie redirects to re-auth, not an error page
- [ ] Session cookie is the sole auth mechanism for the status page and the disconnect confirmation — per-shop state file contains no auth state
- [ ] Disconnect button shows a confirmation step before executing teardown (no silent deletion)
- [ ] Confirmed disconnect triggers `tenant-remove.sh`; container stopped, state deleted
- [ ] `app/uninstalled` webhook triggers the same cleanup path and leaves no orphaned state
- [ ] Agent proactively surfaces a low-stock alert and offers to add the product to the restock watchlist
- [ ] Owner approves via natural language; product is added to `restock-watchlist.json` in the tenant state dir
- [ ] No Shopify API writes or outbound messages occur as part of the watchlist action
- [ ] `shopify.query` ("show my restock watchlist") returns the added item
- [ ] Watchlist entries are removed when the tenant is disconnected/removed
- [ ] Owner completes the full 8-step flow and reports: "this feels like a real beta product"

## Tests And Evals

- Tests to add or update:
  - Onboarding server: HMAC validation with channel params present
  - Onboarding server: state token expiry and shop mismatch rejection (existing; verify still correct after changes)
  - Brief format: snapshot/fixture test confirming warm format output for known input data
  - Provisioning trigger: dry-run mode that exercises the chain without creating a real tenant
  - Stale-run detection: inject a `provisioningStartedAt` timestamp older than 15 min into a test state file; verify status route transitions to `failed` and returns the retry page
  - Session cookie: verify signature validation rejects tampered cookies; verify expiry check rejects cookies older than 1 hour; verify correct cookie is issued after successful Shopify re-auth
- Evals or scenarios to add or run:
  - Full end-to-end smoke: form → OAuth → provisioned → brief received (manual, owner-executed)
  - Disconnect smoke: status page → disconnect → verify tenant state is gone, container not running
  - Persona eval: 5 test queries against the owner tenant with the new system prompt; owner rates "product-like" vs "generic AI"
- Integration or boundary checks:
  - Provisioning chain called from web server context vs. CLI context — confirm it behaves identically
  - `app/uninstalled` webhook fires correctly when a test uninstall is performed in Shopify admin
- Manual smoke checks:
  - Owner completes the 8-step merchant-zero flow end-to-end and reports time-to-first-value

## Deployment Impact

- Onboarding server must be redeployed with new routes (channel capture, status page)
- Onboarding server must be publicly reachable for Shopify OAuth callback (Caddy config may need update)
- Brief format change is in plugin code — requires tsx cache clear and gateway restart on hardened host
- System prompt addition is an OpenClaw config change — requires gateway restart, no cache clear needed
- Existing owner tenant must remain operational throughout; test on a second provisioned tenant first if possible

## Rollback Plan

- Onboarding server changes: revert container to previous image; manual provisioning path (`approve-onboarding.sh`) still works
- Brief format change: revert `brief.ts`; plain text output is restored after cache clear + gateway restart
- System prompt: remove `systemPrompt` from tenant config; agent reverts to default behavior after restart
- Status page: route simply 404s if the new route is reverted; no tenant data is affected
- Tenant cleanup path: `tenant-remove.sh` can be run manually if auto-trigger fails

## Notes / Discussion

- `[Owner] 2026-03-26T01:00:00Z` Clear priority: I want to test the product the way a beta merchant would, end-to-end, with no operator shortcuts.
- `[Codex] 2026-03-26T01:00:00Z` "Merchant-zero beta" standard: backend bridge stack is proven; polished beta UX is not complete yet. The 8-step flow is the acceptance test. Runtime migration and NemoClaw are downstream of this. Do not execute WP-026 (learning host decommission) as written; narrow it to a decision memo and defer.
- `[Claude Code] 2026-03-26T01:00:00Z` Drafted WP-027. WP-026 narrowed and moved to BACKLOG as a deferred decision memo (not execution). Packet is sized as one coherent beta experience slice — the 5 work areas are tightly coupled; you cannot satisfy the merchant-zero test without all of them.
- `[Owner] 2026-03-26T01:05:00Z` Chose Option A for step 7: local restock watchlist, `draft_only` tier, no Shopify API writes. Acceptance criteria updated accordingly.
- `[Codex] 2026-03-26T02:00:00Z` P1 review: (1) channel connect flow underspecified — raw chatId input is not merchant-ready; (2) persona scoped to owner tenant only — breaks the provisioning path; (3) auto-provisioning has no idempotency guard — high-risk for a public web trigger. Open questions: disconnect auth model; one channel or both for beta.
- `[Claude Code] 2026-03-26T02:00:00Z` All three P1s resolved. (1) Channel: Telegram only for beta (Discord out of scope); self-serve flow defined — bot deep link + /start handler + chatId input with integer validation. (2) Persona: must be injected via render-tenant-config.py / tenant-create.sh; owner-tenant manual apply is a parallel dogfood step only. (3) Idempotency: per-shop state machine in metadata.json (pending → provisioning → provisioned | failed); duplicate triggers read existing state and return correct page. Disconnect auth: Shopify re-auth gates status page access; within session, explicit confirmation step suffices — no second OAuth round-trip.
- `[Codex] 2026-03-26T03:00:00Z` P1: gate overclaim — one owner pass cannot satisfy G1 cohort metrics. P1: stale provisioning state — crash after writing `provisioning` leaves the merchant in a permanent dead-end. P2: auth model still has two options open (session cookie vs state file flag); pick one before implementation.
- `[Claude Code] 2026-03-26T03:00:00Z` All resolved. (1) Gate language corrected: WP-027 satisfies the G1 prerequisite; formal G1 requires real cohort metrics and remains out of scope. (2) Stale recovery: 15-min timeout on `provisioning` state, passive detection on status poll, transitions to `failed` with retry path — no permanent dead-end. (3) Auth model decided: HMAC-signed session cookie (shop + issuedAt + HMAC, TTL 1 hour); per-shop state file contains zero auth state. Two new required env vars: `SESSION_SECRET`, `TELEGRAM_BOT_USERNAME`; optional: `PROVISIONING_TIMEOUT_MS`.
- `[Codex] 2026-03-26T21:45:00Z` Implemented the approved main path and moved the packet to `review-requested`. Landed: onboarding Telegram connect + `/onboard/status` progress flow + Shopify re-auth status page + disconnect confirmation in `ops/onboarding/server.mjs`; automated provisioning chain upgrades in `ops/approve-onboarding.sh`; tenant persona template injection via `ops/templates/system-prompt.txt` and `ops/tenant-create.sh`; merchant-status host helper `ops/tenant-status.sh`; first-pass lifecycle callback wiring for `app/uninstalled`; brief/alert product-tone upgrade; and the `shopify.watchlistAdd` draft-only watchlist flow with query/status coverage. Verification: `node --check ops/onboarding/server.mjs`, `python -m py_compile ops/render-tenant-config.py`, escalated `vitest` run (`16` files, `144` tests passing), and `python scripts/check_packet_scope.py .` all pass. Remaining real-world validation is deployment/manual: hardened-host onboarding container must be redeployed with the new env/command wiring, the Telegram bot `/start` handler must return chat IDs, and the owner tenant still needs the one-time dogfood persona apply on-host.
- `[Claude Code] 2026-03-26T22:00:00Z` R017 review complete — approve. No P1 findings. Three P2 items recorded: (1) `/onboard/complete` missing CSRF token (acceptable for single-owner beta); (2) narrow double-spawn race in `triggerProvisioning` (mitigated by Node.js event loop; acceptable for single-host beta); (3) `executeDisconnect` synchronously blocks on shell script (acceptable for beta). All security-critical paths verified: HMAC intact, session cookie timing-safe comparison correct, uninstall path-traversal fence in place. Execute signature convention followed. Durable review in `R017` of `.handoff/REVIEWS.md`. Three real-world deployment steps remain: container redeploy with new env vars, Telegram bot `/start` handler config, owner-tenant one-time persona apply.
