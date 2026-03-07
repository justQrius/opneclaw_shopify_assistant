# Work Packet Backlog

Prioritized queue of work packets. Ordered by gate dependency (G0 before G1, etc.).
Only the top item moves to CURRENT.md when consensus is reached.

---

## Queue

WP-008 is completed and archived (`.handoff/archive/WP-008-done.md`).
WP-009 is completed and archived (`.handoff/archive/WP-009-done.md`).
WP-010 is completed and archived (`.handoff/archive/WP-010-done.md`) on 2026-03-05T15:35:00Z.

### WP-011 — Production Baseline Slice

**Status: completed and archived (`.handoff/archive/WP-011-done.md`) on 2026-03-07T17:15:00Z.**

### WP-012 — Deployment Docs Boundary Cleanup

**Status: completed and archived (`.handoff/archive/WP-012-done.md`) on 2026-03-07T18:50:00Z.**

### WP-013 — First Cloud OpenClaw Bridge Host

Queued immediately after WP-012 per owner direction.

Proposed outcome:

- provision one real cloud host for the current OpenClaw bridge deployment shape
- deploy the current gateway + Shopify assistant plugin to that host
- verify deploy, smoke-check, webhook ingress baseline, and rollback on a real
  remote environment

Suggested gate:

- G1 production-like environment validation

Suggested scope:

- select the narrowest acceptable cloud host shape
- choose the cloud provider explicitly
- choose the remote access model for Codex, Claude Code, OpenCode, and owner
- choose the minimal deployment stack for the first bridge host
- provision one host with the current OpenClaw bridge runtime
- configure secrets and plugin config on-host
- execute the deploy/runbook against the real host
- run remote smoke checks and document outcomes
- perform one controlled rollback rehearsal

Suggested references:

- `.handoff/archive/WP-011-done.md`
- `docs/operations/deploy.md`
- `docs/operations/rollback.md`
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md`
- `research/08-production-deployment.md`
- `research/09-security-and-access.md`
- `research/12-execution-gates-beta-learning-ai-agents.md`
- `research/18-production-architecture-and-migration-path.md`
- `research/28-execution-roadmap-and-program-plan.md`

Suggested non-goals:

- no runtime migration
- no multi-host or multi-tenant rollout
- no control-plane introduction
- no premature infra expansion beyond one real learning host

Notes:

- `[Codex] 2026-03-07T17:20:00Z Queued after the docs-boundary cleanup so the cloud host packet starts with the right operator documentation boundary. This should be the first real remote OpenClaw bridge deployment, not the final production architecture.`
