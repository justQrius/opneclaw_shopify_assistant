# Current Work Packet

## Header

- Packet ID: `WP-029`
- Title: Shopify Public App Review Readiness And Submission
- Status: approved
- Gate: Phase B — distribution strategy decision and review submission prerequisite for unrelated-merchant beta
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: Shopify distribution/review research and operator checklist refinement
- Research/design support: `research/10-shopify-app-requirements.md`, `research/28-execution-roadmap-and-program-plan.md`, `docs/operations/remote-host.md`
- Created: `2026-03-26T19:04:25Z`
- Updated: `2026-03-26T20:05:00Z`

## Problem

WP-028 proved the hosted onboarding/runtime path for the owner tenant. WP-029
then uncovered a stronger platform constraint: Shopify does not provide a clean
review-free path for onboarding many unrelated merchant production stores.

Observed facts:

1. The current app identity is constrained to the owner org/store context.
2. Partner/Dev Dashboard install/test surfaces currently bias toward
   development-store and allowed-store contexts.
3. `Public distribution` plus `limited visibility` is still a real App Store
   review/listing path, not a hidden no-review beta bypass.

That means the next real blocker is not just credential rotation. It is the
distribution decision and the public-app review submission needed to unlock
unrelated-merchant installs.

## User / Job To Be Done

The operator needs a legitimate, scalable Shopify distribution path for external
beta merchants that does not depend on per-store custom-app setup and does not
leave the roadmap confused about whether the company has accepted Shopify's
public-app review track.

## Vision Link

Phase B in `research/28` requires real merchant learning beyond the owner store.
The website-first onboarding vision still stands, but Shopify app installability
is the trust/permissions gate underneath that vision. This packet decides and
prepares the correct path for that gate.

## Hypothesis

If we explicitly commit to a public, limited-visibility Shopify app for broader
merchant installs, prepare the review prerequisites now, and submit the new app
for review, then review wait time can run in parallel with ongoing product work.
That unblocks a clean post-approval cutover packet instead of leaving the repo
stuck on a technically-ready but policy-blocked implementation.

## User Outcome / UX Constraint

Merchants should still begin on our own website in the long-term product shape.
This packet must not distort the onboarding UX; it should only establish the
Shopify distribution/review substrate that makes the website-first funnel
possible for unrelated merchants.

## Root Constraint / Invariant

We must stay inside Shopify's actual distribution model. We are not allowed to
pretend that one-off custom distribution or org-scoped installs are a scalable
multi-merchant beta path. The chosen route must be honest, repeatable, and
compatible with the long-term product.

## Assumptions To Test

- Shopify review is the effective prerequisite for unrelated-merchant installs.
- The correct long-term app shape is a public app with limited visibility during
  beta, not a same-org custom-distribution workaround.
- Review preparation can proceed now without forcing immediate owner-tenant
  migration or billing changes.
- The host-side credential rotation and rollback machinery already built for the
  old WP-029 can wait cleanly until review approval.

## Smallest Learning Slice

Decide the distribution path, prepare the new app and review artifacts, and
submit the app for Shopify review. Defer the credential cutover and non-owner
production-store proof until Shopify approval exists.

## Thin-Slice Scope

1. Verify whether the current `OPENCLAW_ASSISTANT` Shopify app is a
   store/org-constrained custom app or a Partner-managed app that can be
   promoted in place.
2. Record the distribution constraint with concrete evidence in repo docs.
3. Decide the production/beta Shopify app shape:
   public distribution with limited visibility, not same-org custom path.
4. Create the new public app identity in Partner Dashboard if a new app is
   required; otherwise document the exact in-place promotion path.
5. Prepare review prerequisites required for submission:
   - app icon
   - primary listing language
   - emergency contact
   - review/test credentials and demo path
   - privacy-policy / compliance surface as required
6. Submit the new public app for Shopify review.
7. Capture the exact operator click-path and post-approval cutover checklist.

## Out Of Scope

- Hardened-host credential rotation to the new app
- Non-owner production-store proof under the new app identity
- Owner-tenant migration off the legacy app identity
- Stripe billing and paid beta packaging
- App Store listing polish beyond what is minimally required to submit review

## Affected Areas

- Files:
  - `.handoff/CURRENT.md`
  - `.handoff/BACKLOG.md`
  - `docs/operations/remote-host.md`
  - `research/10-shopify-app-requirements.md`
  - `extensions/shopify-assistant/SKILL.md`
  - `ops/provision.ps1`
  - `ops/onboarding/rotate-shopify-app.sh`
  - `.handoff/REVIEWS.md`
  - `.handoff/RELEASES.md`
- Systems:
  - Shopify Partner Dashboard app configuration/distribution
  - Shopify review submission flow
  - hardened-host onboarding cutover plan (prepared, not executed)
- Trust boundaries:
  - Shopify distribution/review eligibility
  - separation between policy/review blockers and host/runtime blockers

## References

### Internal

- Relevant `research/` docs:
  - `research/10-shopify-app-requirements.md`
  - `research/28-execution-roadmap-and-program-plan.md`
  - `research/30-beta-vision-and-offer.md`
- Relevant `docs/engineering/` docs:
  - `docs/engineering/11-definition-of-ready.md`
  - `docs/engineering/12-definition-of-done.md`
  - `docs/engineering/13-review-checklist.md`
- Relevant local code:
  - `docs/operations/remote-host.md`
  - `ops/onboarding/rotate-shopify-app.sh`
  - `extensions/shopify-assistant/SKILL.md`

### External

- Official docs:
  - Shopify distribution method docs
  - Shopify app listing visibility docs
  - Shopify Dev Dashboard docs
- Reference implementations / repos / examples:
  - none
- Other supporting sources:
  - live Partner Dashboard/App Store review screenshots and install-boundary observations from 2026-03-26

## Acceptance Criteria

- [ ] Repo docs clearly record that current same-org/custom paths are not the
      scalable unrelated-merchant beta path.
- [ ] The new production/beta app strategy is explicit: public app, limited
      visibility during beta, dual-app coexistence during transition.
- [ ] A new Partner-managed public app identity exists for this product.
- [ ] Review prerequisites are prepared well enough that the app can be
      submitted without blocking on missing obvious assets/settings.
- [ ] The app is actually submitted for Shopify review, or a concrete
      Shopify-imposed submission blocker is documented with evidence.
- [ ] A follow-on packet exists for post-approval cutover/proof.

## Tests And Evals

- Tests to add or update:
  - none
- Evals or scenarios to add or run:
  - verify whether Partner Dashboard requires full listing content before submission
  - verify exact review blockers shown by Shopify for this app shape
- Integration or boundary checks:
  - none in repo runtime; this packet is dashboard/review oriented
- Manual smoke checks:
  - Partner Dashboard shows the new app on the correct distribution path
  - review submission state is visible in Shopify after submission

## Deployment Impact

- Runtime or infrastructure impact:
  - none in production runtime during this packet
- Config or secret impact:
  - none yet; credential rotation is deferred to WP-030
- Observability impact:
  - docs and runbooks become more honest about Shopify distribution constraints

## Rollback Plan

If review submission proves strategically wrong, abandon the new public-app
track before credential cutover. The current owner-tenant runtime remains on the
legacy app identity, and the previously built rotation mechanism stays unused
until a later decision.

## Notes / Discussion

- `[Codex] 2026-03-26T19:04:25Z` Reframed the old WP-029 based on Shopify platform constraints discovered during execution. The packet now closes on distribution decision + Shopify review submission, not on runtime cutover.
- `[Codex] 2026-03-26T19:04:25Z` The host-side app-credential rotation path is already implemented and proven (`ops/onboarding/rotate-shopify-app.sh` plus no-op rotate/rollback evidence on the hardened host). That implementation is intentionally deferred to WP-030 because Shopify review approval is now the real blocker for unrelated-merchant installs.
- `[Owner] 2026-03-26T20:05:00Z` Approved. Proceed with Shopify public-app review readiness and submission work under this packet.
- `[Codex] 2026-03-26T21:20:00Z` Architectural decision recorded in `D013`: mainline onboarding stays developer-owned app OAuth with backend-held app credentials and install-aware continuation. A merchant-created custom-app credential flow is acceptable only as a constrained, high-touch fallback for design-partner pilots and should not replace the public-app strategy.
- `[Codex] 2026-03-27T01:27:09Z` Added durable fallback instructions to `research/10-shopify-app-requirements.md` for the constrained pilot lane: merchant-created custom app in the merchant's own store, secure operator-collected credentials, server-side client-credentials exchange, and explicit warning that this remains fallback-only rather than the scalable beta path.
