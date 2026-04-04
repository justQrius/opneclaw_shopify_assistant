# Current Work Packet

## Header

- Packet ID: `WP-042`
- Title: Vision-First Runtime-Native Doctrine Realignment
- Status: in-progress
- Gate: Phase C — repo-wide doctrine and planning reset
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: doctrine review, packet-sequence critique, runtime-ecosystem sourcing challenge
- Research/design support: `37`, `39`, `40`, `41`, `42`, `43`, `44`, `45`, `D020`, `D021`, `D022`
- Created: `2026-04-03T18:05:00Z`
- Updated: `2026-04-04T09:24:00Z`

## Problem

The repo's doctrine, packet planning, and architecture framing no longer match
the owner's intended way of building:

- vision and user experience first
- no artificial cap on ambition
- Hermes/OpenClaw and their ecosystems used as strong native product surfaces
- architecture, security, privacy, and reliability primitives added by proven
  need instead of being built ahead of product pressure

Recent packet and decision history still contained a partially architecture-
first mindset, including active packet framing that no longer matches this
direction.

## User / Job To Be Done

The repo itself needs to become aligned with the new build philosophy so future
research, planning, packet drafting, implementation, and review all reason from
the same product-first, runtime-native-first model.

## Vision Link

- `research/05-full-product-vision.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `.handoff/DECISIONS.md`

## Hypothesis

If the canonical doctrine, current decisions, packet queue, and research index
all reflect the new philosophy explicitly, future work will stop drifting back
into architecture-first narrowing.

## User Outcome / UX Constraint

- Future work should start from the strongest merchant/operator experience.
- The repo should not claim an active packet shape that conflicts with the new
  doctrine.
- The new doctrine should be easy for future agents to find quickly.

## Root Constraint / Invariant

- This packet is doctrine and planning realignment only.
- No product behavior or authority surface is being expanded here.
- Historical docs remain intact where useful, but canonical references must be
  updated where they would otherwise mislead future work.

## Assumptions To Test

1. A dedicated runtime-native doctrine note is better than scattering the shift
   across many small notes only.
2. Canonical engineering docs and handoff files are the minimum set that must
   change to alter repo behavior durably.
3. The current controller-shaped `WP-039` framing should be reset rather than
   treated as the active mainline.

## Smallest Learning Slice

Add one new durable doctrine note, update the canonical engineering docs and
research index to point to it, record the shift in the decision log, and reset
the packet queue away from the old active shape.

## Thin-Slice Scope

### M0 — Doctrine Note

- Add a durable research note capturing the new vision-first, runtime-native
  build philosophy.

### M1 — Canonical Engineering Doc Realignment

- Update the core engineering docs so product-first, runtime-native-first, and
  demand-pulled architecture are explicit.

### M2 — Decision Log And Packet Queue Realignment

- Record the shift in `.handoff/DECISIONS.md`
- reset the packet layer away from the old active `WP-039` shape
- rewrite the next queued packet outlines to match the new doctrine

### M3 — Research/Developer Entry-Point Realignment

- Update `research/INDEX.md`, `AGENTS.md`, and key research bridge docs so
  future sessions see the new doctrine quickly.

## Out Of Scope

- New runtime/tool implementation
- New authority primitives
- Review/close-out of this packet

## Affected Areas

- Files:
  - `docs/engineering/*`
  - `.handoff/DECISIONS.md`
  - `.handoff/BACKLOG.md`
  - `.handoff/CURRENT.md`
  - `research/INDEX.md`
  - `research/05-full-product-vision.md`
  - `research/28-execution-roadmap-and-program-plan.md`
  - `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
  - `research/41-merchant-operator-product-synthesis.md`
  - `research/42-vision-first-runtime-native-doctrine.md`
  - `AGENTS.md`
- Systems:
  - repo doctrine and packet system only
- Trust boundaries:
  - unchanged

## References

### Internal

- `research/05-full-product-vision.md`
- `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
- `research/37-production-agentic-commerce-reality-check.md`
- `research/39-merchant-capability-map-peace-of-mind.md`
- `research/40-merchant-capability-implementation-map.md`
- `research/41-merchant-operator-product-synthesis.md`
- `.handoff/DECISIONS.md`

### External

- Official docs:
  - none; this packet is repo doctrine alignment based on already captured research
- Reference implementations / repos / examples:
  - none
- Other supporting sources:
  - none

## Acceptance Criteria

- [ ] A durable doctrine note exists for the vision-first runtime-native shift.
- [ ] Core engineering docs reflect the new philosophy explicitly.
- [ ] The decision log records the shift durably.
- [ ] The packet queue no longer pretends the old active packet shape is still correct.
- [ ] Entry-point docs point future sessions to the new doctrine.
- [ ] Harness checks pass.

## Tests And Evals

- Tests to add or update:
  - none
- Evals or scenarios to add or run:
  - none
- Integration or boundary checks:
  - `python scripts/audit_repo.py .`
  - `python scripts/check_packet_scope.py .`
- Manual smoke checks:
  - verify `CURRENT.md` packet shape passes harness
  - verify backlog/current/decisions/doc links are internally consistent

## Deployment Impact

- Runtime or infrastructure impact:
  - none
- Config or secret impact:
  - none
- Observability impact:
  - none

## Rollback Plan

- Revert the doctrine/backlog/current/research changes in one docs-only rollback.

## Notes / Discussion

- `[Owner] 2026-04-03T18:05:00Z` Update and realign the repo for the new philosophy: vision and user experience first, no limit for the vision, use Hermes/OpenClaw and existing capabilities fully first, and add architecture primitives only where proven necessary.`
- `[Codex] 2026-04-03T18:05:00Z` Opened this packet so the doctrine realignment work is tracked honestly in the repo. This packet supersedes the old active `WP-039` controller-first framing at the planning level; the new queue shape lives in `BACKLOG.md` and the new durable doctrine lives in `research/42-vision-first-runtime-native-doctrine.md`.`
- `[Codex] 2026-04-03T21:16:00Z` Retrofitted the repo against the updated engineering-harness skill. Added the now-expected harness utilities (`scripts/packet_transition.py`, `scripts/validate_evidence.py`, `scripts/check_agent_drift.py`, `scripts/run_project_checks.py`), updated mechanical-enforcement docs and the harness CI workflow to use the unified project-check path, and synced `AGENTS.md` / `CLAUDE.md` on the new doctrine block. Validation is green: repo-local harness checks pass, `npm test` passes, `python scripts/run_project_checks.py . --include-project` passes, and the upstream harness audit now reports `Status: complete`. Remaining optional harness items are still optional (`Taskfile.yml`, `scripts/scan_recurring_findings.py`).`
- `[Codex] 2026-04-03T21:33:00Z` Added `research/43-day-in-the-life-shopify-owner-before-ai-vs-with-ai-operator.md` as a durable UX/product-surface anchor. The note captures the owner's day/week before AI, the target emotional and operational shift with a real AI operator, and the product implications for future merchant-workflow planning. Updated `research/INDEX.md` so future sessions can find it directly from the merchant-perspective reading path.`
- `[Codex] 2026-04-03T21:39:00Z` Consolidated Claude's stronger merchant-life framing into `research/43`. The note now includes a more concrete weekly narrative, a sharper Monday-morning operator example, the core before/after shift table, and the five-role model for the operator (`memory`, `hands`, `strategist`, `proxy`, `peace`). This makes `43` a better UX standard for future product-surface and workflow design.`
- `[Codex] 2026-04-03T21:47:00Z` Added `research/44-merchant-operator-workflows-and-product-surface.md` to bridge the merchant-life vision into concrete product design. The new note defines the core operator surface modes (`brief`, `investigate`, `prepare`, `approve`, `run`), the seven owner workflows that matter most, the ideal Telegram surface behavior, the capability families implied by those workflows, and the recommended first implementation sequence. Updated `research/INDEX.md` to make `44` part of the merchant/product-surface reading path.`
- `[Codex] 2026-04-04T09:18:00Z` Refined the merchant-surface framing so workflows and modes are no longer treated as hard UX boundaries. Updated `44` to position them as design scaffolding only, added explicit open-ended entry points, emergent merchant-specific workflows, and a personalization/routine plane, and adjusted `41`, `42`, and `research/INDEX.md` so future planning stays aligned with an open-ended agentic surface rather than a workflow wizard model.`
- `[Codex] 2026-04-04T09:24:00Z` Added `research/45-open-ended-agentic-surface-and-emergent-routines.md` as the explicit product principle behind the recent corrections. The new note makes arbitrary merchant entry, broad capability use, merchant-specific memory, routine suggestion, and durable personalized routines first-class concepts, so future work does not drift back toward fixed workflow or fixed mode UX. Updated `research/INDEX.md` to surface `45` directly in the merchant/operator reading paths.`
