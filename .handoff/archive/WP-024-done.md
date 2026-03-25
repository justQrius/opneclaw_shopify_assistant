# Current Work Packet

## Header

- Packet ID: `WP-024`
- Title: Engineering Harness Retrofit And Enforcement Baseline
- Status: done
- Gate: `research/28` Phase B support work - keep the repo's multi-agent
  implementation loop deterministic as active hosted-beta work continues
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional - isolated investigation only)
- Support scope: optional isolated validation or packet-review support; does
  not own the main code path
- Research/design support: `$engineering-harness`
- Created: `2026-03-25T16:20:39Z`
- Updated: `2026-03-25T16:58:41Z`

## Problem

The repo already has the three-layer engineering system and durable handoff
logs, but the harness is still missing the implementation-phase doctrine, the
first-principles/design-thinking doctrine, and the first mechanical enforcement
layer. That leaves a gap between "the workflow says packets and durable logs
matter" and "the repo can actually guide and validate those expectations."

The current packet template also does not encode the newer fields the harness
now expects for implementation work: user job, UX constraint, root constraint,
assumptions, and the smallest learning slice. Without those sections, packet
quality depends too much on memory and reviewer vigilance.

This is a harness coherence problem, not a product feature gap. The repo is
close to complete; it needs a retrofit that preserves the existing OpenClaw /
Shopify operating truth while adding the missing doctrine and checks.

## User / Job To Be Done

The multi-agent delivery team needs the repo itself to answer three questions
reliably:

1. what must be documented before implementation starts
2. what minimum structure a packet must contain
3. what repo-local checks should fail when harness hygiene drifts

That job matters most during active implementation and review, when the cost of
missing packet fields or stale process assumptions is highest.

## Vision Link

- `research/28-execution-roadmap-and-program-plan.md`: active implementation
  now depends on a repeatable engineering loop, not ad hoc session memory.
- `docs/engineering/01-product-doctrine.md`: thin, reversible slices and
  reliability-first development apply to the engineering system itself.
- `docs/engineering/02-engineering-doctrine.md`: one driver, one reviewer, and
  durable decision capture only work if the repo makes those expectations
  explicit and checkable.
- `docs/engineering/10-development-loop.md`: this retrofit strengthens Step 2
  (frame the work packet), Step 5 (tests/evals/integration checks), and Step 10
  (fold learning back into the repo).

## Hypothesis

If we add the missing implementation and first-principles doctrine, expand the
packet template to encode the missing planning fields, and install a simple
repo-local audit/scope-check layer with CI, then the repo will:

- reduce ambiguity about what "ready" means before non-trivial work
- make packet drift and harness hygiene failures visible earlier
- preserve the current four-party workflow without adding heavyweight process

## User Outcome / UX Constraint

Outcome:
- an agent opening this repo can tell, from repo-local docs and checks alone,
  how to frame work, what must be validated, and what durable logs must be
  touched

Constraint:
- the retrofit must preserve the repo's existing packet numbering, durable log
  history, OpenClaw/Shopify runtime guidance, and one-packet-at-a-time workflow
  rather than replacing them with generic scaffold language

## Root Constraint / Invariant

- `.handoff/` remains the system of record for active work, durable reviews,
  releases, and decisions
- only one agent owns the main code path at a time
- no non-trivial implementation work should rely on chat memory instead of repo
  state
- repo-local checks must stay simple enough to run both locally and in CI

## Assumptions To Test

- the current harness gap is primarily structural, not conceptual; adding the
  missing docs and checks is enough to restore coherence
- the repo's "No active work packet." idle state should remain valid when no
  implementation work is in progress
- a lightweight Python + GitHub Actions enforcement layer is sufficient for the
  current repo maturity

## Smallest Learning Slice

Install the missing docs, update the packet template and supporting doctrine,
add repo-local enforcement scripts, run them against this repo, and verify the
skill's own validation path still passes.

## Thin-Slice Scope

- add `docs/engineering/15-implementation-development-principles.md`
- add `docs/engineering/16-first-principles-and-design-thinking.md`
- add `docs/engineering/17-mechanical-enforcement.md`
- retrofit `.handoff/templates/work-packet.md` and the supporting engineering
  docs so packet expectations are consistent
- add `scripts/audit_repo.py` and `scripts/check_packet_scope.py`
- add `.github/workflows/harness-checks.yml`
- record the durable harness decision and the packet notes for this retrofit

## Out Of Scope

- changing product code or hosted deployment behavior
- replacing the existing four-party workflow
- adding branch protection, CODEOWNERS, or supply-chain controls in this slice
- rewriting existing research or operations docs that are already coherent
- auto-generating work packets or durable logs from CI

## Affected Areas

- Files:
  - `.handoff/CURRENT.md`
  - `.handoff/templates/work-packet.md`
  - `.handoff/DECISIONS.md`
  - `AGENTS.md`
  - `CLAUDE.md`
  - `docs/engineering/README.md`
  - `docs/engineering/10-development-loop.md`
  - `docs/engineering/11-definition-of-ready.md`
  - `docs/engineering/12-definition-of-done.md`
  - `docs/engineering/13-review-checklist.md`
  - `docs/engineering/15-implementation-development-principles.md`
  - `docs/engineering/16-first-principles-and-design-thinking.md`
  - `docs/engineering/17-mechanical-enforcement.md`
  - `scripts/README.md`
  - `scripts/audit_repo.py`
  - `scripts/check_packet_scope.py`
  - `.github/workflows/harness-checks.yml`
- Systems:
  - repo-local engineering harness
  - packet template and durable-log workflow
  - GitHub Actions CI for harness checks
- Trust boundaries:
  - no runtime trust boundaries change; this slice affects only development
    process and validation expectations

## References

### Internal

- Relevant `research/` docs:
  - `research/27-research-consolidation-and-canonical-map.md`
  - `research/28-execution-roadmap-and-program-plan.md`
- Relevant `docs/engineering/` docs:
  - `docs/engineering/01-product-doctrine.md`
  - `docs/engineering/02-engineering-doctrine.md`
  - `docs/engineering/10-development-loop.md`
  - `docs/engineering/11-definition-of-ready.md`
  - `docs/engineering/12-definition-of-done.md`
  - `docs/engineering/13-review-checklist.md`
- Relevant local code:
  - `AGENTS.md`
  - `CLAUDE.md`
  - `.handoff/templates/work-packet.md`

### External

- Official docs:
  - `C:/Users/shakt/.codex/skills/engineering-harness/SKILL.md`
  - `C:/Users/shakt/.codex/skills/engineering-harness/references/implementation-phase-principles.md`
  - `C:/Users/shakt/.codex/skills/engineering-harness/references/first-principles-and-design-thinking.md`
  - `C:/Users/shakt/.codex/skills/engineering-harness/references/mechanical-enforcement.md`
- Reference implementations / repos / examples:
  - `C:/Users/shakt/.codex/skills/engineering-harness/assets/templates/docs/engineering/15-implementation-development-principles.md`
  - `C:/Users/shakt/.codex/skills/engineering-harness/assets/templates/docs/engineering/16-first-principles-and-design-thinking.md`
  - `C:/Users/shakt/.codex/skills/engineering-harness/assets/templates/docs/engineering/17-mechanical-enforcement.md`
  - `C:/Users/shakt/.codex/skills/engineering-harness/assets/templates/scripts/audit_repo.py`
  - `C:/Users/shakt/.codex/skills/engineering-harness/assets/templates/scripts/check_packet_scope.py`
- Other supporting sources:
  - `python C:/Users/shakt/.codex/skills/engineering-harness/scripts/audit_harness.py D:/Projects/openclaw_assistant_business`

## Acceptance Criteria

- the three missing engineering docs exist and reflect this repo's current
  workflow rather than generic template language
- the work-packet template includes user job, UX constraint, root constraint,
  assumptions, smallest learning slice, and integration/boundary check markers
- the supporting engineering docs are updated so ready/done/review/development
  guidance matches the retrofitted packet shape
- repo-local scripts validate packet structure and obvious harness hygiene
  issues while allowing the repo's valid idle state of "No active work packet."
- CI runs the repo-local harness checks
- the durable decision log records the new harness baseline
- the retrofit validates successfully with the repo-local checks and documents
  any remaining upstream skill-tooling inconsistencies exposed during scaffold
  smoke validation

## Tests And Evals

- Tests to add or update:
  - none; this slice is docs/scripts/CI only
- Evals or scenarios to add or run:
  - run `python scripts/audit_repo.py .`
  - run `python scripts/check_packet_scope.py .`
- Integration or boundary checks:
  - run the engineering-harness `audit_harness.py` against this repo after the
    retrofit
  - run `bootstrap_harness.py` against a temporary repo to confirm scaffold
    generation still works
  - run the skill's `quick_validate.py` against the installed skill
- Manual smoke checks:
  - confirm `.handoff/CURRENT.md` is packet-shaped and references the updated
    template sections
  - confirm the new CI workflow points at the repo-local scripts

## Deployment Impact

- Runtime or infrastructure impact:
  - none for the Shopify assistant runtime or hosted deployment
  - additive GitHub Actions workflow for repository validation
- Config or secret impact:
  - none
- Observability impact:
  - harness drift becomes visible through local script failures and CI results

## Rollback Plan

Revert the harness files in git:

1. remove the new docs, scripts, and workflow
2. restore the previous packet template and supporting engineering docs
3. remove the durable decision entry for this retrofit if the baseline is fully
   abandoned

The slice is docs/scripts/CI only; rollback does not affect production runtime
state.

## Notes / Discussion

- `[Owner] 2026-03-25T16:20:39Z` Requested engineering-harness retrofit.
- `[Codex] 2026-03-25T16:20:39Z` Audit complete. Existing harness is mostly
  present; missing pieces are the implementation-phase doctrine, the
  first-principles/design-thinking doctrine, the first mechanical enforcement
  layer, and the corresponding packet-template updates.
- `[Codex] 2026-03-25T16:20:39Z` Starting retrofit on the approved scope:
  template/doctrine alignment first, then repo-local enforcement scripts and CI,
  then validation.
- `[Codex] 2026-03-25T16:27:07Z` Implementation complete; moving packet to
  `review-requested`.

  Completed scope:
  - added `docs/engineering/15`, `16`, and `17`
  - retrofitted the shared work-packet template with user-job / UX-constraint /
    root-constraint / assumptions / learning-slice fields plus integration-check
    markers
  - aligned `README`, development loop, ready/done, review checklist,
    `AGENTS.md`, `CLAUDE.md`, and `scripts/README.md` with the stronger harness
  - added repo-local enforcement scripts and `.github/workflows/harness-checks.yml`
  - recorded the durable harness decision in `D012`

  Verification performed:
  - `python scripts/audit_repo.py .`
  - `python scripts/check_packet_scope.py .`
  - `python -m py_compile scripts/audit_repo.py scripts/check_packet_scope.py`
  - `python C:/Users/shakt/.codex/skills/engineering-harness/scripts/audit_harness.py D:/Projects/openclaw_assistant_business`
  - `python C:/Users/shakt/.codex/skills/.system/skill-creator/scripts/quick_validate.py C:/Users/shakt/.codex/skills/engineering-harness`
  - `python .\\scripts\\bootstrap_harness.py D:\\Projects\\openclaw_assistant_business\\tmp\\harness-bootstrap-smoke --project-name "Test Project"`

  Notes:
  - the upstream harness scaffold bootstrap created the expected files in the
    temporary repo, but the subsequent upstream `audit_harness.py` run reported
    false missing-file results for that temp scaffold despite those files being
    present on disk. That appears to be a skill-tooling issue, not a repo
    retrofit issue.
- `[Codex] 2026-03-25T16:36:30Z` Packet review correction: narrowed the
  validation claim so the acceptance criteria match the actual evidence. Repo-
  local checks and `quick_validate.py` passed; the temporary scaffold smoke test
  still exposed an unresolved upstream `audit_harness.py` inconsistency, which
  remains documented as external tooling behavior rather than counted as a full
  pass.
- `[Codex] 2026-03-25T16:55:12Z` Addressed review findings in the enforcement
  layer itself. `scripts/check_packet_scope.py` now uses
  `git status --porcelain --untracked-files=all` so newly added harness files
  inside new directories are detected at file granularity, `scripts/audit_repo.py`
  now requires `.github/workflows/harness-checks.yml` as part of the local
  baseline, and the shared work-packet template now includes the
  `review-complete` status that the scripts already accepted.
- `[Codex] 2026-03-25T16:58:41Z` Review complete. No blocking packet or
  enforcement issues remain after the post-review fixes. Added durable review
  entries in `.handoff/REVIEWS.md`, archived the completed packet, and left the
  upstream `audit_harness.py` inconsistency documented as an external tooling
  issue rather than as a repo retrofit defect.
- `[Owner] 2026-03-25T16:58:41Z` Final approval granted. Close out `WP-024` and
  archive the packet.
