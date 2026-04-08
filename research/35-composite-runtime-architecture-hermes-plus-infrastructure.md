# Composite Runtime Architecture: Hermes/OpenClaw + Infrastructure Stack

How to keep the best product surface (Hermes/OpenClaw) while composing the
missing infrastructure layers from PydanticAI, Temporal, and LangGraph patterns.

**Date:** 2026-03-30
**Context:** After evaluating Hermes (research/33) and LangGraph (research/34)
as replacements, the owner reframed the question: instead of replacing the
runtime, can we fill the architectural gaps around it? This doc explores that
composition model.

Update note:
Read this together with [42 — Vision-First, Runtime-Native Doctrine](./42-vision-first-runtime-native-doctrine.md)
and [51 — Operator Package Architecture And Custom Code Correction](./51-operator-package-architecture-and-custom-code-correction.md).
The composition model remains useful as a reference architecture, but the repo
no longer treats "build the surrounding architecture first" as the default
product-development order. Additionally, D030 defers dual-runtime parity
indefinitely — maintaining two parallel runtime surfaces is no longer a program
priority. The missing infrastructure layers (Temporal workflows, policy broker,
audit model) should be added when the product surface proves they are needed,
not pre-built.

**Prior reading:** research/22 (reference architecture), research/33 (Hermes
evaluation), research/34 (LangGraph evaluation), research/16 (runtime selection).

## The Reframing

The previous evaluations asked: "Which runtime replaces OpenClaw?"

The better question is: "How do we keep the best product surface and compose
the missing layers around it?"

Hermes and OpenClaw provide the best product surface today:
- 15+ messaging platforms (Telegram, Discord, Slack, etc.)
- Plugin system with tool registration, hooks, and slash commands
- Built-in cron and webhook receiver
- Memory and skills system
- Self-hosted, MIT license, no open-core boundary
- Direct migration path (`hermes claw migrate`)
- Active community (18k+ stars, rapid development)

What they lack maps exactly to layers 3-8 of the reference architecture
(research/22):
- Policy + tool broker (layer 3)
- Durable workflows (layer 6)
- Control plane (layer 7)
- Structured audit, observability, evals (layer 9)
- Infrastructure-level tenant isolation

The reference architecture was designed for exactly this kind of composition.
Layer 2 (assistant runtime) was always meant to be replaceable independently
of the other layers.

## The Composition Model

```
┌────────────────────────────────────────────────────────────────────┐
│  LAYER 1-2: HERMES / OPENCLAW                                     │
│                                                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐ │
│  │  Telegram     │  │  Discord     │  │  Slack / WhatsApp / Web  │ │
│  └──────┬───────┘  └──────┬───────┘  └────────────┬─────────────┘ │
│         │                 │                       │               │
│  ┌──────▼─────────────────▼───────────────────────▼─────────────┐ │
│  │  Hermes Gateway + Conversation Loop                          │ │
│  │  - message handling, persona, memory, skills                 │ │
│  │  - tool dispatch (but mediated through policy layer below)   │ │
│  └──────────────────────────┬───────────────────────────────────┘ │
└─────────────────────────────┼─────────────────────────────────────┘
                              │
                   ┌──────────▼──────────┐
                   │  POLICY BROKER      │  ← NEW (layer 3)
                   │                     │
                   │  - tool allowlists  │
                   │  - read/write sep   │
                   │  - approval gates   │
                   │  - audit logging    │
                   │  - rate limiting    │
                   │  - MCP brokering    │
                   └────┬──────────┬─────┘
                        │          │
          ┌─────────────▼──┐  ┌───▼──────────────────┐
          │ DOMAIN PACKAGES│  │ EXECUTION TIER        │
          │                │  │                       │
          │ Shopify plugin │  │ sandboxed workers     │
          │ (existing TS)  │  │ browser automation    │
          └────────┬───────┘  └───────┬───────────────┘
                   │                  │
          ┌────────▼──────────────────▼──────────────────┐
          │  TEMPORAL — DURABLE WORKFLOW LAYER            │  ← NEW (layer 6)
          │                                              │
          │  - onboarding workflows                      │
          │  - provisioning workflows                    │
          │  - sync schedules                            │
          │  - approval waits                            │
          │  - retries and compensation                  │
          │  - offboarding and deletion                  │
          └──────────────────┬───────────────────────────┘
                             │
          ┌──────────────────▼───────────────────────────┐
          │  CONTROL PLANE + DATA LAYER                   │  ← NEW (layers 7-8)
          │                                              │
          │  - tenant registry         │  Postgres       │
          │  - entitlements            │  Redis           │
          │  - policy state            │  Object storage  │
          │  - integration inventory   │  Semantic memory │
          │  - OpenTelemetry traces    │  Audit log       │
          └──────────────────────────────────────────────┘
```

## Surface Capability Model Update

The first implementation wave (`WP-032` through `WP-035`) made one thing
clear: keeping Hermes/OpenClaw as the product surface is not enough by itself.
If the surface is reduced to a set of tiny point tools, the product still feels
like a careful query bot instead of an operator.

That means the composition model needs one more explicit rule:

> Do not design the assistant surface around one narrow tool per question or
> permission. Give the runtime a small number of broad, composable capability
> families, then keep the real authority deterministic and brokered below it.

In practice:

- Shopify permissions are backend authority constraints, not the unit of UX
  design.
- Hermes/OpenClaw should be able to chain multiple safe reads during one
  conversation turn.
- The broker/domain/workflow layers should expose broad safe primitives, not
  raw token access or arbitrary raw GraphQL.
- Runtime power should expand through explicit tiers, not through blanket
  unrestricted tool access.

### Capability families, not point tools

The target surface shape is closer to:

- `shopify_search`
- `shopify_get`
- `shopify_list`
- `shopify_metrics`
- `shopify_changes`
- `shopify_attention`
- later, approval-gated `shopify_action`

The exact API can evolve, but the architectural point is stable: the runtime
should have enough breadth to investigate normal owner questions without
requiring a bespoke tool for every phrasing.

### Tiered runtime power

To use Hermes/OpenClaw as genuinely agentic surfaces without collapsing the
trust boundary, runtime capability should be widened intentionally in tiers:

- `store_read`
  Brokered Shopify/domain reads only
- `workspace_research`
  Repo/docs/files with no store-secret authority
- `web_research`
  Sandboxed browser/search for external context
- `operator_execute`
  Approval-gated durable actions through the broker and Temporal

This preserves the main principle of the architecture:

> agentic at the surface, deterministic at the boundary

The runtime is free to investigate and synthesize. The backend remains the
source of truth for authority, side effects, retries, approvals, and audit.

## How Each Component Contributes

### Hermes/OpenClaw — The Product Surface (Layers 1-2)

**Role:** The user-facing assistant shell. Owns the conversation, persona,
messaging delivery, memory, skills, and the "magical assistant" experience.
It should feel active and investigative, not reduced to a static report
renderer.

**What it does well that no other component replaces:**
- Multi-platform messaging gateway (Telegram is the current delivery channel)
- Plugin system with hooks (`pre_tool_call`, `post_tool_call`)
- Persona and memory (local + Honcho-backed)
- Skills system (self-evolving procedural memory)
- Cron job scheduling (file-based, 60s tick)
- Webhook receiver with HMAC validation
- Profile-based tenant isolation for the assistant process itself
- `hermes claw migrate` for seamless OpenClaw migration

**What changes:** Tool dispatch no longer goes directly from the conversation
loop to the tool. Instead, Hermes' `pre_tool_call` hook routes through the
policy broker. As the product matures, Hermes should also be allowed to chain
safe capability-family calls during a single turn and use broader runtime tiers
deliberately, rather than being limited forever to a tiny set of one-off
surface tools.

### Policy Broker — The Trust Boundary (Layer 3)

**Role:** Sits between the assistant runtime and all tool execution. Every tool
call passes through this layer before anything happens.

**Implementation options:**

#### Option A: Hermes plugin hooks as policy layer

Hermes plugins support `pre_tool_call` and `post_tool_call` hooks. A policy
broker plugin could:

```python
# hermes policy broker plugin (conceptual)
def register(ctx):
    ctx.register_hook("pre_tool_call", enforce_policy)
    ctx.register_hook("post_tool_call", audit_log)

async def enforce_policy(tool_name, args, context):
    tenant = context.profile  # Hermes profile = tenant
    policy = await get_tenant_policy(tenant)

    # Check allowlist
    if tool_name not in policy.allowed_tools:
        return BlockResult(f"Tool {tool_name} not allowed for tenant {tenant}")

    # Check read/write separation
    if is_write_tool(tool_name) and policy.tier == "read_only":
        return BlockResult("Write operations not allowed in read-only tier")

    # Check approval requirement
    if requires_approval(tool_name, policy):
        workflow_id = await start_approval_workflow(tool_name, args, tenant)
        return PendingResult(f"Approval requested: {workflow_id}")

    return AllowResult()
```

**Advantage:** No separate service. Runs inside Hermes process.
**Disadvantage:** Policy enforcement is inside the assistant process. A
compromised Hermes process could bypass it.

#### Option B: External policy service

A standalone microservice that Hermes tools call before executing:

```
Hermes tool call → HTTP POST to policy-broker:8790/check
                 → policy-broker evaluates tenant policy
                 → returns allow/deny/pending-approval
                 → Hermes tool proceeds or blocks
```

**Advantage:** True process-level separation. Policy enforcement survives a
compromised assistant runtime.
**Disadvantage:** Network hop, more operational complexity.

#### Option C: PydanticAI as tool definition + validation layer

Use PydanticAI's typed tool definitions for input/output validation and
structured outputs, even though Hermes is the runtime:

```python
from pydantic import BaseModel
from pydantic_ai import Tool

class ShopifyQueryArgs(BaseModel):
    question: str
    store_domain: str | None = None

class ShopifyQueryResult(BaseModel):
    answer: str
    data: dict | None = None
    confidence: float

# PydanticAI defines the contract; Hermes dispatches the call
shopify_query_tool = Tool(
    name="shopify.query",
    args_type=ShopifyQueryArgs,
    result_type=ShopifyQueryResult,
    handler=shopify_query_handler,
)
```

**Advantage:** Type-safe tool boundaries, structured outputs, validation at
every tool call boundary. PydanticAI is MIT, lightweight, no framework gravity.
**Disadvantage:** Does not provide policy enforcement by itself — needs to be
combined with Option A or B.

**Recommended approach:** Start with Option A (Hermes plugin hooks) for speed.
Plan migration to Option B (external service) if/when infrastructure-level
isolation becomes necessary. Use PydanticAI models for tool contract validation
regardless of which option.

### Temporal — Durable Workflows (Layer 6)

**Role:** Owns all business-critical stateful flows that cross time boundaries.

**What moves to Temporal:**

| Current location | What it does | Temporal equivalent |
|---|---|---|
| `cron.ts` (Hermes/OpenClaw) | Scheduled sync, briefs, alerts | Temporal Schedule |
| `sync.ts` | Data sync with retry | Temporal Workflow with retry policy |
| `webhook.ts` | Webhook processing | Temporal Workflow triggered by webhook |
| Shell scripts (`approve-onboarding.sh`) | Onboarding approval flow | Temporal Workflow with human signal |
| `provision.ps1` | Tenant provisioning | Temporal Workflow with compensation |

**How Hermes and Temporal interact:**

```
User message → Hermes → tool call "sync my store"
                      → policy broker allows
                      → Hermes tool starts Temporal workflow
                      → Temporal runs sync with retries, checkpointing
                      → Temporal signals completion
                      → Hermes delivers result to user via Telegram
```

For long-running operations:

```
User message → Hermes → "onboard new store"
                      → starts Temporal onboarding workflow
                      → Temporal runs OAuth, waits for approval signal
                      → operator approves (via Temporal UI or control plane)
                      → Temporal continues provisioning
                      → Temporal signals Hermes on completion
                      → Hermes delivers "your store is ready" via Telegram
```

**What Hermes keeps:** Simple cron (daily brief delivery, quick health checks)
can stay in Hermes' built-in cron. Complex, multi-step, retry-sensitive workflows
move to Temporal.

**Key principle:** Hermes proposes, Temporal executes. The assistant suggests
actions; durable workflows own the execution.

### LangGraph Patterns (Not the Framework)

**Role:** Source of reusable patterns, not a runtime dependency.

**Patterns to adopt:**

1. **Planning-as-a-tool** — A Hermes tool that forces the LLM to decompose
   complex requests into explicit steps before acting. Does not require
   LangGraph — just a well-designed tool prompt.

2. **Checkpoint-based human-in-the-loop** — Temporal already provides this
   natively via workflow signals and timers. No need for LangGraph's HITL
   mechanism when Temporal's is production-grade.

3. **Sub-agent delegation with isolated contexts** — Hermes already supports
   `delegate_task` for sub-agent spawning. For more controlled delegation,
   Temporal child workflows provide the same isolation with durability.

4. **State reducers for concurrent writes** — Useful pattern for aggregating
   parallel tool results. Can be implemented in the domain package layer
   without LangGraph.

**What we do NOT adopt from LangGraph:**
- The `langgraph-api` server (proprietary)
- Graph-based state machines for the main conversation loop (Hermes handles this)
- LangGraph's checkpointing (Temporal's is more mature for workflow durability)

### PydanticAI — Structured Tool Layer

**Role:** Type-safe tool definitions, structured outputs, and input validation.
Used as a library, not a runtime.

**Where it fits:**

1. **Tool contract definitions** — Every tool's input and output is a Pydantic
   model. Validation happens before execution, structured outputs are guaranteed.

2. **Domain package interfaces** — The Shopify domain package exposes typed
   interfaces that any runtime (Hermes, future replacement) can consume.

3. **Structured outputs from LLM calls** — When the assistant needs to produce
   structured data (not just text), PydanticAI's structured output support
   provides reliable parsing.

**What PydanticAI does NOT do in this architecture:**
- It does not replace Hermes as the conversation runtime
- It does not own the tool dispatch loop
- It does not manage the messaging gateway

### Control Plane + Data Layer (Layers 7-8)

**Role:** Tenant registry, entitlements, policy state, system of record.

**This is independent of Hermes.** The control plane is a separate service
(TypeScript, per research/22) that:
- Manages tenant lifecycle
- Stores policy tiers per tenant
- Provides the policy broker with tenant context
- Exposes operator controls
- Tracks desired vs observed state

**Data split (unchanged from research/22):**
- Postgres: system of record (tenants, policies, integrations)
- Redis: ephemeral coordination (locks, rate limits, cache)
- Object storage: artifacts and evidence
- Semantic memory: hybrid retrieval (QMD or equivalent)
- Temporal knowledge: time-bounded facts (if needed)

## What Changes in the Current Codebase

### What stays the same
- Shopify plugin business logic (queries, alerts, briefs, sync, webhooks)
- GraphQL client with retry/throttling
- Domain ontology and scoring logic
- Tenant config structure
- Operator tooling (provisioning, approval scripts)

### What changes
- **Tool dispatch** gains a policy check layer (Hermes plugin hook or service)
- **Long-running workflows** move from shell scripts to Temporal workflows
- **Cron scheduling** splits: simple delivery stays in Hermes, durable jobs
  move to Temporal Schedules
- **Tool interfaces** gain Pydantic model definitions for type safety
- **Audit events** flow to a structured audit log (not just session transcripts)
- **Tenant policy** becomes a first-class data model in the control plane

### What does NOT change
- Hermes/OpenClaw remains the assistant runtime
- Telegram remains the primary delivery channel
- The Shopify plugin remains the domain package
- The operator workflow remains human-mediated for beta

## Migration Sequence

This is additive, not destructive. Each step improves the system without
breaking what works.

### Phase 1: Policy broker via Hermes hooks

- Write a Hermes policy broker plugin using `pre_tool_call` / `post_tool_call`
- Define tool allowlists per tenant profile
- Add structured audit logging for tool calls
- Define Pydantic models for existing tool interfaces
- **Risk:** Low. Additive plugin, does not change existing tool behavior.
- **Gate:** Must not slow down WP-029/WP-030.

### Phase 2: Temporal for durable workflows

- Deploy Temporal (self-hosted, single-node for beta)
- Migrate onboarding workflow from shell scripts to Temporal
- Migrate sync scheduling from Hermes cron to Temporal Schedules
- Keep Hermes cron for simple delivery (daily brief, quick checks)
- **Risk:** Moderate. Introduces a new infrastructure dependency.
- **Gate:** After WP-030 closes and external-store proof is complete.

### Phase 3: Control plane service

- Build tenant registry as a standalone TypeScript service
- Move policy state from Hermes profile config to control plane
- Add operator dashboard for tenant lifecycle management
- Wire policy broker to read tenant policy from control plane
- **Risk:** Moderate. New service, new deployment surface.
- **Gate:** After Phase 2 stabilizes and beta scales beyond owner + 1.

### Phase 4: Observability and evals

- Instrument Hermes, policy broker, Temporal workflows with OpenTelemetry
- Build eval harness for agent quality regression detection
- Add golden trace management
- **Risk:** Low (observability is additive).
- **Gate:** Continuous, starting from Phase 1.

## Why This Is Better Than Replacing the Runtime

| Approach | What you get | What you lose | Risk |
|---|---|---|---|
| Replace with Hermes only | Better shell, same gaps | Time, tested deployment | Low cost, low value |
| Replace with LangGraph | Better orchestration | Product surface, Telegram, self-hosted freedom | High cost, open-core trap |
| Replace with PydanticAI + Temporal | Clean architecture | Product surface, messaging, operational muscle | High cost, rebuild from scratch |
| **Compose around Hermes** | **Best product surface + missing layers** | **Nothing — additive** | **Incremental, reversible** |

The composition approach:
- Preserves the tested product surface that users interact with
- Adds missing capabilities incrementally
- Each phase is independently valuable
- No big-bang migration risk
- Aligns exactly with the layered reference architecture (research/22)

## Risks and Mitigations

### Risk: Hermes API instability (pre-1.0)

**Mitigation:** Keep the policy broker, Temporal workflows, and domain package
loosely coupled to Hermes internals. Use Hermes' plugin API as the integration
surface — if Hermes changes, only the plugin adapters change.

### Risk: Two-language split (Python Hermes + TypeScript domain)

**Mitigation:** This already exists (OpenClaw is TypeScript, but the vision
targets PydanticAI in Python). The domain package can expose an HTTP/gRPC
interface that either language can call. Or: port the Shopify domain package
to Python as part of the Hermes migration. The business logic is
framework-agnostic.

### Risk: Operational complexity (Hermes + Temporal + Postgres + control plane)

**Mitigation:** Phase the rollout. Beta operates with Hermes + policy plugin
only (Phase 1). Temporal arrives only when durable workflows are actually
needed (Phase 2). Control plane arrives only when multi-tenant management
exceeds what profile-based isolation handles (Phase 3).

### Risk: Hermes community direction diverges from product needs

**Mitigation:** The composition model explicitly treats Hermes as replaceable
(layer 2). If Hermes diverges, the policy broker, Temporal workflows, control
plane, and domain package survive. Only the messaging gateway and conversation
loop need to be replaced — which is the smallest possible blast radius.

## Decision Framework

This composition model should be adopted if:
- [x] The product surface (messaging, persona, skills) is more valuable than
  the runtime internals
- [x] The missing layers (policy, workflows, control plane) can be added
  without forking the runtime
- [x] The integration points (plugin hooks, tool dispatch) are stable enough
  to build on
- [x] The migration is additive and reversible at each phase

This composition model should be rejected if:
- [ ] Hermes' plugin API proves too unstable to build policy enforcement on
- [ ] Hermes' conversation loop cannot be reliably intercepted for policy checks
- [ ] The two-language split creates unacceptable operational overhead
- [ ] Hermes community direction actively conflicts with product requirements

## Relationship to Prior Research

- **research/16** recommended PydanticAI + Temporal. This doc does not
  contradict that — it integrates those recommendations as infrastructure
  layers beneath Hermes rather than as a full runtime replacement.
- **research/22** defined the 8-layer reference architecture. This doc maps
  specific technologies to each layer for the first time.
- **research/33** evaluated Hermes as a runtime replacement. This doc reframes
  Hermes as the product surface layer, not the whole stack.
- **research/34** evaluated LangGraph. This doc adopts LangGraph's patterns
  without adopting the framework or its open-core boundary.

---

*Codex synthesis to be appended below.*

## Codex Synthesis

This is the right reframing.
The most important improvement is that it stops treating "runtime choice" as the
main architecture decision and puts the emphasis back on boundary ownership.

I would tighten the recommendation in three ways.

### 1. In-process policy is a valid first slice, not the final answer

The doc is correct that Hermes/OpenClaw hook interception is the fastest path to
an initial policy layer.

But that layer should be treated as:

- **Phase-1 risk reduction**
- **not** the final trust boundary

If the assistant process is compromised, in-process policy can be bypassed.
So the architectural line should be explicit:

- Phase 1: hook-based mediation for speed and behavior shaping
- Phase 2+: external broker or service boundary for real authority separation

That distinction matters because otherwise the repo may accidentally treat
"policy plugin exists" as equivalent to "policy boundary exists."

### 2. Temporal should own business-critical execution earlier than the full control plane

The sequence is basically right, but the critical point is:

- control plane can wait
- durable execution should not wait once write-sensitive workflows matter

In other words, the highest-leverage extraction is not "build admin systems."
It is:

- move onboarding/provisioning/approval/retry flows into Temporal
- keep Hermes/OpenClaw as the initiating and reporting surface

That is the step that converts the assistant from "smart shell with side effects"
into "surface over a durable system."

### 3. PydanticAI should be used primarily at the service/tool boundary, not as a cosmetic type layer

The strongest use of PydanticAI here is not just schema cleanup for Hermes tools.
It is:

- typed broker requests
- typed workflow inputs/outputs
- typed domain package contracts
- structured agent outputs where LLM reasoning is still involved

That keeps the contract stable even if Hermes/OpenClaw later gets replaced.

If PydanticAI is only used as a nicer validator inside the runtime shell, the
architectural benefit is smaller.

### Practical sequencing

If we turn this into actual implementation guidance, I would sequence it like this:

1. Add hook-based mediation and audit logging around the current runtime surface.
2. Convert high-risk write paths into typed intent emission instead of direct execution.
3. Move those intents into Temporal-backed workflows.
4. Only after that, decide whether the external broker/control-plane split needs
   to harden further for scale or multi-tenant isolation.

That sequence preserves the product surface while reducing the most dangerous
failure modes first.

### Final decision statement

The best path is not to make Hermes/OpenClaw more powerful.
It is to make them **less authoritative** while preserving their excellent user
surface.

That means:

- keep Hermes/OpenClaw for interaction, presence, and approvals
- move durable execution into Temporal
- move contract definition into typed service boundaries
- move final authority for side effects out of the assistant process over time

That is the composition model most consistent with the repo's existing reference
architecture and the lowest-risk way to keep the best current product surface.
