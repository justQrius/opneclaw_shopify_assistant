# Memory Architecture: Evaluating Options for a Shopify AI Assistant

*Covers the four types of memory a business AI assistant needs, OpenClaw's built-in
options (builtin, QMD, LanceDB), external alternatives (Mem0, Zep/Graphiti, Qdrant),
and the recommended layered architecture for a per-tenant Shopify assistant.*

---

## Why Memory Matters More Here Than in Most AI Products

A generic chatbot needs session memory. A *personal business assistant* needs much
more than that. A store owner talks to this agent every day. They reference past
conversations, standing preferences, and evolving business facts:

> "How's inventory looking this week — same story as last month?"
> "Keep my tone formal in all automated reports."
> "We had a flash sale last Black Friday — help me plan this year's."

Without persistent, searchable memory, the assistant starts fresh every session.
Every preference has to be re-stated. Every past decision is forgotten. The product
degrades to a tool, not a partner.

---

## The Four Types of Memory Needed

### 1. Operational Store Knowledge
*What's happening in the store right now.*

Source: live Shopify data via the `shopify-assistant` plugin — sales, inventory,
products, orders. This is not "memory" in the traditional sense — it's structured
data fetched on demand and synced via `shopify.syncNow`. The plugin handles this
via GraphQL queries; no memory backend is involved.

**Storage**: Plugin-managed cache (already built). Not covered here.

### 2. Semantic Memory
*Preferences, standing instructions, past decisions, business context.*

"Always alert me when inventory drops below 20 units."
"This store is targeted at outdoor enthusiasts, 25–45, mid-market."
"I prefer to send promotional emails on Tuesday mornings."

This is conversational knowledge that accumulates over time. Needs to be:
- Retrieved by semantic similarity (not exact keyword match)
- Injected automatically into relevant conversation context
- Written by both agent and user

**Storage**: This is where the memory backend choice matters most.

### 3. Episodic Memory
*What happened in past conversations.*

The ability to reference earlier sessions: "Last week you asked about the Q4 restock
plan — shall I pull that up?" or "You mentioned a supplier issue last month."

Episodic memory has different query patterns — it's often accessed by recency or by
event type, less by semantic similarity.

**Storage**: QMD can index conversation JSONL transcripts (experimental feature).

### 4. Temporal Knowledge
*How facts change over time.*

This is the hardest type to get right. Business facts are *time-bound*:
- "My top product was the Ultralight Tent" — was true in summer, may not be true now
- "We're out of the blue hoodie in XL" — true this week; false after restock
- "We paused all paid ads during the supply chain disruption" — was true for 3 months

Without temporal awareness, the agent surfaces outdated facts with false confidence.
This requires a knowledge graph that tracks *when facts became valid and when they
were superseded*.

**Storage**: Requires temporal graph architecture (Zep/Graphiti). Not covered by
standard vector search.

---

## OpenClaw Built-In Memory Options

OpenClaw has two primary memory backends and one optional vector extension.

### Option A: `builtin` (Default — SQLite)

The default backend. Uses SQLite full-text search (FTS5) under the hood.

**Config:**
```json
{
  "memory": { "backend": "builtin" }
}
```

**How it works:**
- Markdown files as primary storage (`MEMORY.md` + daily session logs)
- SQLite FTS5 for keyword search
- `memory_search` and `memory_get` tools exposed to the agent

**Limitations for a business assistant:**
- Keyword matching only — semantic similarity not supported
- No vector embeddings — "ultralight tent" won't retrieve memories about "lightweight outdoor gear"
- Works well for short-term recall; degrades as memory grows large
- No temporal awareness

**Assessment**: Adequate for a prototype or demo; insufficient for a production
personal assistant where the store owner accumulates months of preferences and context.

---

### Option B: `qmd` (QMD — BM25 + Vector Hybrid) ← *Recommended*

QMD is a local-first search sidecar built by the OpenClaw team. Source:
[`github.com/tobi/qmd`](https://github.com/tobi/qmd). It combines BM25 full-text
search with dense vector embeddings and optional reranking — the same hybrid search
approach used by modern enterprise search systems.

**Config:**
```typescript
// In openclaw.json:
{
  "memory": {
    "backend": "qmd",
    "qmd": {
      "updateInterval": 5,          // minutes between index rebuilds
      "maxResults": 6,              // max memories injected per query
      "snippetLength": 700,         // chars per snippet
      "maxInjectedLength": 4000,    // total chars injected into context
      "temporalDecay": true,        // recency boost (optional)
      "decayHalfLife": 30           // days — memories older than this rank lower
    }
  }
}
```

**TypeScript config type (from OpenClaw source):**
```typescript
export type MemoryConfig = {
  backend?: "builtin" | "qmd";
  citations?: "auto" | "on" | "off";  // show sources in agent responses
  qmd?: MemoryQmdConfig;
};
```

**How it works:**
- Runs via Bun + `node-llama-cpp` as a sidecar process — no Ollama daemon required
- Auto-downloads GGUF embedding models on first run
- Indexes markdown memory files as documents
- Exposes three search modes:
  - `search` — fast BM25+vector hybrid (default, good for most queries)
  - `query` — slower, best recall: query expansion + hybrid + reranking
  - `vsearch` — pure vector/semantic search only

**Temporal decay:**
- Optional recency boost: newer memories rank higher by default
- Exponential decay with configurable half-life (default: 30 days)
- "Evergreen" files can be flagged to never decay (e.g., standing preferences)

**Session memory (experimental):**
- Can index conversation JSONL transcripts in addition to markdown files
- Allows querying past conversations as documents

**Scope awareness:**
- Memory is scoped per tenant — prevents cross-tenant memory leakage
- In the per-tenant container model, each agent has its own QMD index

**Why QMD beats `builtin` for this use case:**
- BM25+vector hybrid dramatically outperforms SQLite FTS on semantic queries
- "Out of stock summer collection" finds memories tagged with "inventory" + "warm weather"
- Reranking mode gives best-in-class recall for high-value queries
- Temporal decay naturally surfaces recent context over stale facts
- Local-first — no external API calls, no network latency, works offline
- No additional service to operate — QMD runs inside the agent's process

---

### Option C: `memory-lancedb` (Vector-Only Extension)

An optional OpenClaw extension that adds LanceDB as a dedicated vector store, with
automatic capture and recall hooks.

**Config (openclaw.plugin.json for the extension):**
```json
{
  "embedding": {
    "provider": "openai",
    "model": "text-embedding-3-small"
  },
  "autoCapture": true,
  "autoRecall": true,
  "categories": ["preference", "fact", "decision", "entity", "other"]
}
```

**How it works:**
- `autoCapture`: automatically extracts memories from conversations and stores them
- `autoRecall`: automatically retrieves relevant memories before each agent response
- Categorizes memories (preference, fact, decision, entity, other)
- Uses OpenAI embeddings — requires OpenAI API key, adds API cost

**Trade-offs vs. QMD:**

| | QMD | memory-lancedb |
|---|---|---|
| Search quality | BM25 + vector + reranking | Vector only |
| Auto-capture | No (agent writes explicitly) | Yes |
| Cost | Local (free) | OpenAI API per embedding |
| Dependencies | Bun + GGUF model (auto-downloaded) | LanceDB + OpenAI |
| Temporal decay | Optional, built-in | Not built-in |

**Assessment**: The auto-capture feature is appealing, but the vector-only search
is weaker than QMD's hybrid mode. If auto-capture is important, it could be layered
*on top of* QMD — use memory-lancedb for automatic extraction, write results to
files that QMD indexes.

---

## External Memory Options

These are third-party services that could replace or augment OpenClaw's built-in
memory. Per the integration policy in [doc 11](./11-integration-strategy.md), all
are accessed via their official MCP servers through mcporter.

### Mem0 — Universal AI Memory Layer

**Repo**: [`mem0ai/mem0`](https://github.com/mem0ai/mem0)
**MCP Server**: [`mem0ai/mem0-mcp`](https://github.com/mem0ai/mem0-mcp)

Mem0 is a managed memory layer for AI applications. It extracts, stores, and retrieves
memories using a hybrid vector + knowledge graph approach.

**Performance claims (from their benchmarks):**
- 26% higher accuracy vs. OpenAI memory baseline
- 91% lower latency than naive full-context approaches
- 90% token cost savings through smart memory injection

**Key features:**
- Multi-LLM (Claude, OpenAI, Gemini, Ollama — not Claude-specific)
- Hybrid vector + graph: semantic search + relational traversal
- Memory types: fact, preference, procedural, episodic
- `memory_add`, `memory_search`, `memory_get_all` via MCP

**Integration via mcporter:**
```bash
mcporter config add mem0 --url https://mcp.mem0.ai
mcporter auth mem0  # OAuth or API key
```

**Trade-offs:**
- Managed service — data leaves the container (relevant for per-tenant isolation)
- API cost (separate from OpenAI)
- More powerful for multi-user / cross-session use cases; single-tenant per container
  model doesn't require multi-tenancy features
- Excellent option if memory becomes complex enough to warrant a dedicated service

**Assessment**: Strong option for Phase 2 or 3 when memory complexity grows.
For Phase 1, QMD (local, zero-cost, no external dependency) is preferred.

---

### Zep / Graphiti — Temporal Knowledge Graph

**Repo**: [`getzep/graphiti`](https://github.com/getzep/graphiti) (open source)
**MCP Server**: Official Zep MCP server

Graphiti is a temporal knowledge graph built specifically for AI agents. Unlike
standard vector stores, it tracks *when* facts became valid and when they were
superseded.

**How it works:**
- Each fact is stored with a `valid_at` / `invalid_at` timestamp
- Three search methods: cosine similarity, BM25 full-text, BFS graph traversal
- When a new fact contradicts an old one, the old fact is marked invalid — not deleted
- Connects to: Neo4j, FalkorDB, Amazon Neptune, Kuzu

**Why this matters for a business assistant:**

Consider: "Our main supplier is SupplierCo." — entered in March.
In August: "We switched our main supplier to NewCo after the quality issues."

Without temporal memory, both facts are in the index. The agent might retrieve the
stale one. With Graphiti, the March fact has `invalid_at = August` — it's accessible
historically ("who was our supplier in March?") but won't surface as the current answer.

**Business-specific use cases where this is essential:**
- Inventory levels ("we were out of XL blue hoodies") — becomes false after restock
- Marketing decisions ("we're running a 20% sitewide sale") — time-bounded
- Operational state ("the EU warehouse is closed for maintenance") — temporary fact
- Strategic pivots ("we're pausing influencer marketing") — superseded facts matter

**Integration:**
- Self-hostable (Graphiti OSS + Neo4j or FalkorDB)
- Or managed Zep Cloud

**Assessment**: The most architecturally correct solution for business temporal
knowledge. High complexity to deploy (graph database). Recommended for Phase 2 when
the assistant has accumulated enough business history that stale facts become a
noticeable problem.

---

### Qdrant — Vector Store / Semantic Memory

**Repo**: [`qdrant/qdrant`](https://github.com/qdrant/qdrant)
**MCP Server**: [`qdrant/mcp-server-qdrant`](https://github.com/qdrant/mcp-server-qdrant)
**MCP Tools**: `qdrant-store` and `qdrant-find`

Qdrant is a high-performance vector database. The MCP server exposes it as a
semantic memory layer for AI agents.

**Assessment**: Qdrant is excellent at pure vector search at scale. However, for
our use case, QMD already provides hybrid BM25+vector search locally, without
requiring a separate service. The main reason to reach for Qdrant would be:
- Scale beyond what QMD can handle locally (unlikely for a single-tenant assistant)
- As a vector store backend *under* Mem0 (Mem0 supports Qdrant as its vector store)

**Assessment**: Not needed for Phase 1. Could be incorporated as Mem0's backend
if Mem0 is adopted in Phase 2.

---

## Recommended Architecture: Layered Memory Stack

For the Shopify AI assistant, the recommended approach is a three-layer stack that
can be adopted incrementally.

```
┌─────────────────────────────────────────────────────────┐
│  Layer 3 (Phase 2+): Temporal Knowledge                 │
│  Zep/Graphiti — tracks how business facts change        │
│  "what was true then" vs. "what is true now"            │
├─────────────────────────────────────────────────────────┤
│  Layer 2 (Phase 1, core): Semantic Memory               │
│  QMD — BM25+vector hybrid, local, zero API cost         │
│  Preferences, instructions, past decisions, context     │
├─────────────────────────────────────────────────────────┤
│  Layer 1 (Already built): Operational Store Data        │
│  Shopify plugin — live GraphQL queries, synced cache    │
│  Sales, inventory, products, orders                     │
└─────────────────────────────────────────────────────────┘
```

### Layer 1 — Operational Store Data (Already Built)

The `shopify-assistant` plugin with `shopify.syncNow` and `shopify.query`. This is
not memory — it's structured data fetched on demand. No changes needed.

### Layer 2 — QMD for Semantic Memory (Phase 1)

Switch the OpenClaw config from `"backend": "builtin"` to `"backend": "qmd"`.

```json
{
  "memory": {
    "backend": "qmd",
    "citations": "auto",
    "qmd": {
      "updateInterval": 5,
      "maxResults": 6,
      "temporalDecay": true,
      "decayHalfLife": 30
    }
  }
}
```

**What gets stored here:**
- Owner preferences and standing instructions
- Business context (target audience, product categories, positioning)
- Recurring patterns ("we always restock in early November")
- Past decisions with rationale
- Flagged insights from Shopify data (agent writes these via `memory` tool)

**Per-tenant isolation:** Each tenant's container has its own QMD index. No
cross-tenant leakage is possible in the per-container deployment model.

**On-boarding:** When a new tenant is provisioned, the agent runs an onboarding
conversation to capture initial preferences and store them in QMD. This becomes
the foundation for context injection on day one.

### Layer 3 — Zep/Graphiti for Temporal Knowledge (Phase 2)

Add after Phase 1 is stable and the assistant has accumulated enough business
history that temporal accuracy becomes meaningful (typically 3–6 months of active use).

**What gets stored here (not in QMD):**
- Time-bounded operational states ("inventory pause on EU SKUs through December")
- Supplier and vendor relationships that change
- Marketing and promotion history (what ran when, what worked)
- Pricing and discount history
- Strategic pivots and their context

**Integration path:** Deploy Graphiti OSS with FalkorDB (simpler than Neo4j for
single-tenant). Connect via official Zep MCP server through mcporter.

---

## What's Not Recommended

| Option | Reason |
|---|---|
| `builtin` (SQLite) for production | Keyword-only search; degrades with scale; no semantic recall |
| `memory-lancedb` as primary | Vector-only is weaker than QMD hybrid; adds OpenAI API cost; auto-capture can be noisy |
| Mem0 (Phase 1) | External service overhead; single-tenant container model doesn't need multi-tenant memory; QMD covers the use case locally |
| Qdrant standalone | No added value over QMD for single-tenant; use as Mem0 backend if Mem0 is adopted |
| Community memory OpenClaw skills | Unreviewed code; supply chain risk; see [doc 11](./11-integration-strategy.md) |

---

## Per-Tenant Memory Isolation (Security Note)

Memory isolation is automatic in the per-container deployment model:

- Each tenant runs in its own Docker container (see [doc 07](./07-technical-architecture.md))
- QMD indexes are stored at a container-local path — no shared filesystem
- OpenClaw's QMD implementation is scope-aware: conversation memories from group
  channels are stored separately from private/agent scope
- Zep/Graphiti (Phase 2): one graph database per tenant, or per-user namespacing
  in Graphiti (supports `user_id` partitioning natively)

There is no mechanism for one tenant's memories to leak to another's. The only
shared layer is the base container image.

---

## Agent System Prompt Guidance

The agent's onboarding flow should write three categories of memory to QMD on
tenant setup:

```
1. Business Profile (evergreen — never decays)
   - Store name, domain, niche
   - Target customer description
   - Product categories and flagship products
   - Tone/voice preferences

2. Operating Preferences (evergreen)
   - Communication style
   - Alert thresholds (inventory, sales drops)
   - Report schedule preferences
   - Time zone and working hours

3. Initial Business Context (standard decay)
   - Current promotions
   - Seasonal patterns known to the owner
   - Key supplier relationships
   - Recent decisions made before AI assistant adoption
```

These are written once during onboarding and updated by the agent as context
evolves. QMD's temporal decay ensures stale context gradually yields to newer
information.

---

## Migration Path

| Phase | Memory config | What's in memory |
|---|---|---|
| Phase 1 | `qmd` (backend switch from builtin) | Preferences, instructions, business context, episodic notes |
| Phase 2 | QMD + Zep/Graphiti (via mcporter) | Add temporal knowledge layer for business facts that change |
| Phase 3 (optional) | QMD + Graphiti + Mem0 | Full hybrid if multi-tenant memory management warrants it |

---

## References

- [05 — Full Product Vision](./05-full-product-vision.md) — memory in the capability map
- [07 — Technical Architecture](./07-technical-architecture.md) — per-tenant container model
- [09 — Security and Access](./09-security-and-access.md) — agent memory write permissions
- [11 — Integration Strategy](./11-integration-strategy.md) — how to connect external memory via mcporter
- [`github.com/tobi/qmd`](https://github.com/tobi/qmd) — QMD source
- [`getzep/graphiti`](https://github.com/getzep/graphiti) — Graphiti open source
- [`mem0ai/mem0`](https://github.com/mem0ai/mem0) — Mem0
- [`qdrant/mcp-server-qdrant`](https://github.com/qdrant/mcp-server-qdrant) — Qdrant MCP server
