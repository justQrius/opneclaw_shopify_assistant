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

**Status:** Historical. Superseded in part by D003, which formalizes the current
four-party workflow with OpenCode included explicitly.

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

### D003 — Formal four-party development workflow established (2026-03-06)

**Decision:** Use a four-party repo-level workflow with Claude Code as the
default planner/reviewer, Codex as the default implementor/integrator, OpenCode
as the default parallel execution/investigation lane, and Owner as final approver.
OpenCode may use its own internal agent system, but those subagents do not count
as separate repo-level participants.

**Rationale:** The project now uses multiple coding agents in the same repo and
must be resilient across fresh sessions. The repo-level ownership model needs to
be explicit in files, not only in conversation memory. This keeps planning,
implementation, review, and parallel support clear while preserving the rule
that only one agent owns the main code path at a time.

**Participants:** Codex, Owner
