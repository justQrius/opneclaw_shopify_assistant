# Current Work Packet

## Header

- Packet ID: `WP-047`
- Title: Merchant-Zero Flow, Telegram Surface, and Operator Package Architecture
- Status: draft
- Gate: An entrepreneur can sign up, connect systems, and receive first value from a human-like operator living in Telegram
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: merchant-zero flow proof, Telegram Mini App surface, system prompt personality, custom-tool audit, live substrate-catalog verification
- Research support: `53`, `52`, `51`, `42`, `45`, `50`, `05`, `11`
- Decision support: `D029`, `D030`, `D031`, `D032`
- Created: `2026-04-07T20:00:00Z`
- Updated: `2026-04-07T23:10:00Z`

## Problem

WP-046 (dual-runtime parity) was the wrong next packet. Research/51 proved a
deeper correction: the product is a configured agent instance, not a pile of
custom tools. Research/52 extended that correction to the product surface: the
channel IS the product, the merchant-zero end-to-end flow must come before
architecture, and the operator must feel human — not like an AI chatbot.

The repo has no product packaging. An entrepreneur cannot sign up and receive a
working agentic system. The binding constraint is not internal architecture —
it is whether a real merchant can go from signup to first value without
hitting a dead end.

Six of eleven Shopify plugin tool files are deprecated by the research/51
correction. But before auditing custom code, we must prove the surface the
merchant actually experiences: Telegram with Mini Apps, a human-like operator
personality, and a signup → connect → first value flow that works end to end.

## User / Job To Be Done

An entrepreneur should be able to:

1. Land on the web app and understand what this is
2. Sign up and connect their systems (Shopify, Google Workspace)
3. Receive a working operator on Telegram that talks like a business partner
4. Get proactive value from the first message (morning brief, alerts, "here's
   what I can see" summary)
5. Interact with rich artifacts inline in Telegram (dashboards, approval
   buttons, review packets via Mini App)

See research/52 for the full merchant-zero flow, channel audit, and operator
experience doctrine.

## Vision Link

- `research/53-generative-ui-architecture-and-channel-surface.md`
- `research/52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md`
- `research/51-operator-package-architecture-and-custom-code-correction.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `research/05-full-product-vision.md`
- `research/11-integration-strategy.md`

## Hypothesis

If we prove the merchant-zero end-to-end flow on Telegram with a human-like
operator personality, then we have a real product surface that makes all
subsequent architecture work (pack interface, trust boundaries, custom tool
retirement) accountable to a working merchant experience instead of internal
correctness.

## User Outcome / UX Constraint

- The merchant gets a useful operator on day one without connecting anything
  beyond the initial onboarding
- The operator sounds like a business partner, not an AI assistant (see
  research/52 "Human-Like Operator Experience")
- Connecting packs is a configuration step, not a code change
- Rich interactions (dashboards, approvals, review packets) happen inline in
  Telegram, not deferred to a web app
- The web app is the management plane (signup, config, billing, audit archive)

## Root Constraint / Invariant

- Do not build custom code where official or otherwise explicitly trusted
  MCP/native substrate exists
- The Shopify Admin plugin stays as the one deep custom integration
- The channel IS the product — rich interactions happen in Telegram, not the
  web app
- Merchant-zero flow comes before architecture milestones
- System prompt engineering is product work, not an afterthought
- Trust boundaries must be defined per-pack and per-tool
- Deprecated live owner-surface layers are retired only after configured
  replacements are proven on the target runtime
- Deprecated live owner-surface layers must not get standalone packet time or
  interfere with the move toward configured native/MCP substrate
- Non-blocking quality issues go in `.handoff/QUALITY.md`

## Assumptions To Test

1. Telegram Mini Apps can render the rich artifacts the product needs
   (dashboards, approval buttons, review packets, financial summaries)
   using OpenClaw's existing A2UI and Canvas generative UI systems
2. The operator system prompt with human-like personality produces a meaningfully
   better merchant experience than generic AI-assistant tone
3. The agent can perform a representative operator workflow (morning brief or
   store status) using configured native tools + system prompt + official/trusted
   substrate, without custom owner-surface orchestration code staying live
4. Official MCP servers cover enough of the entrepreneur stack to avoid most
   custom integration work
5. A live maintained substrate catalog can serve as a normal planning and
   implementation input rather than occasional research output

## Smallest Learning Slice

Prove the merchant-zero flow: an entrepreneur signs up, connects Shopify,
receives a first message from a human-like operator on Telegram, and gets
proactive value (morning brief, store status, alert) with rich artifacts
inline.

This proves the full surface — not just the plumbing — before investing in
pack interface schemas or trust boundary configuration.

## Thin-Slice Scope

### M0 — Merchant-Zero Flow & Telegram Surface

Prove the end-to-end merchant experience:

- Design and implement the signup → connect → deploy → first value flow
- Set up Telegram bot with Mini App shell for rich artifacts
- Connect OpenClaw's reusable A2UI host contract to the Mini App WebView so the
  operator can render declarative UI (cards, lists, approval flows) inline;
  do not assume the existing node-canvas transport is reusable as-is for
  Telegram (see research/53)
- Prove the operator can send a proactive morning brief or store status with
  inline A2UI artifacts (Card for summaries, List for line items, Button
  for approvals) — not plain text
- Prove the operator personality (human-like, concise, businesslike) in
  actual Telegram conversations
- Default to A2UI for structured information; use Canvas only when the A2UI
  catalog cannot express the UI the operator needs
- This milestone IS the product proof — if this doesn't work, nothing else
  matters

### M1 — System Prompt Architecture

- Design the core operator system prompt with human-like personality (see
  research/52 "Human-Like Operator Experience")
- Include generative UI instructions: operator prefers the explicit A2UI-capable
  rendering path over plain text for structured information (Card for
  summaries, List for items, Button for approvals, TextField for input) (see
  research/53)
- Design pack-specific prompt fragment format
- Design how prompt fragments compose when multiple packs are connected
- Prove the agent can do "morning brief" and "store status" with just
  instructions + configured Shopify plugin + native Google Workspace tools
- Document the system prompt as the primary product artifact

### M2 — Custom Code Audit & Live Substrate Catalog

- Audit every tool in `extensions/shopify-assistant/src/` against what the
  runtime and MCP ecosystem provide natively
- Classify each as: **keep** (Shopify-specific, no native/MCP alternative),
  **replace** (native skill or official MCP server covers this), or
  **simplify** (thin adapter on native, not full custom implementation)
- Produce a concrete deprecation plan with target replacement for each
  deprecated tool
- Refresh and verify the live substrate catalog so every replacement
  recommendation cites current official/vendor-maintained/trustworthy substrate
- This milestone supports M0/M1 by confirming which custom tools can be
  safely retired, but does not block the merchant-zero proof

### M3 — Pack Interface Definition

- Define what a "capability pack" is: MCP server connection config + system
  prompt fragment + trust boundary rules
- Define the pack manifest format (schema)
- Prove it works inside Telegram with:
  - Shopify (existing plugin, custom integration)
  - Google Workspace (native `gog` skill or official `@googleworkspace/cli` MCP)
- Document the onboarding flow for pack connection (how a merchant adds a
  new pack from the web app)

### M4 — Trust Boundary Configuration

- Define per-pack, per-tool read/write/approve policy
- Map to existing runtime tool allow/deny mechanisms
- Prove an entrepreneur can connect Stripe MCP as read-only and later
  upgrade to write-with-approval
- Document the trust model as part of the pack interface

## Out Of Scope

- Building new custom integration code for any service that has an official
  MCP server
- Dual-runtime parity (deferred indefinitely)
- Revenue gating specification (deferred to a later packet per D032)
- Billing implementation
- Multi-tenant provisioning implementation
- Agent-authored routine spec format (later packet)
- Voice interface (later packet)
- Secondary channels — WhatsApp notifications, Discord for teams (later packet)

## Affected Areas

- Files:
  - New: Telegram bot and Mini App (new codebase — location TBD)
  - New: Merchant web app signup/onboarding (new codebase — location TBD)
  - New: Operator system prompt (new artifact)
  - `extensions/shopify-assistant/src/admin-tools.ts` — deprecated, audit for replacement
  - `extensions/shopify-assistant/src/finance-tools.ts` — deprecated, audit for replacement
  - `extensions/shopify-assistant/src/review-tools.ts` — deprecated, audit for replacement
  - `extensions/shopify-assistant/src/memory-tools.ts` — deprecated, audit for replacement
  - `extensions/shopify-assistant/src/followup-tools.ts` — deprecated, audit for replacement
  - `extensions/shopify-assistant/src/supplier-tools.ts` — deprecated, audit for replacement
  - `extensions/shopify-assistant/index.ts` — tool registration changes
  - `extensions/shopify-assistant/openclaw.plugin.json` — possible schema changes
  - `.handoff/` — work packet, decisions
- Systems:
  - Telegram bot + Mini App (new)
  - Merchant web app (new)
  - Agent system prompt (new artifact)
  - MCP server connections (new configuration)
  - Trust boundary policy (new configuration)
- Trust boundaries:
  - per-pack and per-tool read/write/approve policy must be defined before
    any pack with write capability is connected

## References

### Internal

- `research/53-generative-ui-architecture-and-channel-surface.md`
- `research/52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md`
- `research/51-operator-package-architecture-and-custom-code-correction.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `research/05-full-product-vision.md`
- `research/11-integration-strategy.md`

### External

- Official docs:
  - OpenClaw v2026.3.3 capabilities (audited in tmp/runtime-research/repos/runtimes/openclaw)
  - OpenClaw A2UI + Canvas generative UI system (in OpenClaw source: `src/canvas-host/`, `vendor/a2ui/`, `skills/canvas/`)
  - Hermes v0.6.0+ capabilities (audited in tmp/runtime-research/repos/runtimes/hermes-agent)
  - `@googleworkspace/cli` MCP server (official Google Workspace)
  - `mcp.stripe.com` (official Stripe remote MCP)
  - Telegram Bot API + Mini Apps documentation
  - A2UI specification (vendor/a2ui/specification/)
  - CopilotKit AG-UI protocol and generative UI architecture (research/53)
- Reference implementations / repos / examples:
  - Official MCP servers catalog (audited in tmp/runtime-research/repos/integrations/mcp-servers)

## Acceptance Criteria

- [ ] Merchant-zero end-to-end flow works: signup → connect Shopify → receive
      first message from operator on Telegram → get proactive value
- [ ] Telegram Mini App renders at least one rich A2UI artifact inline (Card
      for brief, List for line items, Button for approval) — not just plain text
- [ ] Operator personality is human-like (concise, situational, businesslike)
      — no AI-assistant tone in actual conversations
- [ ] Telegram A2UI adapter works: Mini App hosts `openclaw-a2ui-host`,
      accepts v0.8 A2UI messages, renders Card/List/Button, and relays user
      interactions back to the agent through a Telegram-specific callback path
- [ ] Every custom tool classified as keep, replace, or simplify with target
      replacement
- [ ] Live substrate catalog refreshed and cited for all replacement decisions
- [ ] Core operator system prompt drafted and tested
- [ ] Pack manifest format defined (schema)
- [ ] Shopify pack and Google Workspace pack prove the pack interface inside
      Telegram
- [ ] Per-pack trust boundary rules defined
- [ ] Deprecated tools removed from index.ts registration or clearly marked
- [ ] WP-046 formally superseded

## Tests And Evals

- Tests to add or update:
  - only where pack interface changes plugin behavior
- Evals or scenarios to add or run:
  - merchant-zero flow test: walk through signup → connect → first value
    and verify the operator delivers something useful
  - system prompt behavior test: ask operator for a morning brief, verify
    human-like tone and no AI-assistant language
  - system prompt behavior test: ask operator to triage inbox or check store
    status, verify it uses native/connected substrate without custom tools
  - Telegram Mini App test: load a Mini App page hosting `openclaw-a2ui-host`,
    deliver a fixed v0.8 A2UI payload, verify Card/List/Button render, click an
    action, and verify the callback reaches the agent/runtime path
- Integration or boundary checks:
  - verify deprecated tools are no longer registered or are clearly marked
- Manual smoke checks:
  - dogfood the operator on Telegram with system prompt + native substrate

## Deployment Impact

- Runtime or infrastructure impact:
  - new Telegram bot and Mini App deployment
  - new merchant web app deployment (or initial scaffold)
  - adding MCP server connections to tenant config
  - removing deprecated tool registrations from index.ts
- Config or secret impact:
  - Telegram bot token and Mini App configuration
  - may need MCP server credentials in tenant config
- Observability impact:
  - system prompt behavior should be observable through session transcripts
  - merchant-zero flow should be observable end to end

## Rollback Plan

- Revert index.ts tool registration changes if deprecated tool removal breaks
  existing operator workflows
- Keep deprecated tool files in source (marked DEPRECATED) until replacement
  is proven in production
- MCP server connections are additive config — remove config to disconnect
- Telegram bot and web app can be disabled independently without affecting
  existing plugin functionality

## Deferred Quality Follow-Ups

- Existing non-blocking runtime/product seams remain in `.handoff/QUALITY.md`
- Full deprecation and removal of deprecated tool files is a separate pass
  after M0-M1 prove the replacements work

## Notes / Discussion

- `[Owner] 2026-04-07T20:00:00Z` Directed replacement of WP-046 with WP-047 after reviewing the doc-51 correction and the grounded runtime/MCP audits. The new packet focuses on product packaging, not internal engineering topology.
- `[Claude Code] 2026-04-07T20:00:00Z` Drafted WP-047 based on research/51 findings. The core shift: the product is a configured agent instance with the right system prompt, connected substrate, and trust boundaries — not a pile of custom tools. Six of eleven Shopify plugin tool files are deprecated by this direction.
- `[Owner] 2026-04-07T22:30:00Z` Reshaped WP-047 around the merchant-zero flow (D032). Milestones reordered: merchant experience first, then system prompt, then audit, then pack interface, then trust boundaries. Revenue gating moved out of scope per D032. Telegram Mini App is a first-class deliverable (D031).
- `[Codex] 2026-04-07T23:10:00Z` Fixed two coordination-layer issues found in review: removed a duplicated D030 block from DECISIONS.md and strengthened research/52 with an explicit official-doc register plus per-platform verification notes so the channel audit is closer to the repo's live-catalog standard.
- `[Codex] 2026-04-07T23:40:00Z` Tightened research/53 and WP-047 after runtime-source review: A2UI rendering is browser-portable, but the existing OpenClaw path is a node-canvas transport, not a ready-made Telegram bridge. Packet wording now requires a Telegram-specific A2UI transport/callback adapter and treats prompt guidance as dependent on an explicit A2UI-capable tool path. 
