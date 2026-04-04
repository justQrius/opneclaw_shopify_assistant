# Implementation Development Principles

Use this document when the repo is in active implementation mode.

## Principles

1. Build from the target product experience first, then use canon and reference
   implementations to work downward.
2. Refresh unstable technical facts from current official documentation before
   coding against them.
3. Prefer runtime-native and existing OSS capability before custom architecture.
4. Prefer thin, reversible slices over broad rewrites.
5. Use TDD for deterministic logic and eval-driven development for agent
   behavior.
6. Integrate early against real boundaries instead of relying on mocks as the
   only validation story.
7. Keep the user or operator outcome explicit in each meaningful slice.
8. Add rollback, recovery, traces, auditability, and approval logic in
   proportion to the authority the slice actually exposes.
9. Capture issues and durable lessons while implementing so the next session
   does not rediscover them.

## Rules

- no non-trivial implementation work without an active packet in
  `.handoff/CURRENT.md`
- require packets to name:
  - target operator workflow and ideal product outcome
  - user / job to be done
  - user outcome / UX constraint
  - root constraint / invariant
  - assumptions to test
  - smallest learning slice
  - native runtime / official ecosystem options evaluated first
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
