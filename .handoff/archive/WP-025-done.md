# Current Work Packet

## Header

- Packet ID: `WP-025`
- Title: NemoClaw Secure Bridge Runtime Evaluation
- Status: done
- Gate: `research/28` Phase B support work - evaluate whether NemoClaw improves
  the bridge-runtime trust posture without changing the long-term architecture
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional - isolated repo/doc investigation)
- Support scope: optional isolated investigation of NemoClaw runtime properties,
  install/runtime constraints, or self-hosted fit; does not own the main code path
- Research/design support: none beyond the referenced repo and local canon
- Created: `2026-03-25T18:55:26Z`
- Updated: `2026-03-25T23:59:27Z`

## Problem

The repo canon is clear that OpenClaw is a bridge runtime, not the final
platform center. But NemoClaw presents a potentially safer OpenClaw-based
runtime shape built around NVIDIA OpenShell. We do not yet know whether that is
useful for this project as:

- a better bridge-host runtime for private deployments
- a better self-hosted/private tier story
- a security/comparison baseline only

Without a bounded evaluation packet, NemoClaw is easy to overinterpret as either
"the future platform" or "irrelevant". Both would be premature.

## User / Job To Be Done

The product/architecture owner needs a concrete answer to:

1. whether NemoClaw helps the current Shopify assistant solution materially
2. where it fits in the roadmap if it does
3. whether it should be adopted now, later, or never

## Vision Link

- `research/05-full-product-vision.md`: private, proactive, trusted assistant;
  magical at the surface, conservative at the trust boundary
- `research/18-production-architecture-and-migration-path.md`: OpenClaw remains
  a bridge runtime, not the final production center
- `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`:
  control plane, durable workflows, and policy layer remain the real product core
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`:
  near-term hosted work is explicitly bridge-stage, not the final hosted platform

## Hypothesis

NemoClaw is most likely useful as a bounded bridge-runtime or self-hosted
security option, but not as a replacement for the current platform direction.

## User Outcome / UX Constraint

Outcome:
- the team has a clear adopt-now / adopt-later / never recommendation with a
  short rationale tied to the actual product architecture

Constraint:
- the evaluation must not derail current managed-beta priorities or weaken the
  canon that control plane + workflows + domain portability are more important
  than the assistant shell itself

## Root Constraint / Invariant

- OpenClaw remains bridge/runtime-shell territory, not the permanent core
- Shopify domain logic portability remains a hard requirement
- any runtime experiment must preserve private deployment and trust-boundary goals
- no production pivot should happen from a repo/README impression alone

## Assumptions To Test

- NemoClaw meaningfully improves runtime trust posture or operator ergonomics
  relative to the current OpenClaw bridge host
- NemoClaw is more relevant for self-hosted/high-trust tiers than for the core
  hosted SaaS path
- the repo's long-term architecture does not need to change even if NemoClaw is
  adopted for a narrow tier

## Smallest Learning Slice

Produce a concrete decision memo and recommendation matrix for NemoClaw using
the referenced repo plus local canon, with enough evidence to decide whether a
deeper spike is warranted.

## Thin-Slice Scope

- inspect `NVIDIA/NemoClaw` as a runtime/distribution/security option
- map it against the local vision, migration path, reference architecture, and
  hosted-beta sequence
- score it with an explicit decision rubric covering trust-boundary improvement,
  runtime maturity, roadmap fit, lock-in impact, hosted-beta fit, and
  self-hosted/private-tier fit
- produce a recommendation: now / later / never
- if the answer is "later", define the exact evaluation shape for a future spike

## Out Of Scope

- adopting NemoClaw in production
- migrating the hosted beta onto NemoClaw
- changing the long-term platform architecture
- implementing a NemoClaw adapter or deployment pipeline
- changing current hosted-beta priorities unless the evaluation proves urgent value

## Affected Areas

- Files:
  - `.handoff/CURRENT.md`
  - `.handoff/BACKLOG.md`
  - possibly a future research or decision note if the conclusion is durable
- Systems:
  - architecture direction
  - bridge-runtime evaluation
  - self-hosted/private tier positioning
- Trust boundaries:
  - runtime sandboxing and execution posture
  - private deployment assumptions
  - assistant-shell versus control-plane boundary

## References

### Internal

- Relevant `research/` docs:
  - `research/05-full-product-vision.md`
  - `research/18-production-architecture-and-migration-path.md`
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
  - `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`
- Relevant `docs/engineering/` docs:
  - `docs/engineering/01-product-doctrine.md`
  - `docs/engineering/02-engineering-doctrine.md`
  - `docs/engineering/10-development-loop.md`
- Relevant local code:
  - none required for the draft packet itself

### External

- Official docs:
  - `https://github.com/NVIDIA/NemoClaw`
  - primary NemoClaw README / installation / runtime-security / maturity notes
- Reference implementations / repos / examples:
  - `https://github.com/NVIDIA/NemoClaw`
- Other supporting sources:
  - primary-source statements about NemoClaw alpha status, operator approvals,
    and sandbox/policy controls

## Acceptance Criteria

- the packet answers whether NemoClaw should be adopted now, later, or never
- the recommendation is tied explicitly to the local canon, not only to NemoClaw's README
- the packet makes clear whether NemoClaw is a hosted-core fit, a narrow-tier fit,
  or only a comparison/reference path
- if the conclusion is "later", the packet names the exact follow-up spike shape
  and success criteria
- the packet includes a scored decision rubric with, at minimum:
  - trust-boundary improvement versus the current OpenClaw bridge host
  - runtime maturity / production-readiness
  - fit with `research/18`, `22`, and `29`
  - lock-in or migration-cost impact
  - hosted managed-beta fit
  - self-hosted/private-tier fit
- the recommendation uses explicit thresholds:
  - `adopt now` requires no canon conflict, no critical unknowns, and strong
    scores for both maturity and hosted managed-beta fit
  - `adopt later` is allowed only if NemoClaw shows clear narrow-tier or bridge
    value but fails the maturity or hosted-core bar today
  - `never` applies if it adds no material bridge/self-hosted advantage or
    increases lock-in / architectural drift

## Tests And Evals

- Tests to add or update:
  - none for the draft packet
- Evals or scenarios to add or run:
  - architecture fit review against `research/18`, `22`, and `29`
- Integration or boundary checks:
  - verify whether NemoClaw changes only the runtime shell or also impacts
    control-plane / workflow / tenancy assumptions
- Minimum evidence set:
  - local canon: `research/05`, `18`, `22`, and `29`
  - primary NemoClaw repo evidence for runtime model, security controls,
    operator approval posture, install/deployment assumptions, and maturity status
  - explicit comparison against the current hardened OpenClaw bridge-host model
- Follow-up spike gate if recommendation is `later`:
  - the future spike packet must define environment, baseline for comparison,
    success metrics, failure criteria, rollback path, timebox, and expected
    artifacts/evidence
- Manual smoke checks:
  - none for the draft packet

## Deployment Impact

- Runtime or infrastructure impact:
  - none at draft stage
- Config or secret impact:
  - none at draft stage
- Observability impact:
  - none at draft stage

## Rollback Plan

If the packet is rejected, reset `.handoff/CURRENT.md` to idle or replace it
with the next approved packet draft. No runtime changes are involved.

## Notes / Discussion

- `[Owner] 2026-03-25T18:55:26Z` Requested a concrete `WP-025` draft to evaluate
  NemoClaw against the repo's vision and architecture.
- `[Codex] 2026-03-25T18:55:26Z` Initial draft. Intended outcome is a bounded
  architecture/product decision, not a runtime pivot.
- `[OpenCode] 2026-03-25T19:06:34Z` Review summary provided by owner: packet is
  directionally correct and aligned with canon, but changes are requested before
  approval because the decision rubric, evidence requirements, and follow-up
  spike gate are not yet explicit enough for a decision-grade recommendation.
- `[Codex] 2026-03-25T19:06:34Z` Updated the draft in response to the OpenCode
  review. Added a measurable decision rubric, a minimum evidence set using
  primary NemoClaw sources plus local canon, and explicit threshold/gating rules
  for any future `later` spike recommendation.
- `[Owner] 2026-03-25T19:12:19Z` Approved scope. Proceed with the NemoClaw
  evaluation.
- `[Codex] 2026-03-25T19:12:19Z` Evaluation complete; moving packet to
  `review-requested`.

  Recommendation:
  - `adopt later` as a bounded bridge-runtime or self-hosted/private-tier
    experiment only
  - `do not adopt now` for the managed hosted-beta core
  - `do not treat NemoClaw as a platform pivot`

  Scored rubric (1-5, higher is better):
  - trust-boundary improvement versus current OpenClaw bridge host: `4/5`
  - runtime maturity / production readiness: `1/5`
  - fit with `research/18`, `22`, and `29`: `3/5` if treated as bridge-only,
    `1/5` if treated as a hosted-core replacement
  - lock-in / migration-cost impact: `2/5` for mainline adoption, `3/5` for a
    narrow experimental tier
  - hosted managed-beta fit: `1/5`
  - self-hosted/private-tier fit: `4/5`

  Decision threshold result:
  - `adopt now`: fails because primary-source NemoClaw material explicitly says
    alpha / early preview / not production-ready, which blocks the maturity and
    hosted-beta bars
  - `adopt later`: passes as a narrow experiment because NemoClaw appears to
    improve runtime sandboxing, policy-controlled egress/filesystem access, and
    operator approval flow without changing the canon that OpenClaw remains a
    bridge runtime
  - `never`: does not apply yet because there is plausible value for self-hosted
    or high-trust bridge deployments

  Minimum evidence gathered:
  - local canon: `research/05`, `18`, `22`, and `29`
  - primary NemoClaw repo evidence:
    - repo describes NemoClaw as a reference stack for running OpenClaw in
      NVIDIA OpenShell
    - README states alpha / early preview starting 2026-03-16 and explicitly
      says not production-ready
    - runtime model uses a sandboxed OpenClaw environment with declarative
      policy over network, filesystem, process, and inference routing
    - operator approvals are surfaced through OpenShell when the agent reaches
      unlisted endpoints
    - credentials stay on the host while the sandbox sees only routed inference
      endpoints

  Conclusion:
  - NemoClaw can strengthen the bridge shell
  - it does not replace the control plane, durable workflow, policy broker, or
    Shopify-core extraction work that remain central to the product architecture

  Exact follow-up spike shape if pursued later:
  - environment: one disposable comparison host or local lab environment
  - baseline: current hardened OpenClaw bridge-host deployment
  - success metrics:
    - materially stronger runtime/network/filesystem constraint story
    - no increase in migration lock-in for Shopify-core extraction
    - acceptable operator ergonomics for setup, policy changes, and recovery
    - no requirement to rewrite domain logic
  - failure criteria:
    - production-alpha churn blocks reliable evaluation
    - runtime assumptions conflict with private hosted tenant model
    - operational complexity exceeds the security gain
  - rollback path:
    - delete the comparison environment and keep current bridge-host model as
      the only active path
  - timebox:
    - one thin spike packet only
  - expected artifacts:
    - comparison matrix, operator notes, trust-boundary deltas, and final
      recommendation
- `[Owner] 2026-03-25T23:59:27Z` Close-out approved. Archive the packet and keep
  the recommendation as guidance only; no runtime roadmap change is authorized
  from `WP-025` alone.
