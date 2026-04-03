# Browser Tier Options For Hermes And OpenClaw

Date: 2026-04-02

Status: exploratory research note for `WP-038`; not a ratified decision by itself.

---

## Why This Exists

`WP-038` proved that widening the owner-facing runtime requires more than a
safe search wrapper. The product needs a deeper public-web investigation tier,
but that tier must still preserve the project's core trust model:

- public-web only
- read-only
- explicit source labeling
- no direct Shopify/store authority
- no silent login / upload / download / form-submission behavior
- no treating page content as instructions

This note compares browser-capable options that could work with both Hermes and
OpenClaw and records the current recommendation.

---

## Problem Statement

The current `web_research` wrapper is intentionally shallow. It is useful for:

- public claim verification
- lightweight competitor lookup
- source-labeled external evidence

It is not enough for:

- JS-heavy websites
- multi-page public investigation
- following a small chain of public links
- richer product-surface research that feels genuinely agentic

Hermes' built-in `web` lane was tested during `WP-038`, but it was the wrong
fit for the current owner runtime because it leaked into browser-style behavior
without giving us a clean, bounded public-browser trust boundary.

So the next question is not whether we need browser capability. We do.

The real question is: which browser-capable option gives us the best balance of
agentic usefulness, portability, and controllability?

---

## Evaluation Criteria

Any candidate for the owner-facing browser tier should be judged against:

1. **Portability**
   Can it be used from both Hermes and OpenClaw without rewriting the whole
   product surface?

2. **Boundary control**
   Can we bound allowed domains, actions, page count, and output size?

3. **Read-only posture**
   Can we keep the first slice public-web, read-only, and clearly separated
   from any write/action capability?

4. **Operational simplicity**
   Can we deploy it on the current proof host without introducing a large new
   platform burden?

5. **Attribution quality**
   Can the runtime cite where claims came from and avoid turning external pages
   into implicit instructions?

6. **Future fit**
   Does it compose well with the broader architecture:
   runtime surface -> bounded tools -> deterministic trust boundary?

---

## Candidates

### 1. `agent-browser` CLI

Primary source:
- <https://github.com/vercel-labs/agent-browser>

Supporting docs:
- <https://agent-browser.dev/configuration>

What it is:
- an agent-oriented browser CLI designed to expose browser automation to LLM
  workflows
- installable as a CLI and usable from scripts/wrappers

What makes it attractive:
- CLI-first, which makes it portable across Hermes and OpenClaw
- purpose-built for agent use, not just generic automation
- documented control surface around boundaries, output limits, and action
  policy
- good fit for a wrapped `public_browser_research` lane

Risks / cautions:
- still browser-capable, so a wrapper is required
- must be run with a read-only initial policy and bounded session rules
- should not be exposed raw on the owner surface

Current recommendation:
- **best cross-runtime next candidate**

Why:
- the project needs something usable from both Hermes and OpenClaw
- `agent-browser` is the cleanest browser-capable substrate that still feels
  agent-native and wrapper-friendly

### 2. OpenClaw native browser

Primary source:
- <https://docs.openclaw.ai/tools/browser>

What it is:
- OpenClaw's managed browser capability
- supports isolated browser profile handling
- exposes explicit security knobs

What makes it attractive:
- already integrated into OpenClaw
- serious browser model, not a toy wrapper
- docs explicitly discuss security posture and dangerous behaviors like page
  evaluation

Risks / cautions:
- OpenClaw-specific, so weaker as a cross-runtime portability choice
- should be hardened explicitly if used:
  - isolated profile
  - no user profile attach
  - disable `evaluate`
  - public-web only in first slice

Current recommendation:
- **best native OpenClaw path**

Why:
- if OpenClaw becomes the primary surface again, this is the obvious browser
  tier to use first

### 3. Playwright MCP

Primary source:
- <https://github.com/microsoft/playwright-mcp>

What it is:
- a Playwright-backed MCP server for browser automation

What makes it attractive:
- powerful
- familiar automation substrate
- easy to compose with agent frameworks

Risks / cautions:
- excellent automation substrate, weak trust boundary by itself
- official docs do not treat origin filters as a hard security boundary
- strong fit for engineering/QA automation; weaker fit for direct owner-facing
  research unless wrapped tightly

Current recommendation:
- **not the default owner-facing browser tier**

Why:
- too easy to mistake "available origin controls" for a real safety boundary

### 4. Browser Use

Primary sources:
- <https://docs.browser-use.com/>
- <https://pypi.org/project/browser-use/>

What it is:
- an agent/browser framework with OSS and cloud usage patterns

What makes it attractive:
- mature ecosystem
- browser-native agent posture
- capable of deeper task execution

Risks / cautions:
- stronger autonomy bias than we want right now
- telemetry and cloud-leaning operational patterns require deliberate hardening
- less crisp fit for the repo's trust-boundary-first owner surface

Current recommendation:
- **possible later, not first choice**

Why:
- it can likely be made safe when self-hosted and wrapped, but it is not the
  narrowest or cleanest fit for the current phase

### 5. Browserbase / Stagehand

Primary sources:
- <https://www.stagehand.dev/>
- <https://docs.browserbase.com/guides/security>

What it is:
- remote browser infrastructure plus browser-agent tooling

What makes it attractive:
- strong enterprise isolation story
- real browser workers
- good fit for a more industrial browser layer later

Risks / cautions:
- heavier infrastructure choice than needed for the current packet
- more operational/vendor shape than the proof host needs right now

Current recommendation:
- **strong later option, too heavy for the first owner-browser slice**

### 6. Hermes built-in `web` / `browser`

Observed locally on the proof host during `WP-038`:
- Hermes CLI has both built-in `web` and `browser` available
- Telegram surface was intentionally narrowed
- when built-in `web` was enabled for the owner runtime, it partially routed
  into browser-style behavior and degraded when `browser` stayed disabled

What makes it attractive:
- already present in Hermes
- no extra install required

Why it is not the current recommendation:
- the boundary between shallow web lookup and deeper browser behavior was not
  clean enough for the packet's trust model
- exposing it directly on Ownerbot would blur the "public lookup" vs "browser
  investigation" tiers

Current recommendation:
- **do not use raw built-in `web` as the final owner-facing browser answer**
- if Hermes browser becomes the chosen path later, it should be treated as a
  separate tier with explicit guardrails and evaluation, not as a drop-in
  replacement for `web_research`

---

## Search / Research MCP Options

These are not the same as a full browser tier. They matter because a good
search/research MCP can cover a large share of "look this up" use cases without
exposing the full blast radius of browser automation.

### Brave Search MCP

Primary sources:
- <https://github.com/brave/brave-search-mcp-server>
- <https://api-dashboard.search.brave.com/documentation/resources/security>

What it is:
- an official Brave MCP server for search-oriented tools:
  - `brave_web_search`
  - `brave_news_search`
  - `brave_local_search`
  - `brave_video_search`
  - `brave_image_search`
  - `brave_summarizer`

Notable fit for this repo:
- strong match for a shallow `web_research` tier
- local stdio or Docker deployment is supported
- tool whitelist / blacklist controls are explicitly supported
- safer than a full browser for owner-facing public lookup

Why it is attractive:
- official
- search-first, not browser-first
- parameter-level controls (freshness, safesearch, country, result count)
- explicit supported-tools whitelisting
- Brave documents operational security posture for the Search API

Why it is not the whole answer:
- still search-based, not a JS-capable browser
- cannot replace a real public-browser research lane when page rendering or
  multi-hop investigation is required

Current recommendation:
- **best MCP candidate for shallow owner-facing web lookup**

### Tavily MCP

Primary sources:
- <https://docs.tavily.com/documentation/mcp>
- <https://docs.tavily.com/documentation/integrations/openclaw>
- <https://docs.tavily.com/documentation/tavily-cli>

What it is:
- search + extract + map + crawl
- available as remote MCP, local MCP, and CLI
- officially documented for OpenClaw integration

Why it is attractive:
- strongest current fit for OpenClaw specifically
- official OpenClaw guidance already exists
- supports both shallow search and deeper extraction/crawl workflows
- OAuth-based remote MCP auth is supported, so secrets do not have to live in
  a query string
- CLI exists, which also makes it wrapper-friendly outside MCP

Why it needs care:
- extract/crawl/map are more powerful than simple search
- a raw Tavily MCP connection is broader than the current `web_research`
  threat model
- should be tool-restricted if placed on the owner surface

Current recommendation:
- **best immediate OpenClaw-compatible research stack**
- if adopted for Hermes/OpenClaw parity, start with search/extract only and
  keep crawl/map off until separately threat-modeled

### Exa MCP

Primary sources:
- <https://docs.exa.ai/reference/exa-mcp>
- <https://github.com/exa-labs/exa-mcp-server>
- <https://exa.ai/integrations/exa-mcp>

What it is:
- an official Exa MCP server with multiple capability families:
  - `web_search_exa`
  - `get_code_context_exa`
  - `crawling_exa`
  - optional advanced/company/LinkedIn/deep-research tools

Why it is attractive:
- unusually strong breadth
- very good for company research, code/doc search, and structured public-web
  research
- tools can be explicitly enabled through the server URL / config
- Exa ships ready-made Claude skills that already encode tool restrictions for
  research workflows

Why it needs care:
- very broad if all tools are enabled
- company research, LinkedIn search, and deep researcher go beyond a simple
  owner-facing lookup tier
- remote hosted MCP is convenient but increases dependence on a third-party
  hosted control plane

Current recommendation:
- **best MCP candidate for a dedicated research lane**
- not the first owner-facing shallow lookup provider unless tools are narrowed
  aggressively

### Perplexity MCP

Primary sources:
- <https://docs.perplexity.ai/docs/getting-started/integrations/mcp-server>
- <https://github.com/perplexityai/modelcontextprotocol>
- <https://docs.perplexity.ai/docs/admin/rate-limits-usage-tiers>
- <https://docs.perplexity.ai/getting-started/pricing>

What it is:
- an official MCP server exposing:
  - `perplexity_search`
  - `perplexity_ask`
  - `perplexity_research`
  - `perplexity_reason`

Why it is attractive:
- official
- fast path to current web answers
- deep research and reasoning are available through one vendor surface

Why it needs care:
- this is less "search results as evidence" and more "vendor reasoning over web
  search"
- strong fit for analyst/reviewer workflows, weaker fit for a strict
  deterministic trust boundary
- deep research is materially more expensive and rate-limited than plain search

Current recommendation:
- **useful as a higher-level analyst lane, not as the primary owner-facing
  evidence tier**

---

## Recommendation For Search MCPs

If the repo adds research/search MCPs in addition to the current wrappers, the
best fit by role is:

1. **Brave Search MCP**
   - first choice for shallow owner-facing external lookup
   - safest MCP shape among the researched options because it stays closer to
     search than browsering/crawling

2. **Tavily MCP**
   - first choice for OpenClaw-native integration or a richer but still
     controllable research layer
   - especially attractive because OpenClaw already has official Tavily
     integration docs

3. **Exa MCP**
   - first choice for a dedicated higher-signal research lane
   - especially good for company / code / structured public-web research

4. **Perplexity MCP**
   - useful as an analyst/research assistant lane
   - not the first choice for owner-facing "show your work" trust boundaries

The important architectural point is:

- a search/research MCP is usually a better answer than a raw browser for
  shallow web lookup
- a browser tier is still needed later for JS-heavy or multi-hop public-web
  investigation
- those should remain separate tiers

---

## Security Baseline

For third-party agent/browser layers, the project should assume:

- MCP servers are not safe by default
- browser automation is not safe by default
- any page may contain prompt injection or misleading instructions
- origin filtering is not the same as a complete safety boundary

Reference sources:
- Anthropic Claude Code MCP docs and security guidance:
  - <https://docs.anthropic.com/en/docs/claude-code/mcp>
  - <https://docs.anthropic.com/s/claude-code-security>
  - <https://support.anthropic.com/en/articles/11697096-anthropic-mcp-directory-policy>

Implication for this repo:
- do not add a browser layer directly to the owner surface without a repo-local
  wrapper, rules, and explicit eval scenarios

---

## Current Recommendation

For the next widening step after shallow `web_research`:

1. Keep the current `web_research` wrapper as the shallow external lookup tier.
2. If we replace or augment that tier with MCP-backed search, prefer:
   - Brave Search MCP for shallow owner-facing lookup
   - Tavily MCP for OpenClaw-native research
   - Exa MCP for a dedicated research lane
3. Add a separate `public_browser_research` tier for deeper page-level
   investigation.
4. Prefer `agent-browser` CLI as the first implementation candidate for that
   tier.
5. Keep the first browser slice:
   - public-web only
   - read-only
   - explicit provenance
   - bounded domains / hops / output
   - no auth, no uploads/downloads, no form submission
6. Preserve the architecture rule:
   runtime surface remains agentic, but the trust boundary is still explicit.

This produces the right layered model:

- `web_research` -> shallow public lookup
- `search_mcp` -> optional stronger shallow/structured external lookup
- `public_browser_research` -> deeper bounded page investigation
- later `operator_execute` -> separate, approval-gated action tier

---

## What This Means For Hermes And OpenClaw

### Hermes

Near term:
- keep `web_research` as a plugin-level bounded wrapper
- do not rely on raw built-in `web` as the long-term answer
- if a browser tier is added, expose it as a new explicit tier, not as silent
  overflow from `web_research`

### OpenClaw

Near term:
- OpenClaw remains the portability and rollback runtime
- if a portability proof packet is run later, the same product behavior should
  be implemented against the neutral contracts while using OpenClaw's native
  browser as the runtime-specific adapter

This keeps the architectural promise intact:
- browser implementation can vary by runtime
- product behavior and trust rules should not

---

## Status To Revisit

Revisit this note when:

- `WP-038` is extended to include a browser tier
- a portability proof packet is opened for OpenClaw
- the owner-facing browser tier needs stronger JS-heavy site support
- the project decides whether `agent-browser` is the browser substrate of
  record or just the first experiment
