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
