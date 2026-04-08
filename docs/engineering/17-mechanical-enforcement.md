# Mechanical Enforcement

Use this document when the repo wants stronger guarantees than doctrine and
review alone can provide.

## Purpose

Mechanical enforcement turns the most important workflow rules into repo-local
scripts and CI checks so contributors and reviewers share the same baseline.

## First Enforcement Layer

- `scripts/audit_repo.py`
  Validates the current harness structure, active packet shape, and durable log linkage.
- `scripts/check_packet_scope.py`
  Inspects the current git working tree for obvious packet, scope, and durable
  log hygiene violations, including warnings for undeclared file touches.
- `scripts/check_agent_drift.py`
  Ensures `AGENTS.md` and `CLAUDE.md` remain aligned in shared structure and repo invariants.
- `scripts/packet_transition.py`
  Applies packet-status changes consistently without hand-editing timestamps.
- `scripts/validate_evidence.py`
  Verifies that review-grade evidence artifacts exist before review/close-out.
- `scripts/scan_recurring_findings.py`
  Surfaces repeated review patterns so they can be promoted into guardrails.
- `scripts/run_project_checks.py`
  Runs stack-aware project checks from one entrypoint.
- `Taskfile.yml`
  Provides stable local entrypoints for `task check:harness`, `task check:project`,
  and `task check`.
- `.github/workflows/harness-checks.yml`
  Runs harness checks and project checks in CI through the same task entrypoints.

## Repo-Specific Rules

- allow the explicit idle state of `No active work packet.` when no work is in
  progress
- allow packet close-out diffs with an idle `CURRENT.md` only when the archive
  copy and review log are updated in the same change
- fail if non-trivial local changes exist without an active packet in an
  approved working state
- fail on clear structural violations; warn on fuzzy scope drift
- use the same repo-local scripts in local development and CI
- treat script failures as blockers unless the owner explicitly accepts an
  exception
- keep the checks small, legible, and easy to update as the harness evolves
- prefer deterministic script entrypoints over repeated manual command bundles
- periodically run `python scripts/scan_recurring_findings.py` to spot findings
  that should graduate into doctrine, templates, or checks

## Review-Linkage Rule

- `review-requested` without a review log entry should warn
- `review-complete` or `done` without a review log entry should fail

This matches the repo's workflow: implementation may finish before the reviewer
has written the durable review entry, but close-out should not happen without
that record.
