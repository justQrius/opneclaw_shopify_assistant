# Current Work Packet

## Header

- Packet ID: WP-012
- Title: Deployment Docs Boundary Cleanup
- Status: done
- Gate: G0 / G1 documentation and operating-model hygiene
- Owner: approved 2026-03-07T18:20:00Z
- Driver agent: Codex
- Reviewer agent: Claude Code
- Parallel support agent: OpenCode (if needed)
- Support scope: none expected — this is a docs-only move
- Research/design support: Claude Code
- Created: 2026-03-07T18:00:00Z
- Updated: 2026-03-07T18:50:00Z
- Completed: 2026-03-07T18:50:00Z

## Problem

WP-011 added a deployment runbook and rollback procedure to
`extensions/shopify-assistant/SKILL.md`. That was the right deliverable at the
time, but the wrong permanent home. SKILL.md is the plugin's user/operator
guide — it should cover plugin configuration, agent interaction, and
plugin-scoped troubleshooting. It should not be the bridge-stack operations
manual.

The sections that don't belong in SKILL.md:

- "Production-Like Deployment Runbook" (lines 522-605) — covers host prep,
  repo cloning, gateway restart, secrets/env injection, smoke checks, and
  webhook ingress baseline. These are bridge-stack operator concerns, not
  plugin configuration.
- "Rollback Procedure" (lines 607-631) — covers git checkout, tsx cache clear,
  gateway restart, and rollback verification. Also bridge-stack scoped.

Leaving them in SKILL.md creates three problems:

1. Future operators looking for deployment docs won't look inside a plugin
   directory first.
2. When the runtime migrates away from OpenClaw (research/18), the deployment
   docs will change completely while SKILL.md plugin guidance should remain
   stable.
3. WP-013 (first cloud host) should reference repo-level ops docs, not dig
   through plugin internals.

## Vision Link

- research/20 Axiom 7: "The platform is shared, domains are modular" —
  deployment docs belong to the platform/ops layer, not the domain plugin.
- research/22 Layer separation — deployment is infrastructure, not domain
  package.
- research/28 Phase A: the production baseline should be documented at the
  right level for the next phase (cloud host provisioning).
- docs/engineering/10: development loop step 10 says "fold learning back into
  the repo" at the appropriate level.

## Hypothesis

If we move deployment/rollback docs to a repo-level ops location and keep
SKILL.md plugin-focused, then:

1. WP-013 (first cloud host) starts with correctly scoped operator docs
2. Future runtime migration (research/18) can update ops docs without touching
   the plugin guide
3. New agents/operators find deployment docs at the expected repo level

## Thin-Slice Scope

This is a documentation-only packet. No code changes, no behavior changes.

### 1. Create repo-level operations docs

- Create `docs/operations/deploy.md` covering:
  - Host preparation (prerequisites, directory layout)
  - Repo placement and dependency install
  - Secrets and config setup (`~/.openclaw/.env`, `~/.openclaw/openclaw.json`)
  - Deploy/update procedure (tsx cache clear, gateway restart)
  - Operator smoke check (`scripts/smoke-check.sh`)
  - Webhook ingress baseline
- Create `docs/operations/rollback.md` covering:
  - Rollback to previous known-good revision
  - Rollback verification
  - Rollback notes (no schema changes, no data migrations)

### 2. Remove deployment/rollback sections from SKILL.md

- Remove "Production-Like Deployment Runbook" section (lines 522-605)
- Remove "Rollback Procedure" section (lines 607-631)
- Add a brief cross-reference: "For deployment and rollback of the OpenClaw
  bridge stack, see `docs/operations/`."

### 3. Update cross-references

- Update `scripts/README.md` if it references SKILL.md for deployment context
- Update `CLAUDE.md` project layout section to include `docs/operations/`
- Update `AGENTS.md` project layout section to include `docs/operations/`
  (CLAUDE.md and AGENTS.md must stay semantically aligned per CLAUDE.md rules)
- Ensure `.handoff/BACKLOG.md` WP-013 references point to the new location

## Out Of Scope

- No code changes to the plugin or gateway
- No behavior changes
- No new tests (this is docs-only)
- No host provisioning (that's WP-013)
- No cloud deployment execution
- No changes to the plugin's setup steps (Steps 1-6 in SKILL.md stay as-is)

## Affected Areas

- Files:
  - New: `docs/operations/deploy.md`
  - New: `docs/operations/rollback.md`
  - `extensions/shopify-assistant/SKILL.md` (remove deployment/rollback sections,
    add cross-reference)
  - `scripts/README.md` (update references if needed)
  - `CLAUDE.md` (add `docs/operations/` to project layout)
  - `AGENTS.md` (add `docs/operations/` to project layout, keep aligned with CLAUDE.md)
  - `.handoff/BACKLOG.md` (update WP-013 references)
- Systems: none — docs only
- Trust boundaries: none — docs only

## References

### Internal

- Relevant `research/` docs:
  - `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md` — Axiom 7 (platform shared, domains modular)
  - `research/22-reference-architecture-for-a-private-personal-assistant-platform.md` — layer separation
  - `research/28-execution-roadmap-and-program-plan.md` — Phase A baseline
- Relevant `docs/engineering/` docs:
  - `docs/engineering/10-development-loop.md` — fold learning back at the right level
- Relevant local code:
  - `extensions/shopify-assistant/SKILL.md` — current location of deployment docs
  - `scripts/smoke-check.sh` — referenced by deployment runbook
  - `scripts/README.md` — may reference SKILL.md
- Relevant `.handoff/` docs:
  - `.handoff/archive/WP-011-done.md` — source of the deployment/rollback content

### External

- None required for this slice

## Acceptance Criteria

- [ ] `docs/operations/deploy.md` exists with complete deployment runbook
      content (equivalent to the current SKILL.md section, not reduced)
- [ ] `docs/operations/rollback.md` exists with complete rollback procedure
      content
- [ ] SKILL.md no longer contains host/gateway deployment or rollback sections
- [ ] SKILL.md contains a cross-reference to `docs/operations/` for deployment
- [ ] `CLAUDE.md` project layout includes `docs/operations/`
- [ ] `AGENTS.md` project layout includes `docs/operations/` (aligned with CLAUDE.md)
- [ ] All internal cross-references are updated (scripts/README.md, backlog)
- [ ] No code changes in this packet

## Tests And Evals

- Tests to add or update: none (docs-only)
- Evals or scenarios: none
- Manual smoke checks:
  - Verify all markdown links in the new docs resolve correctly
  - Verify SKILL.md still reads coherently as a plugin-focused guide
  - Verify an operator can find deployment docs starting from CLAUDE.md or
    the repo root

## Deployment Impact

- Runtime or infrastructure impact: none
- Config or secret impact: none
- Observability impact: none

## Rollback Plan

This is a docs-only change. Rollback is `git revert <commit>`.

## Notes / Discussion

- `[Codex] 2026-03-07T17:20:00Z (from BACKLOG.md) Added after WP-011 close-out. This packet exists to correct the doc boundary: plugin SKILL.md should not be the general OpenClaw bridge deployment runbook. Keep it narrow and agent/plugin-facing.`
- `[Claude] 2026-03-07T18:00:00Z Drafted WP-012 from BACKLOG.md. Scope is deliberately narrow: move existing content to the right location, add cross-references, no code changes. The content itself (deployment runbook, rollback procedure) is already written and reviewed in WP-011 — this packet only moves it. Target location is docs/operations/ which is a new directory at the repo level, parallel to docs/engineering/. Ready for Codex feasibility review and Owner approval.`
- `[Codex] 2026-03-07T18:10:00Z Feasibility review: packet is implementable and correctly thin. One scope correction is needed before approval: because AGENTS.md and CLAUDE.md are required to stay semantically aligned, the cross-reference/layout update cannot be CLAUDE.md-only. Add AGENTS.md to the affected files and acceptance criteria so both bootstrap docs point to docs/operations/ consistently. No other blocking issues found.`
- `[Claude] 2026-03-07T18:15:00Z Addressed Codex clarification: added AGENTS.md to thin-slice scope (section 3), affected areas, and acceptance criteria. Both bootstrap docs will be updated together. Packet is ready for Owner approval.`
- `[Owner] 2026-03-07T18:20:00Z Approved WP-012. Proceed with implementation.`
- `[Codex] 2026-03-07T18:35:00Z Implementation complete and packet moved to review-requested. Created repo-level ops docs at docs/operations/deploy.md and docs/operations/rollback.md, removed the bridge-stack deployment/rollback runbook from extensions/shopify-assistant/SKILL.md, added a docs/operations cross-reference there, aligned AGENTS.md and CLAUDE.md project layout with docs/operations/, updated scripts/README.md to point operators at the new deploy doc, and updated BACKLOG.md so WP-013 references the new operator-doc location. Verification was documentation-only: file/reference checks completed, no code or tests changed in this packet.`
- `[Claude] 2026-03-07T18:45:00Z Review complete. Approve. Clean docs-only move, content preserved with minor appropriate improvements, all cross-references updated, both bootstrap files aligned.`
- `[Owner] 2026-03-07T18:50:00Z Final approval confirmed. WP-012 closed and ready for commit.`
