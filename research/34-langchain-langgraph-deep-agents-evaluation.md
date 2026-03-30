# LangChain / LangGraph / Deep Agents Ecosystem Evaluation

Strategic evaluation of the [LangChain](https://github.com/langchain-ai) ecosystem
as a potential runtime layer, with focus on
[LangGraph](https://github.com/langchain-ai/langgraph) and
[Deep Agents](https://github.com/langchain-ai/deepagents).

**Date:** 2026-03-30
**Context:** Owner asked about the LangChain ecosystem after the Hermes Agent
evaluation (research/33). This doc updates the earlier LangGraph assessment in
research/16 (2026-03-05) with current state. Codex synthesis to be appended.

**Prior evaluation:** research/16 ranked LangGraph second behind PydanticAI +
Temporal. That assessment noted "more framework gravity than needed" and "tighter
coupling to the LangChain ecosystem than this project currently needs."

## What Has Changed Since research/16 (March 5, 2026)

1. **LangGraph 1.0 shipped** (October 2025) — stable API, runtime/SDK separation,
   zero breaking changes from pre-1.0
2. **Deep Agents appeared** — 18.2k GitHub stars, MIT license, adds planning,
   virtual filesystem, and sub-agent delegation on top of LangGraph
3. **Open-core boundary is now clearer** — `langgraph-api` server is definitively
   proprietary, phones home to `beacon.langchain.com` for license verification
4. **MCP support added** — tools can be loaded from external MCP servers at runtime
5. **Dynamic tool calling shipped** — middleware hooks for per-step tool filtering

## Ecosystem Overview

### LangChain Core (2026 State)

- Matured from prompt-chaining library to "agent engineering platform"
- LangChain 1.0 shipped alongside LangGraph 1.0 (October 2025)
- Architecture refactored so LangChain now runs on LangGraph's durable runtime
- 132k GitHub stars, MIT license, 90M+ monthly PyPI downloads
- Production users include Uber, JP Morgan, BlackRock, Cisco, Klarna, Replit
- Choosing LangChain now means choosing LangGraph as execution engine

### LangGraph — Graph-Based Orchestration

**Architecture:** Implements a Bulk Synchronous Parallel (BSP) model inspired by
Google's Pregel algorithm. Handles cycles (essential for agent loops), not just DAGs.

**Execution model (Pregel engine):**
1. Plan — determines which nodes to execute based on channel updates
2. Execute — runs all selected tasks in parallel with isolated state copies
3. Update — applies all writes atomically to channels
4. Repeat until no more work

**Two graph APIs:**
- `StateGraph` — declarative builder, nodes are `State -> Partial<State>` functions
- Functional API (`@task` / `@entrypoint`) — decorated Python functions with futures

**Checkpointing:**
- Automatic state persistence at every superstep
- Thread-based isolation (`thread_id` identifies checkpoint series)
- Resume from any checkpoint; pending writes from failed nodes preserved
- Production backends: PostgresSaver, SQLiteSaver, InMemorySaver
- Durability modes: sync, async, exit-only

**Human-in-the-loop:**
- Static interrupts (before/after a node) and dynamic interrupts (from inside a node)
- Three resume actions: approve, edit (modify state before running), reject (with feedback)
- Requires persistent checkpointer; graph resumes exactly where paused

**Fault tolerance:** Retry policies per-task, error handling at node level,
pending writes ensure no re-execution of completed work.

**Stats:** 28k GitHub stars, MIT license, 6,674 commits, 487 releases.

### Deep Agents

**What they are:** An open-source (MIT) agent harness built on LangGraph. Reached
18.2k GitHub stars rapidly. Currently at v0.5.0a2 (alpha, March 2026).

**Core thesis:** Standard ReAct agents are "shallow" — they naively loop calling
tools without planning. Deep Agents add four capabilities:

1. **Planning tool (`write_todos`)** — structured task decomposition that forces
   the LLM to plan explicitly. Planning is a tool, not a separate system.
2. **Virtual filesystem** — `ls`, `read_file`, `write_file`, `edit_file`, `glob`,
   `grep`. Large tool outputs auto-offload to files.
3. **Sub-agent spawning (`task` tool)** — delegates to specialized sub-agents with
   isolated context windows. Sync and async (background) modes.
4. **Smart defaults** — auto-summarization, dynamically assembled system prompts
   via middleware.

**Backend abstraction:** Virtual filesystem backed by StateBackend, StoreBackend,
or FilesystemBackend. Significant for multi-tenancy — each tenant can have
isolated file state.

**Honest assessment:** "Deep agents" is marketing language for a well-packaged
agent harness with planning, context management, and sub-agent delegation. The
individual techniques are not novel. The value is in integration with LangGraph's
durable runtime. Still in alpha — not production-ready.

### LangGraph Platform (LangSmith Deployment)

**What it adds over open-source:**
- Task queue infrastructure
- Horizontal scaling with stateless workers
- The `langgraph-api` server (proprietary)
- LangGraph Studio (visual debugging IDE)
- Fleet management for multiple agents

**Pricing (current):**

| Tier | Cost | Key limits |
|---|---|---|
| Developer | Free | 5k traces/mo, 1 Fleet agent, 100k nodes |
| Plus | $39/seat/mo | 10k traces, unlimited Fleet agents |
| Enterprise | Custom | SSO/RBAC, self-hosted options |

Usage-based: $0.005/run, $0.0036/min production uptime, $2.50-5.00/1k traces.

## Where It Aligns With Project Vision

- **Durable execution** — Pregel engine with automatic checkpointing, fault
  tolerance, pending writes preserved. Closest any agent framework gets to the
  Temporal requirement built in.
- **Human-in-the-loop** — static and dynamic interrupts, approve/edit/reject.
  Maps to the policy tier model (draft-only, approved-write).
- **Graph-based orchestration** — cycles, parallel execution, atomic state updates,
  state reducers for concurrent writes.
- **Deep Agents planning** — structured task decomposition, sub-agent delegation
  with isolated contexts. Aligns with the reference architecture's execution tier.
- **MIT core** — the library itself is genuinely open source.
- **Model-agnostic** — provider packages for all major LLMs.
- **MCP support** — tools loaded from external MCP servers at runtime.

## Where It Breaks Project Non-Negotiables

### 1. Open-Core Trap

The MIT library is genuinely powerful. But production features live in the
proprietary `langgraph-api` server:
- Cron scheduling
- Webhook notifications
- Task queues
- Horizontal scaling
- Fleet management

The server phones home to `beacon.langchain.com` for license verification.
Community confusion exists about exact boundaries. An open-source alternative
(`aegra`) has appeared specifically to replace the proprietary server.

**Vision conflict:** research/20 rejects vendor lock-in at infrastructure
boundaries. The open-core boundary places critical production features behind
a proprietary gate.

### 2. No Tool Trust Boundaries

Tools run with full process permissions. No sandboxing, no capability-based
security, no per-tool permission scoping. Authorization controls access to
resources (threads, stores), but tools themselves are unconstrained.

**Vision conflict:** research/09 requires a policy broker between agent and
tools. research/22 places the policy + tool broker layer as the most critical
architectural boundary.

### 3. Shallow Multi-Tenancy

Thread isolation + namespace-scoped stores = authorization-layer isolation only.
No infrastructure-level tenant separation, resource quotas, or compute isolation.
All tenants share the same database, process, and checkpoint store.

**Vision conflict:** research/22 requires per-tenant isolation that survives a
compromised process. Current bridge-stage deployment already achieves stronger
isolation via per-tenant containers.

### 4. No Telegram Integration

Official support is Slack only (`langgraph-messaging-integrations`). No first-party
Telegram, Discord, or WhatsApp integrations. Community solutions exist but are
not maintained by LangChain.

**Practical impact:** The product delivers via Telegram today. Migration would
require building a custom Telegram gateway.

### 5. Deep Agents Is Alpha

v0.5.0a2 — not production-ready. The techniques (planning, sub-agents, virtual
filesystem) are sound but the implementation is new and untested at scale.

## Comparison: LangGraph vs Hermes vs PydanticAI + Temporal

| Dimension | LangGraph | Hermes Agent | PydanticAI + Temporal |
|---|---|---|---|
| Durable execution | Built-in (checkpoints) | None | Temporal (production-grade) |
| Policy broker | None | None | Build yourself, Temporal enforces workflow boundaries |
| Multi-tenancy | Authorization-layer | Profile-based | Infrastructure-layer possible |
| Messaging | Slack only | 15+ platforms | Build yourself |
| Cron/webhooks | Proprietary server only | Built-in (file-based) | Temporal schedules |
| Tool trust | None | Approval-based | Build yourself |
| Self-hosted freedom | MIT library, proprietary server | Fully MIT | Fully open |
| Maturity | v1.0, production-proven | v0.6.0, pre-1.0 | Both v1.0+ |
| Shopify integration | None | None | None |
| Deep planning/agents | Yes (Deep Agents) | Subagent delegation | Build yourself |
| Open-core risk | High (server boundary) | None | None |

## Patterns Worth Borrowing (Runtime-Independent)

Regardless of runtime choice, three patterns from LangGraph / Deep Agents are
worth adopting:

1. **Planning-as-a-tool** — structured task decomposition via a tool call that
   forces the LLM to plan explicitly before acting. Not a separate planner
   system — just a tool.
2. **Checkpoint-based human-in-the-loop** — approve/edit/reject at any graph
   node. The pattern is: persist state, pause, wait for human, resume from
   checkpoint. Implementable on any durable runtime.
3. **Sub-agent delegation with isolated contexts** — spawn specialized agents
   with their own context windows. Prevents context pollution in long-running
   workflows.

These are patterns, not framework features. They can be implemented on
PydanticAI + Temporal.

## Assessment

| Dimension | Verdict |
|---|---|
| As runtime layer replacement | Architecturally strongest, but open-core boundary is a dealbreaker for self-hosted production |
| As full platform replacement | No — same 30% coverage as Hermes on the 8-layer reference architecture |
| Deep Agents specifically | Worth watching, not worth betting on (alpha) |
| Timing (as of 2026-03-30) | Same as Hermes — WP-029/WP-030 must close first |
| What you'd gain | Best-in-class durable execution, graph orchestration, HITL, planning patterns |
| What you'd lose | Self-hosted freedom (if using langgraph-api), Telegram delivery, time |
| Open-core risk | High — the production features you need most are behind the proprietary gate |

## Recommendation

**research/16's conclusion still holds: PydanticAI + Temporal remains the
strongest production target.**

LangGraph's value proposition improved with v1.0, but the open-core boundary got
worse as the line became clearer. The MIT library is excellent for the execution
model, but the production infrastructure is proprietary.

If the project ever needs graph-based orchestration beyond what Temporal provides,
the open-source LangGraph library (without `langgraph-api`) is a viable
orchestration layer inside a self-owned deployment. But that means rebuilding
cron, webhooks, and task queues — which Temporal already provides.

Deep Agents' patterns (planning, sub-agents, virtual filesystem) should be studied
and selectively adopted regardless of runtime choice. They represent where agent
architectures are heading.

**Experiment priority:** Lower than Hermes. Hermes offers a more direct migration
path from OpenClaw (built-in `hermes claw migrate`). LangGraph would be a
larger architectural shift for the same runtime-layer outcome.

---

*Codex synthesis to be appended below.*

## Codex Synthesis

The key distinction here is not "LangChain versus Hermes."
It is:

- Hermes is a better candidate for a **near-term assistant-shell swap**
- LangGraph is a better candidate for a **future workflow/runtime substrate**

Those are different decisions and should not be collapsed together.

### 1. LangGraph fits the target architecture better than Hermes

Relative to this repo's canon, LangGraph is closer to the shape we actually want:

- explicit state transitions
- checkpointing and resume
- human interrupts
- long-running orchestration
- parallel branches and controlled joins

That is materially closer to the workflow and execution requirements in
`research/22` than OpenClaw or Hermes.

If the long-term question is:

> "What runtime model is closer to the post-OpenClaw platform direction?"

then LangGraph is the stronger answer.

### 2. But it is still not the right **immediate** migration target

The practical problem is that LangGraph does not replace the parts of OpenClaw
we are using today most directly:

- Telegram delivery surface
- simple hosted assistant shell
- existing operator mental model for a single personal assistant process

So even though LangGraph is architecturally cleaner, it is a bigger product and
operational shift for the current bridge stage.

Inference:
- a Hermes experiment mostly asks, "is this a better shell?"
- a LangGraph experiment asks, "are we ready to start rebuilding the bridge
  around a more explicit workflow/runtime core?"

That second question is deeper and more expensive.

### 3. Deep Agents should be treated as pattern source, not stack decision

Claude is right that the valuable part of Deep Agents is mostly the patterns:

- planning as a tool
- sub-agent delegation with context isolation
- structured working file/state surface

Those are useful ideas.
They are not, by themselves, a reason to adopt Deep Agents as the core runtime,
especially while it is still alpha.

The right move is to steal the patterns, not inherit unnecessary framework
gravity.

### 4. The open-core line matters a lot

For this repo, the most dangerous failure mode would be to adopt LangGraph
because the open-source runtime looks clean, and then later discover that the
operational path we actually want depends on proprietary server components.

That does not mean "never use LangGraph."
It means:

- use the OSS library only if we are willing to own the surrounding infra
- do not plan around the proprietary LangGraph server as part of the core
  product architecture

Given our doctrine, that is a real constraint, not a minor procurement detail.

### Practical Recommendation

My recommendation now is:

1. Keep `PydanticAI + Temporal` as the strongest current long-term target.
2. Treat Hermes as the first runtime-edge experiment if we want a lower-cost
   OpenClaw successor test.
3. Treat LangGraph as the stronger future substrate candidate when we are ready
   to test a more serious architecture step beyond the assistant-shell model.
4. Treat Deep Agents as a source of reusable patterns, not a default adoption
   target.

### Decision Statement

If the question is:

> "What should we test first as an OpenClaw alternative?"

the answer is still **Hermes first**, because it is the cheaper bridge-runtime
experiment.

If the question is:

> "What looks more like the eventual post-OpenClaw architecture?"

the answer is **LangGraph-style orchestration**, but only if we keep control of
the surrounding policy, workflow, tenancy, and deployment layers ourselves.
