# WP-040 Parity Gap Map

Date: 2026-04-05
Packet: `WP-040`

## Purpose

Record the real parity picture after the first live OpenClaw owner-surface
dogfood pass, then decide the next packet from that evidence.

## Summary Verdict

OpenClaw is now a real owner-facing runtime, not a rollback-only environment.
The remaining gaps are no longer bootstrap/runtime viability gaps. They are
product-surface gaps.

Main conclusion:

- parity is now real enough to stop treating OpenClaw as hypothetical
- OpenClaw is still behind the Hermes proof surface on operator feel
- the next packet should prioritize broader business/admin capability expansion
  before merchant-specific routines or additional local optimization

## Gap Categories

### 1. Config / Adapter Gaps

Closed during `WP-040`:

- Telegram channel config on latest OpenClaw did not auto-load from the older
  tenant shape
- bundled `telegram` plugin required explicit allowlisting
- tenant channel token needed a synced token-file path
- shared owner bot token required single-poller ownership; Hermes had to be
  stopped for OpenClaw to poll cleanly

Interpretation:

- these were real parity blockers, but they are now understood and solved
- they do not justify new architecture

### 2. Plugin / Adaptor Surface Gaps

Still open:

- broad merchant prompts can still collapse into repeated `shopify.query`
  invocations instead of cleaner operator-sequence behavior
- OpenClaw currently leans too heavily on the monolithic Shopify plugin surface
  for questions like:
  - `Anything weird going on in the store right now?`
  - `Handle this: I feel like we're missing something important.`

Interpretation:

- the Shopify plugin remains a living product dependency
- the current plugin surface is still too coarse for a strong operator feel on
  OpenClaw
- this is a product-surface issue more than a pure runtime issue

### 3. Missing Official-Ecosystem / Capability Breadth

Still open:

- admin/operator prompts are weak because the current OpenClaw tenant surface is
  still mostly:
  - Shopify plugin
  - public web search/fetch
  - browser
- there is still no meaningful live owner surface for:
  - inbox/email
  - calendar / meeting prep
  - docs / workspace memory
  - finance / bookkeeping prep
  - broader follow-up management

Interpretation:

- this is the biggest remaining product gap
- it matches the broader doctrine and research from `43` to `47`
- it should shape the next packet more than local prompt/routing polish

### 4. Runtime-Native Product Differences

Observed:

- OpenClaw has strong native plugin/channel/runtime diagnostics
- OpenClaw gives good visibility into:
  - channel state
  - plugin load state
  - session/task/runtime status
- current owner-surface memory use is still weak in practice:
  - `What admin stuff should I handle today?` mostly returned
    `Nothing stored in memory yet`

Interpretation:

- OpenClaw is not weaker in raw runtime substrate
- but the current product surface is still under-realized on top of that

## Live Prompt Evidence

### Stronger Result

`What should I care about today?`

- tool sequence:
  - `memory_search`
  - `shopify.status`
  - `shopify.evaluatealerts`
  - `shopify.dailybrief`
- interpretation:
  - this is close to the intended operator shape
  - OpenClaw can already feel credible when the prompt maps cleanly onto the
    current Shopify/operator surface

### Mixed / Weaker Results

`Anything weird going on in the store right now?`

- tool sequence included:
  - repeated `shopify.query`
  - `shopify.syncnow`
  - `shopify.testconnection`
- interpretation:
  - too tool-shaped
  - not yet a clean operator read path

`What admin stuff should I handle today?`

- tool sequence:
  - `memory_search`
- answer shape:
  - mostly "nothing stored in memory yet"
- interpretation:
  - honest, but weak
  - confirms that admin/operator capability breadth is still missing

`Handle this: I feel like we're missing something important.`

- tool sequence:
  - `memory_search`
  - repeated `shopify.query`
- runtime:
  - roughly 110 seconds end to end
- interpretation:
  - grounded enough
  - too slow and repetitive
  - still overdependent on the monolithic Shopify seam

## Recommended Next-Step Decision

The next packet should **not** be:

- another OpenClaw bootstrap/config packet
- a local quality-optimization packet
- a merchant-specific routine packet yet

The next packet should be:

## Recommended Next Packet

`WP-041 — Broader Business And Admin Operator Capability Expansion`

Focus:

- expand the owner surface across the real daily admin and operator life
- use runtime-native and official ecosystem capability first
- improve both Hermes and OpenClaw where possible, but use OpenClaw parity
  learnings as direct input

Target capability families:

- inbox / customer-reply drafting
- calendar / meeting prep
- docs / workspace grounding
- finance / bookkeeping prep
- follow-up / reminder surface
- broader browser-led investigation where relevant

Why this should come next:

- it matches the product doctrine
- it addresses the largest real surface gap found in `WP-040`
- it gives both runtimes more of the actual merchant life to operate on
- it is more important than routines or local polish at this stage

## Sequence Recommendation

Recommended near-term queue after `WP-040`:

1. `WP-041 — Broader Business And Admin Operator Capability Expansion`
2. `WP-042 — Merchant-Specific Memory And Emergent Routines`
3. `WP-043 — First Authority-Gated Operator Actions`
4. `WP-044 — Broader Dual-Runtime Merchant Workflow Parity`

## Notes

- Keep `Q003` and `Q004` in `.handoff/QUALITY.md`
- Do not let `shopify.query` routing quality become the mainline roadmap
- Treat Shopify plugin evolution as part of product-surface work, not just
  infra maintenance
