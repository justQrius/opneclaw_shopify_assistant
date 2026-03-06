# Agent-Native Stack Map for Production-Grade Personal Assistants

Date: 2026-03-06

## Why This Document Exists

The platform should remain vision-first, but it still needs a concrete stance on
agent-native technology. This document maps the current agent-native landscape to
the product we want to build:

- truly personal
- private and secure
- reliable enough for real work
- agentic enough to feel magical
- extensible across domains

This is not a list of trendy tools. It is a layered reference for where
agent-native patterns and infrastructure belong in a production system.

## Core Principle

The platform should be:

> agentic where flexibility creates user value, deterministic where guarantees matter

That means the product should feel like magic in conversation, planning,
proactivity, memory, and cross-tool synthesis, while staying boring and explicit
around auth, lifecycle, retries, policy, billing, and irreversible actions.

## Current Market Signals That Affect This Stack

Recent agentic product adoption adds a few practical constraints to the stack:

- users increasingly expect background work, not only foreground chat
- artifact creation and visible progress are part of the product experience
- coding agents proved that reviewable outputs materially increase trust
- MCP is now an important tool protocol, while A2A is emerging as a likely outer
  interoperability layer
- sandboxed execution and browser automation are moving from edge cases toward
  expected capability layers

This does not change the core principle. It changes where the platform must be
strongest if it wants to feel modern and credible.

## 1. Agentic Pattern Map

The platform should support multiple patterns, but not apply all of them everywhere.

### Pattern 1: Structured Responses

Best for:

- classification
- routing
- extraction
- ranking
- small decision support

Why it matters:

- cheapest
- easiest to evaluate
- easiest to make reliable

Use this before escalating to full agent loops.

### Pattern 2: Retrieval + Structured Reasoning

Best for:

- personalized responses
- memory-grounded explanations
- domain Q&A
- decision support backed by live data

Why it matters:

- high value for personal assistants
- preserves control over context quality
- works well with operational state plus semantic memory

### Pattern 3: Workflow With Model Steps

Best for:

- onboarding
- briefing generation
- alert triage
- approvals
- follow-up flows
- repair and recovery flows

Why it matters:

- agentic enough for flexible reasoning inside a defined business process
- deterministic enough for replay and observability

### Pattern 4: Bounded Single Agent

Best for:

- tool-using conversations
- dynamic multi-step assistance
- adaptive research
- plan drafting

Why it matters:

- creates the feeling of intelligence and initiative
- still controllable if tools, policies, and memory are bounded

### Pattern 5: Multi-Agent

Best for:

- parallel research
- specialist decomposition
- wide context exploration
- background sub-tasks with distinct toolsets

Why it matters:

- can materially improve quality and responsiveness
- supports the "team of specialists" feel

Why it is dangerous:

- extra cost
- more coordination complexity
- harder evaluation
- easier failure hiding

Conclusion:

- multi-agent should be a selective optimization, not the default shape of every flow

### Pattern 6: Computer Use / Browser Agent

Best for:

- systems without usable APIs
- exception handling
- human-like UI tasks

Why it matters:

- gives real-world reach beyond API surfaces

Why it is dangerous:

- fragile
- higher security exposure
- harder to audit and replay

Conclusion:

- browser and computer use should be the last integration layer, not the first

Primary references:

- [Anthropic: Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Anthropic: How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

## 2. Agent-Native Tool Hierarchy

The question is not "which tool type is best?" The question is "which tool type
belongs at which layer?"

Recommended hierarchy:

1. Native API/SDK in trusted service code
2. Official MCP behind broker policy
3. Official CLI wrapped by internal adapter
4. Sandboxed shell or bash
5. Browser automation

### Native API/SDK

Use for:

- core business actions
- data sync
- high-trust writes
- anything requiring strict validation

Best properties:

- typed
- testable
- auditable
- stable for deterministic flows

### MCP

Use for:

- bounded interoperability
- vendor-supported tool surfaces
- dynamic context access
- selected cross-domain tool enablement

Best properties:

- good standardization layer
- increasingly important in agent-native ecosystems
- useful for rapidly extending capabilities without custom wrappers everywhere

Constraint:

- MCP is a protocol, not a security boundary

### CLI

Use for:

- vendor workflows where CLI is the strongest interface
- internal ops flows
- trusted worker execution

Constraint:

- the assistant should not get raw shell authority just because a CLI exists

### Sandboxed Bash / Code Execution

Use for:

- internal research
- code or data analysis
- transformations that benefit from real execution

Needed controls:

- ephemeral sandbox
- network policy
- file policy
- CPU and time limits
- auditability

### Browser Automation

Use for:

- last-mile interaction
- systems lacking good APIs
- exception paths

Constraint:

- keep it isolated and observable
- keep it behind explicit fallback or exception-oriented routing rather than
  letting it silently become the primary integration path

Primary references:

- [MCP Architecture](https://modelcontextprotocol.io/specification/2024-11-05/architecture/index)
- [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [Anthropic: Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)

## 3. Runtime and Orchestration Layer

The runtime layer should optimize for:

- structured tool use
- durable state handoff
- provider flexibility
- human approval insertion
- observability and replay
- thin framework coupling

### Runtime Focus

Good runtime characteristics:

- strong schemas
- explicit tool contracts
- provider portability
- support for MCP and custom tools
- ergonomic evaluation and testing
- low framework lock-in

Current strong patterns in the ecosystem:

- typed application-first agent runtimes
- graph or workflow-aware runtimes
- runtime-agnostic tool brokers

### Workflow Focus

Durable workflow infrastructure is separate from the agent runtime.

It should own:

- provisioning
- onboarding
- sync schedules
- retries
- approval waits
- offboarding
- repair and reconciliation

Temporal remains the strongest fit here because the platform needs replay-safe,
long-running, observable workflows rather than ad hoc jobs.

Additional implication from current market direction:

- background tasks, delegated work, and long-lived runs are now product features,
  not merely internal implementation details

Primary references:

- [Temporal Docs](https://docs.temporal.io/)
- [LangGraph durable execution](https://docs.langchain.com/oss/python/langgraph/durable-execution)
- [PydanticAI durable execution](https://ai.pydantic.dev/durable_execution/overview/)

## 4. Sandbox and Execution Infrastructure

Agentic systems become substantially more capable when they can execute code,
use shell tools, or drive browsers. They also become substantially more dangerous.

The right answer is not "never allow execution." The right answer is "execution
must happen in explicitly isolated infrastructure."

Required sandbox properties:

- ephemeral environment
- tenant or job isolation
- constrained network access
- file-system scope limits
- execution timeouts
- resource quotas
- tamper-evident logs
- easy teardown

Where this matters:

- research agents
- code or data analysis
- PDF/document extraction pipelines
- browser-assisted tasks
- agent engineering tooling

Primary references:

- [E2B Docs](https://e2b.dev/docs)
- [Daytona Docs](https://www.daytona.io/docs)

## 5. Memory and Knowledge Layer

Personal assistants need more than "chat history" and more than "a vector DB."

The correct split is:

- operational state
- semantic memory
- temporal knowledge
- audit and event history

### Operational State

Use for:

- current business facts
- entity states
- workflow state
- live snapshots

Storage fit:

- relational database
- object storage for larger artifacts

### Semantic Memory

Use for:

- user preferences
- prior decisions
- communication norms
- business context

Storage fit:

- hybrid retrieval with lexical + vector signal

### Temporal Knowledge

Use for:

- facts that change validity over time
- superseded policies
- shifting business realities

Storage fit:

- graph or temporally-aware knowledge systems where justified

### Audit History

Use for:

- what happened
- who approved it
- what tool was invoked
- what the system believed at the time

Storage fit:

- immutable event logs plus trace-linked evidence

This split is what lets the assistant feel personal without turning the whole
system into an opaque memory blob.

## 6. Observability and Evals Stack

If the product is supposed to feel magical and still be trusted, observability
and evals become first-class product infrastructure.

### Observability Requirements

- end-to-end trace IDs
- model spans
- tool spans
- workflow spans
- approval events
- delivery events
- cost and token accounting
- failure classification
- replay visibility
- visible user-facing progress and artifact lineage for important long-running tasks

OpenTelemetry is the correct baseline because it is vendor-neutral and increasingly
the common instrumentation layer for complex AI systems.

### Evals Requirements

- prompt and tool regression suites
- policy and safety evals
- answer-quality evals
- action-correctness evals
- end-state outcome evals
- golden traces for important flows
- shadow comparison before runtime changes

Primary references:

- [OpenTelemetry Docs](https://opentelemetry.io/docs/)
- [OpenAI Evals Design Guide](https://developers.openai.com/resources/)
- [OpenAI Evaluation Best Practices](https://platform.openai.com/docs/guides/evals)

## 7. Infrastructure Stack by Layer

### Control Plane

Responsibilities:

- tenant registry
- entitlements
- integration inventory
- policy tiers
- lifecycle and state transitions
- operator controls

Baseline stack:

- Postgres
- API service
- admin UI

### Workflow Layer

Responsibilities:

- long-running flows
- replay
- retries
- timers
- human-in-the-loop pauses

Baseline stack:

- Temporal

### Agent Runtime Layer

Responsibilities:

- reasoning
- tool selection
- delegation
- message generation
- structured outputs

Baseline shape:

- typed runtime
- tool broker
- model router
- memory adapters

### Data Layer

Responsibilities:

- system of record
- caches and ephemeral coordination
- artifacts and evidence

Baseline stack:

- Postgres
- Redis
- object storage

### Execution Layer

Responsibilities:

- sandboxed code execution
- browser workers
- document processing
- risky adapter operations

Baseline stack:

- isolated job workers
- sandbox provider
- browser automation pool

### Observability Layer

Responsibilities:

- traces
- metrics
- logs
- dashboards
- incident investigation

Baseline stack:

- OpenTelemetry
- collector plus backend of choice

## 8. Engineering and Development Practices

The engineering process should be as agent-aware as the runtime.

### Required Development Practices

- schema-first tools
- prompt and tool versioning
- replayable fixtures
- event reprocessing harnesses
- deterministic integration tests
- eval-driven release gates
- red-team scenarios for prompt injection and unsafe actions
- staged rollout with shadow mode or limited cohorts

### Agent Engineering Practices

- keep tool descriptions precise and sparse
- keep side-effectful tools narrow
- distinguish plan tools from act tools
- separate read tools from write tools
- use structured outputs whenever possible
- keep memory retrieval explicit and inspectable
- track why the model chose a tool when possible
- design important flows so users can inspect progress, outputs, and approval
  points rather than only seeing the final answer

### Development Workflow Practices

- thin adapters around fast-moving frameworks
- isolate domain logic from runtime logic
- document tradeoffs for every major dependency
- assume runtime migrations will happen
- prefer protocols and contracts over magical helper layers

## 9. Recommended Focus Areas for This Platform

### Essential Agent-Native Investments

- typed runtime
- MCP-aware integration broker
- durable workflow engine
- sandboxed execution tier
- browser automation tier for fallback cases
- memory retrieval services
- trace and eval infrastructure
- model routing and cost governance

### Valuable but Secondary

- multi-agent coordination framework
- voice-first stack
- real-time ambient assistant interfaces
- richer temporal knowledge graphs

### Dangerous If Placed at the Core Trust Boundary

- unrestricted shell tools
- unreviewed community plugins
- raw browser automation as primary integration path
- framework-specific business logic entanglement
- opaque memory systems without inspectability

## 10. What This Means for Future Verticals

If the shared stack is built correctly, a new vertical should mostly contribute:

- domain ontology
- data connectors
- action adapters
- scoring and alert logic
- prompt and policy templates

It should not require rebuilding:

- control plane
- workflow engine
- sandbox strategy
- identity model
- eval framework
- trace infrastructure
- model routing layer

That is the difference between a verticalized platform and a string of unrelated assistant products.

## Final Stack Interpretation

The future-proof stack is not "the most agentic stack possible." It is:

- agent-native where user value comes from flexibility
- deterministic where trust comes from guarantees
- modular enough to survive ecosystem churn
- observable enough to debug
- governed enough to scale

That is the stack shape most aligned with a truly personal, private, secure,
and magical assistant platform.

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [19 — Vision to Platform Requirements for Production Agentic AI](./19-vision-to-platform-requirements-for-production-agentic-ai.md)
- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [16 — Runtime Selection for Production](./16-runtime-selection-for-production.md)
- [17 — Integration Layer Selection for Production](./17-integration-layer-selection-for-production.md)
- [18 — Production Architecture and Migration Path](./18-production-architecture-and-migration-path.md)
- [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
