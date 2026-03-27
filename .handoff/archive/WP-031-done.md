# Current Work Packet

## Header

- Packet ID: `WP-031`
- Title: Install-Aware Onboarding Continuation For Developer-Owned Apps
- Status: done
- Gate: Phase B — prerequisite for constrained custom-distribution proof and Shopify review submission (WP-029); external-store beta blocked until the post-install entry path is correct
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: none
- Research/design support: `research/10-shopify-app-requirements.md §3`, `ops/onboarding/server.mjs`, `ops/onboarding/server.test.mjs`
- Created: `2026-03-26T23:30:00Z`
- Updated: `2026-03-27T04:30:00Z`

## Problem

The onboarding service is website-entry-first only. It does not distinguish between:

- a merchant arriving cold from the landing page (no install context)
- a merchant who just installed the developer-owned app and was redirected back by Shopify with `shop` launch context

After a Shopify app install, Shopify redirects the merchant to the app URL with `?shop=`, `?timestamp=`, and `?hmac=` query parameters. The current `/onboard` handler ignores this context and shows the generic "enter your store domain" form regardless. This means:

1. The merchant must re-enter what Shopify already provided.
2. On the constrained custom-distribution app, if the form re-enters OAuth with a different app identity, it creates an install/auth loop.
3. If the store is already provisioned, onboarding restarts instead of routing to status.

This was actively blocking the constrained custom-distribution proof. It also affected the future public-app path and needed to be clean before Shopify review submission (WP-029).

## User / Job To Be Done

After installing a developer-owned app, a merchant should continue directly into onboarding for that exact app identity — without re-entering their store domain or triggering a second unrelated install/auth loop.

## Vision Link

Phase B in `research/28` requires a real external beta learning loop. The website-first funnel (the long-term install shape) depends on the app being installable without post-install friction. This packet made the install-aware entry path correct before review submission.

## Hypothesis

If `/onboard` becomes install-aware and consumes HMAC-validated Shopify launch context directly, then:

- the constrained custom-distribution proof becomes coherent
- Shopify review submission targets a working install experience
- merchants stop hitting cross-app identity confusion after install
- the future public-app path inherits a correct launch-entry surface

## User Outcome / UX Constraint

The existing website-first `/onboard` flow (no Shopify launch context) must continue to work unchanged. The install-aware path is a detection-based addition, not a replacement. Merchants arriving from the landing page see no behavioral change.

## Root Constraint / Invariant

**Developer-owned app flow** (mainline, this packet): The backend holds the single configured `SHOPIFY_CLIENT_ID` from `onboarding.env`. The install-aware path initiates OAuth automatically using that identity. No merchant-supplied client credentials are accepted at the entry point.

**Merchant-created custom-app flow** (fallback-only, out of scope): Manual, operator-mediated, per-store setup. Not addressed by this packet. Must not be conflated with the developer-owned path.

This distinction must be enforced in code: the install-aware path uses the server-configured identity only and must not proxy OAuth for any client-ID derived from URL parameters.

## Assumptions To Test

- Shopify launch context reliably carries `shop`, `timestamp`, and `hmac` in query parameters after install.
- HMAC-SHA256 validation using the configured `client_secret` is sufficient to verify Shopify origin for launch parameters (same signing scheme as the OAuth callback).
- Modifying `/onboard` in-place (detect launch context → launch path; no context → website-first form) does not break the existing website-first flow.
- The already-provisioned detection path (check store status before starting OAuth) works correctly against the existing metadata state machine.

## Smallest Learning Slice

Modify `/onboard` in `ops/onboarding/server.mjs` to detect HMAC-validated Shopify launch context and continue OAuth automatically using backend-held credentials. Add tests for the three new behavioral branches.

## Thin-Slice Scope

1. Modify `/onboard` in `ops/onboarding/server.mjs` to detect Shopify launch parameters (`shop`, `timestamp`, `hmac`).
2. Validate launch parameters using HMAC-SHA256 against the configured `client_secret` before consuming `shop` or starting OAuth. Requests that fail HMAC validation must produce a clear, non-looping error — not a redirect or re-prompt.
3. On valid launch context: initiate OAuth automatically using the backend-configured `SHOPIFY_CLIENT_ID` from `onboarding.env`; skip the store-domain form.
4. On valid launch context where the store is already provisioned: route to `/status?shop=<shop>` instead of restarting onboarding.
5. On HMAC failure or app-identity mismatch: return a clear error state. No loop, no silent redirect.
6. On no Shopify launch context: fall through to the existing website-first form (unchanged behavior).
7. Add tests in `ops/onboarding/server.test.mjs` covering:
   - launch-aware continuation (valid HMAC → OAuth starts, domain form skipped)
   - already-provisioned redirect (valid HMAC + provisioned store → `/status`)
   - HMAC failure → clear error, no loop
   - website-first fallback (no launch context → existing form behavior)

## Out Of Scope

- Shopify review submission (WP-029)
- Public-app credential rotation (WP-030)
- Owner-tenant migration off the legacy app identity
- Merchant-created custom-app fallback automation
- Changes to the Telegram connect, progress, or status page flows
- Billing or pricing
- App-listing polish

## Affected Areas

### Primary

- `ops/onboarding/server.mjs` — install-aware `/onboard` entry path and HMAC validation
- `ops/onboarding/server.test.mjs` — tests for the three new behavioral branches

### Secondary

- `docs/operations/remote-host.md` — document install-aware entry and Partner Dashboard App URL setting
- `research/10-shopify-app-requirements.md` — update OAuth/HMAC checklist status if applicable
- `ops/onboarding/rotate-shopify-app.sh` — safe app-identity rotation used for constrained live proof and fixed webhook-secret handling during rotation

### Handoff

- `.handoff/CURRENT.md`
- `.handoff/BACKLOG.md`
- `.handoff/REVIEWS.md`
- `.handoff/RELEASES.md`

## References

### Internal

- `research/10-shopify-app-requirements.md §3` — HMAC validation pattern and OAuth checklist; same signing scheme applies to launch parameters
- `ops/onboarding/server.mjs` — existing onboarding server; existing `validateShopifyHmac` helper (or equivalent) on the callback path can be reused
- `ops/onboarding/server.test.mjs` — existing test file (vitest)
- `docs/operations/remote-host.md` — hardened-host Partner Dashboard App URL config

### External

- Official docs:
  - Shopify app launch/install redirect docs — query params sent after install: `shop`, `timestamp`, `hmac`, optionally `host`
- Reference implementations / repos / examples:
  - none

## Acceptance Criteria

- [x] A developer-owned app install routes to onboarding continuation without asking for the store domain again
- [x] Launch parameters are HMAC-SHA256-validated against the configured `client_secret` before any store-specific action is taken; requests that fail HMAC validation produce a clear, non-looping error
- [x] The post-install path uses the backend-configured `SHOPIFY_CLIENT_ID` from `onboarding.env` only; no merchant-supplied or URL-derived client credentials are accepted
- [x] An already-provisioned store reached via Shopify launch context routes to `/status?shop=<shop>` rather than restarting onboarding
- [x] HMAC failure or app-identity mismatch produces a clear, user-visible error state with no redirect loop
- [x] The existing website-first `/onboard` entry (no Shopify launch context) continues to work unchanged
- [x] Tests pass covering: launch-aware continuation, already-provisioned redirect, HMAC failure, and website-first fallback

## Tests And Evals

- Tests to add or update:
  - `ops/onboarding/server.test.mjs`
- Evals or scenarios to add or run:
  - `npx vitest run ops/onboarding/server.test.mjs`
  - `node --check ops/onboarding/server.mjs`
- Integration or boundary checks:
  - valid signed Shopify launch -> OAuth redirect with no store-domain re-entry
  - valid signed Shopify launch for an already-provisioned store -> `/status?shop=<shop>` with session cookie
  - invalid `hmac` or mismatched `client_id` -> clear non-looping error page
- Manual smoke checks:
  - constrained custom-distribution app install on the allowed store no longer asks for the store domain again
  - tampered or missing `hmac` parameter produces a clear error page, not a redirect loop
  - `/onboard` with no `shop` query param still renders the website-first domain-entry form

## Deployment Impact

- Onboarding service behavior changes at the `/onboard` entry point
- No tenant/runtime cutover; no provisioning chain changes
- Host redeploy of the onboarding container required after implementation (standard `ops/onboarding/deploy.sh` path)
- Partner Dashboard App URL should point to `/onboard` (unchanged path; install-awareness is in-place detection)

## Rollback Plan

Redeploy the previous onboarding server version from the last known-good image or git tag. Restores generic `/onboard` behavior. No tenant state is affected.

## Notes / Discussion

- `[Codex] 2026-03-26T23:00:00Z` Proposed WP-031 after discovering the post-install entry path is broken for the constrained custom-distribution proof. Sequenced before WP-029 because the install UX must be correct before review submission. WP-029 is paused (not discarded); WP-030 remains post-review.
- `[Claude Code] 2026-03-26T23:30:00Z` Review of packet proposal: conditional approve, three findings resolved in this draft. (P1) HMAC validation of Shopify launch parameters added to scope item 2 and acceptance criteria — without it, `shop` is an unsigned claim at the most exposed part of the install flow; the same HMAC signing scheme used for the OAuth callback applies here. (P2) Test runner corrected from `node --test` to `npx vitest run` — the existing test file uses vitest. (P2) Entry path ambiguity resolved — `/onboard` is modified in-place to detect launch context, not a new separate path; Partner Dashboard App URL stays as `/onboard`.
- `[Codex] 2026-03-27T01:40:00Z` Owner approval received. Beginning implementation in `ops/onboarding/server.mjs` and `ops/onboarding/server.test.mjs` for HMAC-validated launch-context detection, auto-OAuth continuation, already-provisioned redirect, and non-looping error handling.
- `[Codex] 2026-03-27T01:55:00Z` Implementation completed. `/onboard` now detects Shopify-signed launch context in place, validates HMAC before consuming `shop`, auto-starts OAuth for the configured backend app identity, redirects already-provisioned stores straight to `/status`, and returns explicit error pages for invalid launch signatures or `client_id` mismatch. Added Vitest coverage for launch continuation, already-provisioned redirect, invalid HMAC, app-identity mismatch, and unchanged website-first fallback; updated repo docs to reflect that callback/state validation is implemented and `/onboard` is install-aware.
- `[Codex] 2026-03-27T02:00:00Z` Addressed Claude review findings: reordered `validateShopifyLaunch()` so HMAC verification happens before any `client_id` mismatch branch, eliminating unsigned app-identity probing; tightened `hasShopifyLaunchContext()` to require `hmac`; added a regression test proving stray non-signed params still render the website-first form. Verification rerun clean (`npx vitest run ops/onboarding/server.test.mjs`, `node --check ops/onboarding/server.mjs`, `python scripts/audit_repo.py .`, `python scripts/check_packet_scope.py .`). Remaining warning is workflow-only: `REVIEWS.md` does not yet have the durable WP-031 review entry.
- `[Claude Code] 2026-03-27T02:30:00Z` Both fixes confirmed correct. `validateShopifyLaunch` now runs HMAC before `client_id` — unsigned requests cannot probe app identity. `hasShopifyLaunchContext` gates on `hmac` only — stray params keep website-first path intact. Regression test covers the stray-params case. Review outcome: approve (`R022`). One required follow-up: manual dogfood with real Shopify-signed launch params to confirm Shopify API compatibility (unit tests use an internally consistent helper; live proof needed).
- `[Codex] 2026-03-27T04:15:00Z` Manual dogfood on the constrained custom-distribution app succeeded on the hardened host. A real Shopify-signed launch from `agentpi.myshopify.com` reached the install-aware `/onboard` path and no longer re-prompted for the store domain. The first live failure (`Launch verification failed`) isolated an app-identity mismatch between the installed custom-distribution app and the host-configured onboarding credentials; rotating onboarding to the matching app identity resolved launch verification. A second live failure (`webhooks.enabled must be true to register Shopify webhooks`) exposed a bug in `ops/onboarding/rotate-shopify-app.sh` that wrote an empty webhook-secret file during rotation. Fixed the script locally, repaired the host secret/config, completed webhook registration and sync for `agentpi-myshopify-com`, and verified `https://143.110.219.117.sslip.io/onboard/status?shop=agentpi.myshopify.com` returned `{"status":"provisioned","shop":"agentpi.myshopify.com","lastError":"","tenant":"agentpi-myshopify-com"}`. Onboarding was then rolled back to the original app identity using `/srv/openclaw-onboarding/backups/shopify-app-rotation-20260327T034558Z-wp031-agentpi-proof`, and public `/onboard` health was reverified (`200`). Packet is ready for owner close-out.
- `[Owner] 2026-03-27T04:30:00Z` Close-out approved. Packet accepted after live constrained custom-distribution proof and successful rollback to the original onboarding app identity.
