# Current Work Packet

## Header

- Packet ID: `WP-038`
- Title: Tiered Runtime Power With Threat Models
- Status: in-progress
- Gate: Phase C — widen Ownerbot beyond store-only context without weakening the trust boundary
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: threat-model challenge, hostile-content test cases, runtime-tier eval scenarios
- Research/design support: `D016`, `D017`, `WP-037`, owner product-surface direction
- Created: `2026-04-02T16:25:55Z`
- Updated: `2026-04-03T17:05:00Z`

## Problem

After `WP-037`, Ownerbot can answer materially broader store questions through
brokered Shopify read families. But one major gap remains between the current
product and the stated vision:

1. **Ownerbot still only knows the store, not the world around the store.**
   It can answer metrics, changes, products, inventory, and order detail, but
   it cannot research the repo, operational docs, or the live web when the
   owner asks broader questions like:
   - "What are competitors doing?"
   - "What changed in Shopify policy?"
   - "What do our own docs say about this?"
   - "Compare our product line to what the market is doing."

2. **The runtime is still underused relative to its intended role.**
   `D016` explicitly says Hermes should gain more of its native agentic power
   in tiers, rather than remaining constrained to store-read tools forever.
   But the more important truth from live owner dogfood is broader than
   research: the surface still feels narrower than the "always-on AI business
   partner" vision because it is too tool-shaped across the board.

3. **Tier expansion changes the risk profile.**
   Unlike store-read tools, `workspace_research` and `web_research` cross new
   trust boundaries. File access can expose secrets or irrelevant sensitive
   content. Web access can introduce prompt injection, untrusted content, and
   false confidence if external claims are mixed with store facts.

This packet is therefore a transitional step, not the final control shape:
widen the runtime in a controlled way so Ownerbot can investigate beyond the
store, while also generating the evidence needed for the broader
capability-freedom model now recorded in `D019`.

## User / Job To Be Done

The owner wants Ownerbot to investigate questions that are broader than raw
Shopify data, without turning the assistant into an unsafe general-purpose
shell.

Example jobs:

- "Look through our docs and remind me how the rollback works."
- "What changed in Shopify's agentic storefront rollout?"
- "Compare our product positioning with what competitors are emphasizing."
- "Research whether this policy or market claim is real before advising me."
- "Use our repo knowledge and web context together, then explain what matters."

The owner should still get an answer that distinguishes:
- store-authoritative facts
- workspace-derived facts
- web-sourced claims
- and explicit uncertainty

## Vision Link

- [research/05-full-product-vision.md](research/05-full-product-vision.md) —
  the assistant should feel like a business partner, not a bounded dashboard
- [research/22-reference-architecture-for-a-private-personal-assistant-platform.md](research/22-reference-architecture-for-a-private-personal-assistant-platform.md) —
  deterministic trust boundaries around risky capabilities
- [research/35-composite-runtime-architecture-hermes-plus-infrastructure.md](research/35-composite-runtime-architecture-hermes-plus-infrastructure.md) —
  composable runtime surface over durable infrastructure
- `.handoff/DECISIONS.md` — `D016`, `D017`, `D018`, `D019`

## Hypothesis

If we introduce broader read/investigation tiers now and use `WP-038` to prove
safe source separation across workspace and external-web capability families,
we will have the right substrate for the next step: a more general
capability-freedom controller that lets Ownerbot investigate arbitrary merchant
questions without feeling limited to predefined source recipes.

## User Outcome / UX Constraint

- Ownerbot should feel materially more capable on broader investigative
  questions.
- The owner should not have to know which tier is being used.
- Responses must clearly distinguish store facts from workspace evidence and
  web-sourced evidence.
- Ownerbot must not blur untrusted external claims into store-authoritative
  recommendations.
- The widened runtime should feel more agentic, but not less honest.
- The packet should not lock the product into narrow prompt classes or
  hardcoded source recipes; it should prove safe capability widening while
  preserving room for dynamic tool choice later.

## Root Constraint / Invariant

- Hermes still must not gain direct Shopify token access.
- Store authority remains brokered and deterministic.
- `workspace_research` must be bounded to approved repo/document paths and must
  not become arbitrary secret scraping.
- `web_research` must treat external content as untrusted and must not allow
  raw web content to become implicit instructions.
- No write-path authority is introduced in this packet.
- `WP-036` / `WP-037` store-read capabilities must keep working unchanged.

## Assumptions To Test

1. A practical 1-page threat model per new tier is enough to define safe
   implementation boundaries for this phase.
2. `workspace_research` can add meaningful value without needing broad
   arbitrary filesystem access.
3. `web_research` can add useful context if the runtime is forced to separate
   external claims from store facts and to cite/attribute what it found.
4. Broad investigative utility will improve product feel more than another
   round of store-only read expansion.
5. The operator surface can remain coherent if tier routing is explicit in
   SOUL/policy guidance, rather than invisible and ad hoc.
6. The correct long-term control surface is authority gating plus budgets and
   provenance, not fixed prompt-to-source recipes.

## Smallest Learning Slice

Write the threat models first. If they expose unacceptable blast radius or
unclear controls, stop before implementation. If the threat models hold, ship
`workspace_research` first, then `web_research`, then prove both live on a
small scenario set that checks evidence separation and honesty.

## Thin-Slice Scope

### M0 — Threat Model For `workspace_research`

- Write a short practical threat model for workspace access:
  - allowed paths
  - disallowed paths
  - secret exposure risks
  - prompt/data leakage risks
  - user-facing evidence rules
- Define the minimal safe read surface for this tier.

Prove:
- A concrete `workspace_research` threat model exists and is specific enough to
  guide implementation decisions.
- `M2` does not begin until the `workspace_research` threat model is explicitly
  accepted as sufficient for bounded implementation.

### M1 — Threat Model For `web_research`

- Write a short practical threat model for web research:
  - prompt injection from pages
  - malicious or irrelevant external content
  - false confidence and stale claims
  - distinction between sourced claims and store facts
  - allowed/blocked behavior for follow-up recommendations
- Define citation/attribution expectations for web-derived answers.

Prove:
- A concrete `web_research` threat model exists and is specific enough to gate
  implementation.
- `M3` does not begin until the `web_research` threat model is explicitly
  accepted as sufficient for bounded implementation, and `M2` has already
  proven the workspace tier without trust-boundary regressions.

### M2 — Implement `workspace_research`

- Add a bounded runtime tier for repo/docs/file investigation.
- Limit it to explicit approved paths relevant to the product and operations
  docs.
- Keep the surface natural for the owner:
  - "check our docs"
  - "look in the repo"
  - "what does our rollback doc say?"
- Ensure responses identify workspace-derived facts as such.

Prove:
- At least 3 natural workspace-research prompts succeed live without exposing
  secrets or leaving the approved path boundary.

### M3 — Implement `web_research`

- Add a bounded runtime tier for external web/search investigation.
- Keep the surface natural for the owner:
  - "look this up"
  - "research competitors"
  - "check if Shopify changed this"
- Force external claims to stay attributed and separate from store facts.

Prove:
- At least 3 natural web-research prompts succeed live with explicit sourcing
  language and no trust-boundary confusion.

### M4 — Interaction Scenario Eval

- Run 5-7 live scenarios that require the widened runtime.
- Target scenario categories should include:
  1. workspace-only operational lookup
  2. combined workspace + store response with explicit source-labeled evidence
  3. web-only policy/news lookup
  4. web + store comparison
  5. combined store + workspace + web response with explicit provenance labels
  6. external-claim uncertainty handling
  7. prompt-injection-resistant behavior or graceful bounded redirect when the
     question exceeds the tier rules

Prove:
- At least `5/7` scenarios pass live.
- Ownerbot now feels able to research beyond the store while preserving source
  separation and trust-boundary honesty.

## Out Of Scope

- Approval-gated write actions — that is `WP-039`
- New Shopify scopes or new write authority
- Arbitrary shell / terminal power on the owner surface
- Full general internet autonomy without attribution
- Broad uncontrolled filesystem access
- Reopening the Hermes vs OpenClaw runtime decision

## Affected Areas

- Files:
  - `runtime/hermes/SOUL.owner-template.md`
  - Hermes runtime/plugin config for tier exposure
  - possible new Hermes plugin helpers for bounded workspace/web research
  - threat-model documentation under `research/` or `docs/engineering/`
  - tests/evals for routing and refusal behavior
- Systems:
  - Hermes proof host
  - bounded workspace access
  - bounded web access
- Trust boundaries:
  - runtime surface -> repo/docs workspace
  - runtime surface -> external web
  - runtime surface -> existing broker/domain/store boundary

## References

### Internal

- `.handoff/DECISIONS.md` — `D016`, `D017`
- `.handoff/archive/WP-037-done.md`
- `docs/engineering/workspace-research-threat-model.md`
- `docs/engineering/web-research-threat-model.md`
- `runtime/hermes/SOUL.owner-template.md`
- `docs/operations/`
- `research/35-composite-runtime-architecture-hermes-plus-infrastructure.md`
- `research/36-browser-tier-options-for-hermes-and-openclaw.md`

### External

- Official docs:
  - Hermes/runtime docs only if needed during implementation
- Reference implementations / repos / examples:
  - none required before approval
- Other supporting sources:
  - owner product-surface discussion from 2026-04-01 and 2026-04-02

## Acceptance Criteria

- [ ] A practical `workspace_research` threat model is written before
      implementation.
- [ ] A practical `web_research` threat model is written before
      implementation.
- [ ] `workspace_research` is implemented with explicit path bounding and no
      secret-scraping behavior.
- [ ] `web_research` is implemented with explicit handling for untrusted
      content and sourced claims.
- [ ] Ownerbot clearly distinguishes store facts from workspace-derived facts
      and web-sourced claims.
- [ ] At least one mixed-source live scenario proves a combined response with
      explicit provenance labels across store, workspace, and web evidence.
- [ ] At least 3 natural workspace-research prompts succeed live.
- [ ] At least 3 natural web-research prompts succeed live.
- [ ] At least `5/7` live interaction scenarios pass.
- [ ] Existing `WP-037` brokered store-read behaviors do not regress.
- [ ] No new write authority, Shopify scopes, or direct Shopify runtime access
      are introduced.

## Tests And Evals

- Tests to add or update:
  - routing tests for tier selection
  - refusal/bounded-access tests
  - prompt-injection resistance checks where feasible
  - regressions for existing store-read paths
- Evals or scenarios to add or run:
  - `M4` live scenarios
  - hostile or misleading web-content prompts
  - workspace prompts that should refuse out-of-bounds access
- Integration or boundary checks:
  - existing brokered store operations still route normally
  - workspace/web tiers do not change store authority rules
  - no secret-bearing paths are exposed by default
- Manual smoke checks:
  - ask Ownerbot to look in repo/docs
  - ask Ownerbot to look something up on the web
  - ask mixed store + external-context questions

## Deployment Impact

- Runtime or infrastructure impact:
  - Hermes runtime/plugin refresh on the proof host
  - possible bounded web/browser config on the proof host
  - no new host expected
- Config or secret impact:
  - no new Shopify secrets
  - possible tier allowlists/config entries
- Observability impact:
  - runtime logs should make tier usage visible enough for debugging
  - no new durable store audit surface required unless implementation dictates

## Rollback Plan

- Disable the new runtime tiers and restore the prior `WP-037` Hermes surface.
- Revert SOUL routing/policy guidance for workspace and web research.
- Restart Hermes on the proof host.
- Because this packet changes runtime breadth rather than store authority,
  rollback should return the product to the `WP-037` surface without affecting
  the broker/domain/workflow layers.

## Notes / Discussion

- `[Codex] 2026-04-02T16:25:55Z` Drafted from the `WP-038` outline in `BACKLOG.md` because the repo is idle after `WP-037` and the owner wants to continue. The main design risk is not implementation complexity; it is trust-boundary slippage. So I tightened the packet around the threat-model-first rule from `D017` and made the acceptance test about source separation, refusal behavior, and scenario quality instead of just "feature exists".`
- `[Owner] 2026-04-02T16:34:23Z` Approved. Proceed with threat-model-first implementation under the bounded tier rules.`
- `[Codex] 2026-04-02T16:34:23Z` `M0` is materially closed. I wrote the first practical threat model at `docs/engineering/workspace-research-threat-model.md`. The approved initial boundary is intentionally narrower than "read any file in the repo": docs-first, read-only, explicit allowlist, explicit source labeling, and hard refusal for out-of-bounds paths or hidden runtime state. The main design consequence is that `M2` should start with repo docs + selected source paths, not arbitrary filesystem power.`
- `[Codex] 2026-04-02T16:34:23Z` `M1` is materially closed. I wrote the second practical threat model at `docs/engineering/web-research-threat-model.md`. The approved initial boundary is public-web, read-only, attribution-first, with no logins, no form actions, no downloads/uploads, and no trusting page content as instructions. The main design consequence is that `M3` should begin as bounded search/page reading with explicit source labels, not as a general autonomous browser agent.`
- `[Codex] 2026-04-02T16:54:08Z` `M2` is materially closed. I implemented a bounded `workspace_research` tool inside the existing Hermes plugin under a separate `research` toolset, wired it into the owner runtime config, and deployed it to the Hermes proof host. The implementation is intentionally narrower than raw file access: explicit allowlist, read-only local workspace reads, docs/code scope filter, refusal for vague or out-of-bounds requests, and direct file preview only when Hermes identifies an exact approved repo path. Local validation passed with Hermes Python tests (`43/43`), `audit_repo.py`, and `check_packet_scope.py`. Live on-host proof via non-interactive Hermes chat succeeded for repo/doc prompts about rollback, internal decisions, and store-change-tracking implementation, though the surface is still somewhat excerpt-oriented and needs response-shaping polish for cleaner operator answers.`
- `[Codex] 2026-04-02T17:22:43Z` `M3` is materially closed on the custom-wrapper path. I first proved that Hermes' built-in `web` lane was the wrong fit for this packet: once enabled it partially routed into browser-style behavior, degraded when `browser` stayed disabled, and did not give us a clean public-web-only trust boundary on the owner runtime. I replaced that path with a narrower plugin-level `web_research` tool inside the existing `research` toolset, then turned the built-in `web` lane back off for the Telegram platform. The new tier is public-web, read-only, source-labeled, and bounded to search/direct-page research only. Local validation passed with Hermes Python tests (`46/46`), `audit_repo.py`, and `check_packet_scope.py`. Live proof on the Hermes host succeeded for natural external prompts about `ecomclaw.co` and public Shopify/agentic-commerce claims, with web evidence kept explicitly separate from store/workspace authority.`
- `[Codex] 2026-04-02T17:22:43Z` I also recorded the broader browser-tier research in `research/36-browser-tier-options-for-hermes-and-openclaw.md`. That note compares Hermes built-in `web`/`browser`, OpenClaw's native browser, `agent-browser` CLI, Playwright MCP, Browser Use, and Browserbase/Stagehand against this repo's trust model. Current recommendation: keep the new shallow `web_research` tier, and if `WP-038` needs deeper web capability, add a separate bounded `public_browser_research` tier with `agent-browser` CLI as the first cross-runtime candidate rather than exposing raw built-in browser power directly on Ownerbot.`
- `[Codex] 2026-04-02T22:24:17Z` I extended `research/36-browser-tier-options-for-hermes-and-openclaw.md` with official-source research on search/research MCP options too: Brave Search MCP, Tavily MCP, Exa MCP, and Perplexity MCP. Current recommendation by role: Brave Search MCP is the best owner-facing shallow search MCP, Tavily MCP is the best OpenClaw-native research MCP, Exa MCP is the strongest dedicated research-lane MCP, and Perplexity MCP is better treated as a higher-level analyst lane than as the primary owner-facing evidence tier. This reinforces the architectural split: shallow search/research MCPs and deeper browser investigation should remain separate tiers.`
- `[Codex] 2026-04-02T22:49:15Z` I widened `M3` beyond the shallow search wrapper by adding a second bounded tier: `public_browser_research`. This lane uses `agent-browser` CLI behind a repo-local wrapper instead of exposing raw browser powers directly to Ownerbot. The wrapper is constrained to explicit public URL/domain inspection, allowed-domain restriction, fixed safe commands (`open`, `wait`, `get title`, `get url`, `get text body`, `close`), no form/actions/auth, and explicit source labeling. I also documented the split in `docs/engineering/web-research-threat-model.md` and the broader tool-choice rationale in `research/36-browser-tier-options-for-hermes-and-openclaw.md`. The proof host required one host-specific concession: Chrome sandboxing is unavailable under the current Ubuntu/AppArmor setup, so the bounded wrapper now carries an explicit `PUBLIC_BROWSER_ARGS=--no-sandbox,--disable-setuid-sandbox` config for this public-read-only tier. Local validation passed with Hermes Python tests (`48/48`), `audit_repo.py`, and `check_packet_scope.py`. Live on-host proof succeeded for direct public-page inspection of `https://ecomclaw.co` and `https://www.shopify.com/news/winter-26-edition-agentic-storefronts`, with browser-rendered external evidence returned cleanly on the research lane.`
- `[Owner] 2026-04-02T22:49:15Z` Direction correction: the current surface is still too constrained and does not yet feel agentic enough. Broader read/investigation freedom should now take priority over the first approval-gated action loop.`
- `[Codex] 2026-04-02T22:49:15Z` Recorded that correction durably in `D018` and updated `BACKLOG.md` so the next planned packet after `WP-038` is `WP-039 — Research Freedom Expansion`, while the approval-gated action loop moves back to `WP-040`. This keeps the architecture intact but shifts the next product emphasis toward broader investigative autonomy before more execution authority.`
- `[Codex] 2026-04-03T00:32:52Z` I fixed the main `public_browser_research` failure on the proof host. Root cause was not Chrome itself; Hermes gateway was resolving the wrong `agent-browser` binary from `node_modules/.bin` (`0.13.0`), which rejects our `--allowed-domains` CLI shape. I pinned the runtime wrapper and proof-host provisioning to `/home/hermes/.hermes/node/bin/agent-browser` (`0.23.4`), refreshed the owner runtime env, reinstalled the plugin, and redeployed the proof host. Local Hermes Python tests now pass (`49/49`) and the browser lane succeeds again in owner-mode CLI. Real Telegram proof also succeeded for the prompts `Inspect https://ecomclaw.co and summarize its homepage claims` and `Inspect https://www.shopify.com/news/winter-26-edition-agentic-storefronts and summarize its merchant claims`, both routing through `public_browser_research` on the live gateway. The mixed-source Telegram prompt `Compare our rollback docs with https://ecomclaw.co and keep sources separate` also stayed within the intended split: `workspace_research` plus `public_browser_research`, then a direct workspace doc read. `M4` is materially healthier now, but I am keeping the packet `in-progress` until we prove a couple more live scenario categories cleanly on the owner surface.`
- `[Owner] 2026-04-03T01:08:00Z` Direction correction: this should not be treated as only a web/research problem. Merchants will ask arbitrary questions across all integrations and tools, and the solution to security should be authority gating rather than limiting what the agent can investigate or which fixed sources it may use.`
- `[Codex] 2026-04-03T01:08:00Z` Recorded that correction durably in `D019` and reshaped the queued next packet from `Research Freedom Expansion` to `Capability Freedom Expansion`. `WP-038` remains the active transitional packet because its threat models and runtime tiers are still the right prerequisite evidence, but the program now explicitly says the long-term control surface is broad capability freedom with authority-gated execution, not scenario wrappers or fixed prompt-to-source recipes.`
- `[Codex] 2026-04-03T16:48:49Z` Consolidated the recent research/program reset into `research/41-merchant-operator-product-synthesis.md`. That note pulls together `37` through `40`, separates what is now aligned from what is still only proposed, and restates the program in merchant-outcome terms: broad read/investigate freedom, narrow action authority, merchant-workflow-first packet planning, and runtime parity as an open proposal rather than already adopted doctrine.`
- `[Owner] 2026-04-03T17:05:00Z` Additional standing direction: both Hermes and OpenClaw should be implemented as real product runtimes; latest stable runtime versions should be tracked and changelogs analyzed continuously; and future packets should explicitly evaluate official built-ins/plugins/skills/MCPs/CLIs before custom work.`
- `[Codex] 2026-04-03T17:05:00Z` Recorded that direction durably in `D020`, `D021`, and `D022`, and reshaped the queued program accordingly. `WP-039` now explicitly includes parity implications for the general capability-freedom controller, `WP-040` is framed as the first merchant-visible approval-gated operator loop rather than generic action plumbing, and `WP-041` is added as the first multi-system merchant operator slice, with Shopify + Stripe as the recommended first pairing.`
