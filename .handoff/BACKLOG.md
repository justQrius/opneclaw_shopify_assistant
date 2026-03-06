# Work Packet Backlog

Prioritized queue of work packets. Ordered by gate dependency (G0 before G1, etc.).
Only the top item moves to CURRENT.md when consensus is reached.

---

## Queue

WP-008 is completed and archived (`.handoff/archive/WP-008-done.md`).
WP-009 is completed and archived (`.handoff/archive/WP-009-done.md`).
WP-010 is completed and archived (`.handoff/archive/WP-010-done.md`) on 2026-03-05T15:35:00Z.

### WP-011 — Production Baseline Slice

Recommended next packet based on `research/28-execution-roadmap-and-program-plan.md`.

Proposed outcome:

- establish one repeatable, observable, production-like deploy/verify/rollback
  path for the current Shopify assistant

Suggested gate:

- G0 / G1 foundation work, with production-baseline focus

Suggested scope:

- define the narrow target deployment path for the current implementation
- harden the minimum runtime, config, and secret assumptions for that path
- add deployment smoke checks and operator verification steps
- define rollback expectations for the first production-like slice
- avoid new OpenClaw-specific coupling unless strictly necessary

Suggested references:

- `research/08-production-deployment.md`
- `research/09-security-and-access.md`
- `research/12-execution-gates-beta-learning-ai-agents.md`
- `research/18-production-architecture-and-migration-path.md`
- `research/28-execution-roadmap-and-program-plan.md`
- `docs/engineering/10-development-loop.md`

Suggested non-goals:

- broad feature expansion
- major runtime migration
- speculative platform work not required for the first deployment loop

Notes:

- `[Codex] 2026-03-06T20:38:39Z Proposed as the first post-research execution packet. Claude should turn this into the formal CURRENT.md draft using .handoff/templates/work-packet.md.`
