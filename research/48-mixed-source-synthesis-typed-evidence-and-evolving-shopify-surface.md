# 48. Mixed-Source Synthesis, Typed Evidence, and the Evolving Shopify Surface

Date: 2026-04-04

## Why This Note Exists

`WP-039` exposed a real product-surface limitation:

- the remaining failure is not missing tools
- it is not stale memory anymore
- it is not mainly a SOUL/prompting problem

The live failure is that broad mixed-source answers still over-interpret thin
store reads and keep iterating too long on the external side.

This note asks:

1. What is the right general solution pattern?
2. What should live in runtime/persona behavior vs orchestration vs tool output
   shaping vs the Shopify plugin surface?
3. What should the repo build next instead of adding more prompt-local rules?

## Repo-Grounded Observation

The current Shopify Hermes tools are shaped for direct human reading, not for
truthful downstream synthesis.

In [broker_tools.py](../runtime/hermes/plugins/shopify_broker/broker_tools.py),
the `shopify_*` handlers all return rendered text strings like:

- `render_products_result(response)`
- `render_orders_result(response)`
- `render_inventory_result(response)`
- `render_search_result(response)`

That means the model receives:

- natural-language summaries
- flattened lists
- minimal explicit field typing
- little distinction between:
  - exposed fact
  - absent fact
  - unknown / not requested

This is the core product risk behind the current `WP-039` comparison failures.

## Durable External Finding

The current official agent stack direction is consistent across vendors:

- use structured outputs between nodes
- keep routing/orchestration bounded
- validate intermediate data
- avoid relying on free-form text as the main internal protocol

This is not just a prompting preference. It is now a common production pattern.

## Primary-Source Findings

### 1. OpenAI explicitly recommends structured outputs between nodes

OpenAI's current agent safety guidance says to use structured outputs to
constrain data flow between nodes because prompt injections and unexpected
free-form text can otherwise propagate downstream.

Key point:

- "By defining structured outputs between nodes ... you eliminate freeform
  channels that attackers can exploit to smuggle instructions or data."

Source:
- OpenAI, "Safety in building agents" (current docs, crawled 2026-04-04)
  https://developers.openai.com/api/docs/guides/agent-builder-safety

This matters here even though `WP-039` is not primarily a security packet.
The same structural advice applies to truthfulness and synthesis quality:
free-form intermediate text is brittle.

### 2. LangChain/LangGraph treat structured output as the normal agent boundary

LangChain's current docs describe structured output as returning predictable
data, not free-form text, and place validated structured output into agent
state. LangGraph's workflow docs show routing, planning, and evaluation using
typed schemas for intermediate decisions.

Key points:

- structured output returns JSON objects, Pydantic models, or dataclasses
- provider-native structured output is the most reliable method when available
- routing, planning, and evaluator steps are shown as typed schemas in the
  workflow graph

Sources:
- LangChain, "Structured output" (crawled 2026-04-04)
  https://docs.langchain.com/oss/python/langchain/structured-output
- LangGraph, "Workflows and agents" (crawled 2026-04-04)
  https://docs.langchain.com/oss/python/langgraph/workflows-agents

This is the closest off-the-shelf confirmation of the pattern we need:

- broad natural prompt in
- typed intermediate state
- bounded synthesis out

### 3. Claude now treats structured outputs as production-grade, not a prompt trick

Anthropic's current docs and release notes say structured outputs are generally
available and guarantee schema conformance via constrained decoding. Anthropic
also explicitly says that for valid JSON matching a schema, structured outputs
should be used instead of relying on prompt engineering tricks.

Sources:
- Anthropic release notes (January 29, 2026)
  https://platform.claude.com/docs/en/release-notes/overview
- Anthropic "Get structured output from agents"
  https://platform.claude.com/docs/en/agent-sdk/structured-outputs
- Anthropic "Increase output consistency"
  https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency

This reinforces the same conclusion:
do not treat prompt prose as the primary correctness mechanism for structured
agent behavior.

### 4. PydanticAI frames outputs as typed end products with validation/retries

PydanticAI's current output docs treat output type as a first-class contract and
support strict output tools, structured output types, and validation/retry
behavior.

Source:
- PydanticAI, "Output"
  https://ai.pydantic.dev/output/

This is another confirmation that the right abstraction is:

- generate typed result
- validate it
- retry or reject if it violates the contract

not:

- let the model improvise prose
- patch the prose rules until it behaves

## Synthesis

The repo's current failure mode matches what the external docs warn about.

We currently do this:

1. fetch store-side read
2. render it into prose too early
3. fetch external-side read
4. ask the model to synthesize both free-form texts
5. try to suppress hallucinations with persona rules

That is the wrong internal protocol for broad mixed-source operator behavior.

The better general pattern is:

1. fetch store-side evidence as typed facts
2. fetch external-side evidence as typed facts
3. pass those facts into a bounded synthesis contract
4. produce a final operator answer with explicit:
   - findings
   - evidence
   - unknowns
   - recommended next action

## What Should Live Where

### Runtime / Persona (`SOUL.md`)

Keep only:

- high-level operator stance
- trust/authority invariants
- broad evidence-separation rules
- memory hygiene rules

Do not keep solving product-surface failures here with one-off clauses.

### Orchestration / Controller Layer

This is where broad mixed-source behavior should improve.

It should own:

- step budgeting
- stopping conditions
- source pairing logic
- "one grounded read per side is enough by default"
- bounded final synthesis contract

Not every question needs a controller, but broad mixed-source questions likely
do.

### Tool Output Shaping

This is the most immediate fix path.

The repo needs structured intermediate evidence for important tool families.
At minimum, mixed-source comparisons should stop depending on prose-only tool
returns.

### Shopify Plugin / Domain Surface

This is a first-class product dependency.

The plugin should evolve from:

- human-readable text only

to:

- human-readable answer surface
- plus structured comparison-ready evidence surface

Examples of better store-side comparison evidence:

- exact product list
- exact price ladder
- vendor names
- variant counts
- optional richer fields only when actually exposed
- explicit `unknown` markers for:
  - descriptions not fetched
  - policies not fetched
  - testimonials not fetched
  - shipping claims not fetched

That is better than forcing the model to infer what the store "must be."

## Recommendation

### Recommended next fix pattern

Do **not** keep expanding `SOUL.md` for this class of bug.

Instead:

1. add a structured-evidence path for the Shopify read families most relevant to
   broad comparison and synthesis
2. add a bounded comparison/synthesis contract that consumes:
   - typed store evidence
   - typed external evidence
   - explicit unknowns
3. keep the final user-facing answer open-ended and operator-like

This should not become a giant library of prompt-specific wrappers.
It should be a small reusable substrate for:

- store vs external comparison
- "what changed and what matters?"
- strategic operator summaries
- later multi-system comparisons

## Smallest Correct Next Slice

The smallest next slice is not a new broad workflow system.

It is:

### `WP-039A — Typed Evidence For Broad Mixed-Source Synthesis`

Scope:

- add a structured evidence shape for store-side comparison reads
- optionally add a structured evidence shape for `public_browser_research`
- add one bounded synthesis step for mixed-source comparison answers
- keep `SOUL` principle-based
- prove the fix on the failing broad comparison prompts

This would directly test whether the current blocker is primarily:

- thin Shopify surface
- lack of typed evidence
- lack of bounded synthesis

My inference is that all three matter, but the first two are the best place to
start.

## Practical Implications For This Repo

1. The Shopify plugin should no longer be treated as a fixed backend.
2. The current `render_*_result()` pattern is a product constraint.
3. The next improvement should prefer:
   - typed evidence
   - bounded synthesis
   - richer plugin/domain outputs
   over:
   - more SOUL clauses
   - more prompt-specific routing rules

## Bottom Line

The repo has now reached the limit of prompt-local patching for this problem.

The right next move is:

- structured intermediate evidence
- thin bounded synthesis
- ongoing evolution of the Shopify adapter surface

That is the durable path to a broader, more truthful operator surface.

## Sources

### Internal

- [WP-039 capability sourcing](../.handoff/wp-039-capability-sourcing.md)
- [CURRENT](../.handoff/CURRENT.md)
- [broker_tools.py](../runtime/hermes/plugins/shopify_broker/broker_tools.py)
- [45](./45-open-ended-agentic-surface-and-emergent-routines.md)
- [46](./46-daily-admin-load-and-agentic-admin-opportunities.md)
- [47](./47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md)

### External

- OpenAI, "Safety in building agents"
  https://developers.openai.com/api/docs/guides/agent-builder-safety
- LangChain, "Structured output"
  https://docs.langchain.com/oss/python/langchain/structured-output
- LangGraph, "Workflows and agents"
  https://docs.langchain.com/oss/python/langgraph/workflows-agents
- Anthropic, "Get structured output from agents"
  https://platform.claude.com/docs/en/agent-sdk/structured-outputs
- Anthropic, "Increase output consistency"
  https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency
- Anthropic release notes overview
  https://platform.claude.com/docs/en/release-notes/overview
- PydanticAI, "Output"
  https://ai.pydantic.dev/output/
