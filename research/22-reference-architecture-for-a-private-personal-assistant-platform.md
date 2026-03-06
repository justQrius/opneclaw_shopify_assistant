# Reference Architecture for a Private Personal Assistant Platform

Date: 2026-03-06

## Purpose

This document turns the vision and doctrine into a concrete reference architecture.

It is designed for a product that should feel:

- personal
- private
- secure
- reliable
- agentic enough to feel magical
- extensible across verticals

The architecture is intentionally layered so fast-moving agent-native technology
can change without forcing a rewrite of the product core.

## Product-Shaping External Signals

The current agentic market is converging on several durable product patterns:

- users want systems that act, not only chat
- background and delegated execution are becoming standard expectations
- artifact-centric experiences increase trust
- MCP matters now for tool interoperability
- A2A or similar protocols may matter later for agent-to-agent delegation
- sandboxed execution and browser infrastructure are becoming first-class layers

This architecture treats those as product signals, not vendor-specific bets.

## Design Rule

> Agentic at the product surface. Deterministic at the trust boundary.

Everything in this architecture flows from that rule.

## Reference Architecture Overview

```
┌────────────────────────────────────────────────────────────────────┐
│  EXPERIENCE LAYER                                                  │
│                                                                    │
│  Telegram / WhatsApp / Discord / Slack / Voice / Web UI            │
│  - personal assistant presence                                     │
│  - notifications and conversations                                 │
└──────────────────────────────┬─────────────────────────────────────┘
                               │
┌──────────────────────────────▼─────────────────────────────────────┐
│  ASSISTANT RUNTIME LAYER                                           │
│                                                                    │
│  Front assistant + specialist agents                               │
│  - reasoning                                                       │
│  - tool choice                                                     │
│  - memory-grounded responses                                       │
│  - planning / delegation                                           │
│  - structured outputs                                              │
└──────────────────────────────┬─────────────────────────────────────┘
                               │ calls only through policy boundary
┌──────────────────────────────▼─────────────────────────────────────┐
│  POLICY + TOOL BROKER LAYER                                        │
│                                                                    │
│  - per-tenant permissions                                          │
│  - read vs write separation                                        │
│  - approval gates                                                  │
│  - tool allowlists                                                 │
│  - MCP broker                                                      │
│  - audit and rate limiting                                         │
└───────────────┬───────────────────────────┬────────────────────────┘
                │                           │
                │                           │
┌───────────────▼──────────────┐  ┌────────▼─────────────────────────┐
│  DOMAIN PACKAGES             │  │  EXECUTION TIER                  │
│                              │  │                                  │
│  Shopify / future verticals  │  │  sandboxed shell/code workers    │
│  - domain ontology           │  │  browser automation workers      │
│  - domain connectors         │  │  document processing workers     │
│  - domain actions            │  │  risky adapter operations        │
│  - scoring / summaries       │  │                                  │
└───────────────┬──────────────┘  └────────┬─────────────────────────┘
                │                           │
┌───────────────▼───────────────────────────▼────────────────────────┐
│  DURABLE WORKFLOW LAYER                                            │
│                                                                    │
│  - provisioning                                                    │
│  - onboarding                                                      │
│  - sync schedules                                                  │
│  - retries and repair                                              │
│  - approval waits                                                  │
│  - offboarding and deletion                                        │
└──────────────────────────────┬─────────────────────────────────────┘
                               │
┌──────────────────────────────▼─────────────────────────────────────┐
│  CONTROL PLANE                                                     │
│                                                                    │
│  - tenants and users                                               │
│  - entitlements and plans                                          │
│  - integration inventory                                           │
│  - identity and delivery endpoints                                 │
│  - policy tiers                                                    │
│  - desired vs observed state                                       │
│  - operator controls                                               │
└──────────────────────────────┬─────────────────────────────────────┘
                               │
┌──────────────────────────────▼─────────────────────────────────────┐
│  DATA, MEMORY, OBSERVABILITY, EVALS                                │
│                                                                    │
│  Postgres | Redis | Object Storage | Semantic Memory |             │
│  Temporal Knowledge | Audit/Event Log | OpenTelemetry | Evals      │
└────────────────────────────────────────────────────────────────────┘
```

## Layer-by-Layer Design

### 1. Experience Layer

Responsibilities:

- maintain the "personal assistant" illusion
- support proactive and reactive communication
- unify multiple delivery channels
- preserve identity and continuity across interfaces

Requirements:

- channel independence
- per-user and per-tenant routing
- support for notifications and conversation threads
- future support for voice and ambient interfaces
- support for visible task progress, approvals, and artifact delivery

Recommended baseline:

- primary messaging channels for launch
- web dashboard for onboarding, approvals, status, and settings
- optional voice channel later

Important rule:

- channels are delivery surfaces, not business logic containers

### 2. Assistant Runtime Layer

Responsibilities:

- interpret user intent
- synthesize across memory and live data
- choose among allowed tools
- plan bounded multi-step work
- delegate to specialists when useful
- produce structured outputs for downstream systems

Recommended properties:

- typed tool interfaces
- structured outputs
- provider flexibility
- runtime-level support for MCP and custom tools
- easy testing and evaluation
- low entanglement with business logic
- support for long-running task handoff without collapsing business logic into the runtime

Recommended current direction:

- primary runtime candidate: PydanticAI
- secondary runtime candidate: LangGraph
- OpenClaw: bridge runtime only, not long-term core

Why:

- these runtimes better fit a controlled application architecture than a broad assistant shell

### 3. Policy and Tool Broker Layer

This is the most important boundary in the whole system.

Responsibilities:

- tool allowlisting
- read versus write separation
- approval enforcement
- per-tenant and per-user permission checks
- MCP brokering
- argument validation
- audit logging
- rate limiting
- kill switch / revoke path

This layer exists so the agent runtime never owns direct authority by itself.

Minimum action tiers:

- `read_only`
- `draft_only`
- `approved_write`
- `auto_write_limited`

This layer should also be the boundary for:

- official MCP access
- future external agent delegation protocols such as A2A
- CLI-backed adapters
- browser or sandbox execution requests

### 4. Domain Package Layer

Each vertical should arrive as a bounded package with:

- domain ontology
- connectors
- action adapters
- scoring rules
- alert logic
- brief generation rules
- policy templates

For Shopify, that means:

- Admin API client
- webhook handling
- sync and reconciliation
- alert and briefing logic
- inventory and order reasoning

This is the main portability boundary for future verticals.

### 5. Execution Tier

Responsibilities:

- sandboxed shell or code execution
- browser automation
- document and PDF processing
- high-risk or fallback operations

Important rule:

- these execution capabilities should never sit naked inside the main assistant runtime

Recommended shape:

- isolated workers
- ephemeral sandboxes
- constrained network and filesystem policies
- explicit job contracts
- trace-linked artifacts

Good fits for this layer:

- E2B-style sandboxes
- Daytona-style sandbox environments
- Browserbase/Stagehand-style browser infrastructure for web tasks

Use this layer when:

- there is no safe API alternative
- the task truly benefits from execution
- the value justifies the added operational and security cost

User-facing implication:

- long-running execution jobs should expose progress and artifacts back to the
  experience layer so the product feels active and trustworthy rather than opaque

### 6. Durable Workflow Layer

Responsibilities:

- onboarding
- OAuth completion
- provisioning
- scheduled syncs
- briefing delivery
- alert workflows
- approval waits
- retries and compensations
- offboarding and deletion

Recommended technology:

- Temporal

Why:

- replay-safe long-running workflows
- human-in-the-loop pauses
- strong retry and recovery semantics
- clean visibility into stuck or failed runs

This layer should own all business-critical stateful flows that cross time.

### 7. Control Plane

Responsibilities:

- canonical tenant record
- user and delivery endpoint registry
- plan/entitlement state
- integration registry
- policy tier state
- desired versus observed state
- incident and operator timeline
- lifecycle transitions

Recommended baseline:

- TypeScript service layer
- Postgres as system of record
- admin/operator UI

Reason for TypeScript bias here:

- current codebase is TypeScript-heavy
- domain logic is already in TypeScript
- control-plane work benefits from tight alignment with existing app logic

A Python runtime for the assistant does not require the control plane to move to Python.

### 8. Data and Memory Layer

This layer must be split by purpose.

#### System-of-record data

Use:

- tenant records
- workflow metadata
- policies
- integrations
- delivery endpoints

Technology:

- Postgres

#### Ephemeral coordination

Use:

- locks
- short-lived queues
- rate-limit state
- cache

Technology:

- Redis

#### Artifacts and evidence

Use:

- replay payloads
- exports
- trace-linked artifacts
- browser/session evidence

Technology:

- object storage

#### Semantic memory

Use:

- preferences
- long-lived context
- prior decisions
- operating norms

Technology direction:

- hybrid retrieval layer with lexical + vector signal

#### Temporal knowledge

Use:

- facts with changing validity
- superseded or time-bounded truths

Technology direction:

- graph or temporally-aware knowledge layer only when the use case justifies it

### 9. Observability and Evals Layer

Responsibilities:

- traces across workflows, runtime, tools, and execution jobs
- metrics and SLOs
- logs
- replay support
- golden traces
- regression and policy evals

Recommended baseline:

- OpenTelemetry instrumentation everywhere
- central collector plus backend of choice
- eval harness wired into release flow
- progress and artifact instrumentation for long-running user-facing work

Minimum trace model:

- `tenantId`
- `userId`
- `workflowId`
- `traceId`
- `toolId`
- `approvalId`
- `provider/model`
- `cost/tokens`

## Recommended Technology Baseline

This is the current recommended default stack, not a permanent doctrine.

### Core Platform

- Control plane: TypeScript service
- System of record: Postgres
- Ephemeral coordination: Redis
- Artifacts: object storage
- Workflow engine: Temporal
- Observability: OpenTelemetry

### Assistant Layer

- Primary assistant runtime: PydanticAI
- Secondary runtime option: LangGraph
- Model router: internal abstraction by workload class
- Tool broker: internal service with MCP support
- Future protocol edge: prepare broker interfaces so A2A-class delegation can be
  added without re-architecting the core layers

### Domain Layer

- Shopify-first domain package in TypeScript
- framework-agnostic business logic where possible
- runtime-specific adapters kept thin

### Execution Layer

- sandbox provider for code and shell tasks
- browser automation provider for fallback UI tasks
- isolated workers for risky jobs

## Deployment Topology

### Shopify-first near-term topology

- shared control plane
- shared workflow engine
- shared observability and evals
- shared model routing and tool broker
- per-tenant data and credential isolation
- per-tenant runtime isolation as needed by trust tier

This does not require permanent one-container-per-tenant OpenClaw architecture.

Possible deployment shapes:

1. strict isolation tier
   - dedicated worker/runtime or environment per tenant
2. shared managed tier
   - shared control plane and runtime workers with strong logical isolation
3. hybrid tier
   - shared default, dedicated for high-trust customers

The platform should support all three over time.

## Shopify-First Mapping

What exists now:

- Shopify sync logic
- alerts
- daily briefing
- webhook handling
- OpenClaw plugin adapter

What this architecture changes:

- business logic gets extracted from OpenClaw-specific runtime wiring
- scheduling and lifecycle move to Temporal and control plane
- tool permissions move to broker/policy layer
- future agent runtime can change without rewriting the Shopify core

## Future-Vertical Mapping

A new vertical should plug in at the domain package layer and reuse:

- control plane
- workflow engine
- policy engine
- tool broker
- memory services
- observability/evals
- model routing
- sandbox/browser tiers

That is what makes this a platform rather than a collection of assistants.

## Architecture Review Checklist

Any future architecture decision should pass these tests:

1. Does it preserve private and secure trust boundaries?
2. Does it increase or reduce reliability of side-effectful flows?
3. Does it strengthen or weaken replaceability of runtimes/providers?
4. Does it make the user experience more magical in a meaningful way?
5. Does it keep cross-vertical platform layers reusable?
6. Does it improve observability, replay, and operational recovery?

## Final Recommendation

Build the platform as a layered system:

- magical at the assistant surface
- policy-governed at the tool boundary
- durable at the workflow layer
- explicit at the control plane
- modular at the domain layer
- observable and evaluable end to end

That is the architecture most consistent with the vision and most resilient to change in the agent ecosystem.

## Related Documents

- [19 — Vision to Platform Requirements for Production Agentic AI](./19-vision-to-platform-requirements-for-production-agentic-ai.md)
- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [21 — Agent-Native Stack Map for Production-Grade Personal Assistants](./21-agent-native-stack-map-for-production-grade-personal-assistants.md)
- [16 — Runtime Selection for Production](./16-runtime-selection-for-production.md)
- [17 — Integration Layer Selection for Production](./17-integration-layer-selection-for-production.md)
- [18 — Production Architecture and Migration Path](./18-production-architecture-and-migration-path.md)
- [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
- [25 — Model Capability Commoditization and Product Survival](./25-model-capability-commoditization-and-product-survival.md)
- [27 — Research Consolidation and Canonical Map](./27-research-consolidation-and-canonical-map.md)

## External References

- [Anthropic: Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Anthropic: Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)
- [MCP Architecture](https://modelcontextprotocol.io/specification/2024-11-05/architecture/index)
- [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [Temporal Docs](https://docs.temporal.io/)
- [OpenTelemetry Docs](https://opentelemetry.io/docs/)
- [E2B Docs](https://e2b.dev/docs)
- [Daytona Docs](https://www.daytona.io/docs)
