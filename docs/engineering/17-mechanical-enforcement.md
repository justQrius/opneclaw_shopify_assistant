# Mechanical Enforcement

Use this document when the repo wants stronger guarantees than doctrine and
review alone can provide.

## Purpose

Mechanical enforcement turns the most important workflow rules into repo-local
scripts and CI checks so contributors and reviewers share the same baseline.

## First Enforcement Layer

- `scripts/audit_repo.py`
  Validates the current harness structure and the active packet shape.
- `scripts/check_packet_scope.py`
  Inspects the current git working tree for obvious packet, scope, and durable
  log hygiene violations.
- `.github/workflows/harness-checks.yml`
  Runs the same repo-local checks in CI.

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

## Review-Linkage Rule

- `review-requested` without a review log entry should warn
- `review-complete` or `done` without a review log entry should fail

This matches the repo's workflow: implementation may finish before the reviewer
has written the durable review entry, but close-out should not happen without
that record.
