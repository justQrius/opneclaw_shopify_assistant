# Implementation Development Principles

Use this document when the repo is in active implementation mode.

## Principles

1. Build from canon and reference implementations, not from blank-page
   intuition.
2. Refresh unstable technical facts from current official documentation before
   coding against them.
3. Prefer thin, reversible slices over broad rewrites.
4. Use TDD for deterministic logic and eval-driven development for agent
   behavior.
5. Integrate early against real boundaries instead of relying on mocks as the
   only validation story.
6. Keep the user or operator outcome explicit in each meaningful slice.
7. Treat rollback, recovery, traces, and auditability as development concerns,
   not only operations work.
8. Capture issues and durable lessons while implementing so the next session
   does not rediscover them.

## Rules

- no non-trivial implementation work without an active packet in
  `.handoff/CURRENT.md`
- require packets to name:
  - user / job to be done
  - user outcome / UX constraint
  - root constraint / invariant
  - assumptions to test
  - smallest learning slice
  - official docs and reference implementations reviewed when relevant
  - integration boundaries
  - tests, evals, integration checks, smoke checks, and rollback
- keep related tests with the change
- run at least one integration or boundary check for non-trivial system,
  workflow, or deployment-sensitive changes
- record major issues, repeated friction, and durable lessons in packet notes
  and durable logs when warranted
- prefer scripts, CI checks, and templates over prose when a rule matters on
  every change

## This Repo's Boundary Notes

- OpenClaw plugin changes should stay grounded in the repo's runtime invariants
  captured in `AGENTS.md` / `CLAUDE.md`
- Shopify, OpenClaw, gateway, hosting, and security assumptions should be
  refreshed from official docs when the behavior could have changed
- hosted deployment and rollback work must stay aligned with `docs/operations/`
  rather than conversation memory

## Full-Cycle Note

This document is implementation-centered. Use
`docs/engineering/16-first-principles-and-design-thinking.md` when planning,
research, review, release, or learning capture need the same discipline as
coding.
