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

**Status: completed on 2026-03-08T04:33:43Z.** Validated on the DigitalOcean
learning host; see `docs/operations/remote-host.md`, `docs/operations/deploy.md`,
and commits `2609507` and `9e37b3f`.

### WP-014 — Telegram Channel Access On Learning Host

**Status: completed and archived (`.handoff/archive/WP-014-done.md`) on 2026-03-08T14:10:38Z.**

### WP-015 — Tenant-Isolated Hosted Deployment Template

**Status: completed and archived (`.handoff/archive/WP-015-done.md`) on 2026-03-08T16:20:00Z.**

### WP-016 — Host-Level Tenant Isolation Hardening

**Status: completed and archived (`.handoff/archive/WP-016-done.md`) on 2026-03-09T02:44:35Z.**

### WP-017 — Hardened Tenant Provisioning MVP

**Status: completed and archived (`.handoff/archive/WP-017-done.md`) on 2026-03-09T06:20:00Z.**

### WP-018 — Operator Onboarding / Provisioning Flow MVP

**Status: completed and archived (`.handoff/archive/WP-018-done.md`) on 2026-03-09T09:05:00Z.**

### WP-019 — Customer Onboarding / Store Connection MVP

**Status: completed and archived (`.handoff/archive/WP-019-done.md`) on 2026-03-10T04:10:00Z.**

## Next Packet

No next packet is drafted yet.

Suggested next focus:

- owner-tenant migration planning from the current learning host shape to the hardened boundary
- replace the hardened-host `gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true` workaround with explicit origin handling or a safer bind model
- reduce operator mediation in onboarding beyond OAuth handoff, while preserving the validated server-side token boundary
