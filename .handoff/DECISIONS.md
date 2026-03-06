# Decision Log

Append-only. Once a decision is recorded here, it stands unless the owner
explicitly reopens it. Format: date, decision, rationale, participants.

---

## Decisions

### D001 — Collaboration process established (2026-03-03)

**Decision:** Adopt the three-party consensus workflow (Claude Code + Codex + Owner)
with `.handoff/` as the shared coordination layer.

**Rationale:** Clear role separation (planner/reviewer vs implementor/reviewer vs approver),
filesystem-based handoff works for both agents, consensus requirement prevents
misaligned work.

**Participants:** Claude Code, Owner

### D002 — Engineering operating system established (2026-03-06)

**Decision:** Use a lightweight file-based engineering system with three layers:
`research/` for strategy and doctrine, `docs/engineering/` for working rules,
and `.handoff/` for active coordination, reviews, releases, and work packets.

**Rationale:** The project now has enough research and multiple coding agents
working in the same repo. A small operating system is needed so development stays
aligned with the vision, uses external sources deliberately, ships thin slices,
and preserves review, deployment, and release discipline without creating heavy
process overhead.

**Participants:** Codex, Owner
