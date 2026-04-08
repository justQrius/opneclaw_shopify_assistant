# Current Work Packet

## Header

- Packet ID: `WP-047`
- Title: Operator Package Architecture: System Prompt, Pack Interface, and Custom Code Audit
- Status: draft
- Gate: Product packaging — define and prove the entrepreneur receives a working agentic operating system, not a pile of custom tools
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: custom-tool audit, system prompt proof, live substrate-catalog verification, runtime parity assessment
- Research support: `51`, `42`, `45`, `50`, `05`, `11`
- Decision support: `D029`, `D030`
- Created: `2026-04-07T20:00:00Z`
- Updated: `2026-04-07T20:00:00Z`

## Problem

WP-046 (dual-runtime parity) was the wrong next packet. The real binding
constraint is not whether OpenClaw and Hermes can run the same workflow — it
is that the repo has no product packaging. An entrepreneur cannot sign up and
receive a working agentic system.

Research doc 51 (grounded in fresh audits of both runtimes and the MCP
ecosystem) proves a deeper correction:

- the product is a configured agent instance, not a pile of custom tools
- the agent IS the synthesis layer — custom orchestration code for meeting
  prep, inbox triage, finance prep, review packets, follow-ups, and supplier
  coordination should not stay live by default going forward
- system prompt instructions + native skills + official/trusted MCP servers
  should replace most repo-owned operator tools once replacements are proven
- the Shopify Admin plugin is the one justified deep custom integration
  (no official MCP exists for merchant-side Shopify operations)
- official MCP servers now exist for: Google Workspace, Stripe, QuickBooks,
  Xero, HubSpot, Salesforce, Notion, Slack, Linear, Asana, Atlassian,
  Klaviyo, GitHub

Six of eleven tool files in the Shopify plugin are deprecated by this
correction. The next packet must turn this direction into concrete product
architecture.

## User / Job To Be Done

An entrepreneur should be able to sign up and receive a working agentic
operating system. The system should feel useful even before connecting any
external systems, and should become progressively more powerful as capability
packs are connected.

The repo needs:

- a concrete system prompt that makes the agent an entrepreneur operator
  with human-like language (not AI-assistant tone)
- a defined capability pack interface (MCP config + prompt fragment + trust rules)
- an audit of which custom tools should be removed vs kept
- a maintained live substrate catalog for official/vendor-maintained/trustworthy
  MCPs, native skills, CLIs, and other agent-usable tooling
- a merchant-zero end-to-end flow (signup → connect → deploy → first value)
- Telegram as the primary shipping channel with Mini Apps for rich interactions
- a merchant web app as the management plane (signup, config, billing, audit)
- a revenue gating specification grounded in intelligence depth, not
  integration count

See research/52 for the full product surface architecture, channel capability
audit, merchant-zero flow, and human-like operator experience doctrine.

## Vision Link

- `research/52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md`
- `research/51-operator-package-architecture-and-custom-code-correction.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `research/05-full-product-vision.md`
- `research/11-integration-strategy.md`

## Hypothesis

If we define the operator system prompt, the pack interface, and audit custom
tools against native capability, then we can replace most custom TypeScript
with configuration and move from "capability slices" to a packaged product an
entrepreneur can actually receive.

## User Outcome / UX Constraint

- The entrepreneur gets a useful agentic system on day one without connecting
  anything
- Connecting packs should be a configuration step, not a code change
- The system prompt should make the agent behave as an entrepreneur operator
  across all connected substrate
- The product should feel like a business partner, not a set of mini-apps

## Root Constraint / Invariant

- Do not build custom code where official or otherwise explicitly trusted
  MCP/native substrate exists
- The Shopify Admin plugin stays as the one deep custom integration
- System prompt engineering is product work, not an afterthought
- Trust boundaries must be defined per-pack and per-tool
- Deprecated live owner-surface layers should only be retired after configured
  replacements are proven on the target runtime
- Deprecated live owner-surface layers must not get standalone packet time or
  interfere with the move toward configured native/MCP substrate
- Non-blocking quality issues go in `.handoff/QUALITY.md`

## Assumptions To Test

1. The agent can do meeting prep and inbox triage with configured native Google
   Workspace tools plus system prompt instructions, without repo-owned
   owner-surface orchestration code staying live.
2. Official MCP servers cover enough of the entrepreneur stack to avoid most
   custom integration work.
3. The system prompt is the primary product differentiator, not the tool set.
4. A pack interface (MCP config + prompt fragment + trust rules) is
   sufficient for connecting new capabilities without code changes.
5. A live maintained substrate catalog can serve as a normal planning and
   implementation input rather than occasional research output.

## Smallest Learning Slice

Prove that the agent can perform one representative operator workflow
(meeting prep or inbox triage) using configured native/tools + system prompt
instructions + official/trusted substrate, so a deprecated repo-owned surface
can be retired safely.

## Thin-Slice Scope

### M0 — Custom Code Audit

Audit every tool in `extensions/shopify-assistant/src/` against what the
runtime and MCP ecosystem provide natively. Classify each as:

- **keep**: Shopify-specific, no native or MCP alternative exists
- **replace**: native skill or official MCP server covers this capability
- **simplify**: thin adapter on native, not a full custom implementation

Produce a concrete deprecation plan with target replacement for each
deprecated tool.

Refresh and verify the live substrate catalog at the same time so every
replacement recommendation cites current official/vendor-maintained/trustworthy
substrate rather than stale assumptions.

### M1 — System Prompt Architecture

- Design the core operator system prompt
- Design the pack-specific prompt fragment format
- Design how prompt fragments compose when multiple packs are connected
- Prove the agent can do "meeting prep" and "inbox triage" with just
  instructions + configured native Google Workspace tools (no live custom
  owner-surface orchestration layer)
- Document the system prompt as the primary product artifact

### M2 — Pack Interface Definition

- Define what a "capability pack" is: MCP server connection config + system
  prompt fragment + trust boundary rules
- Define the pack manifest format (schema)
- Prove it works with:
  - Shopify (existing plugin, custom integration)
  - Google Workspace (native `gog` skill or official `@googleworkspace/cli` MCP)
- Document the onboarding flow for pack connection

### M3 — Trust Boundary Configuration

- Define per-pack, per-tool read/write/approve policy
- Map to existing runtime tool allow/deny mechanisms
- Prove an entrepreneur can connect Stripe MCP as read-only and later
  upgrade to write-with-approval
- Document the trust model as part of the pack interface

### M4 — Revenue Gating Specification

- Define what is metered, gated, and unlimited per tier
- Gate on intelligence depth (memory depth, proactive behavior, action
  execution, routine automation), not integration count
- Define enforcement points in pack connection and tool-call flow
- This is spec only — no billing implementation yet

## Out Of Scope

- Building new custom integration code for any service that has an official
  MCP server
- Dual-runtime parity (deferred indefinitely)
- Billing implementation
- Multi-tenant provisioning implementation
- Agent-authored routine spec format (later packet)

## Affected Areas

- Files:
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
  - Agent system prompt (new artifact)
  - MCP server connections (new configuration)
  - Trust boundary policy (new configuration)
- Trust boundaries:
  - per-pack and per-tool read/write/approve policy must be defined before
    any pack with write capability is connected

## References

### Internal

- `research/51-operator-package-architecture-and-custom-code-correction.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `research/05-full-product-vision.md`
- `research/11-integration-strategy.md`

### External

- Official docs:
  - OpenClaw v2026.3.3 capabilities (audited in tmp/runtime-research/repos/runtimes/openclaw)
  - Hermes v0.6.0+ capabilities (audited in tmp/runtime-research/repos/runtimes/hermes-agent)
  - `@googleworkspace/cli` MCP server (official Google Workspace)
  - `mcp.stripe.com` (official Stripe remote MCP)
- Reference implementations / repos / examples:
  - Official MCP servers catalog (audited in tmp/runtime-research/repos/integrations/mcp-servers)

## Acceptance Criteria

- [ ] Every custom tool classified as keep, replace, or simplify with target replacement
- [ ] Live substrate catalog refreshed and cited for all replacement decisions
- [ ] Core operator system prompt drafted and tested
- [ ] Pack manifest format defined (schema)
- [ ] Agent proves meeting prep and inbox triage with configured native/trusted substrate so the deprecated live layer can be retired safely
- [ ] Shopify pack and Google Workspace pack prove the pack interface
- [ ] Per-pack trust boundary rules defined
- [ ] Revenue gating specification written
- [ ] Deprecated tools removed from index.ts registration or clearly marked
- [ ] WP-046 formally superseded

## Tests And Evals

- Tests to add or update:
  - only where pack interface changes plugin behavior
- Evals or scenarios to add or run:
  - system prompt behavior test: ask agent to prep for a meeting, verify it
    uses native Calendar + web search without custom tools
  - system prompt behavior test: ask agent to triage inbox, verify it uses
    native Gmail skill without custom tools
- Integration or boundary checks:
  - verify deprecated tools are no longer registered or are clearly marked
- Manual smoke checks:
  - dogfood the operator with system prompt only + native substrate

## Deployment Impact

- Runtime or infrastructure impact:
  - adding MCP server connections to tenant config
  - removing deprecated tool registrations from index.ts
- Config or secret impact:
  - may need MCP server credentials in tenant config
- Observability impact:
  - system prompt behavior should be observable through session transcripts

## Rollback Plan

- Revert index.ts tool registration changes if deprecated tool removal breaks
  existing operator workflows
- Keep deprecated tool files in source (marked DEPRECATED) until replacement
  is proven in production
- MCP server connections are additive config — remove config to disconnect

## Deferred Quality Follow-Ups

- Existing non-blocking runtime/product seams remain in `.handoff/QUALITY.md`
- Full deprecation and removal of deprecated tool files is a separate pass
  after M0-M2 prove the replacements work

## Notes / Discussion

- `[Owner] 2026-04-07T20:00:00Z` Directed replacement of WP-046 with WP-047 after reviewing the doc-51 correction and the grounded runtime/MCP audits. The new packet focuses on product packaging, not internal engineering topology.
- `[Claude Code] 2026-04-07T20:00:00Z` Drafted WP-047 based on research/51 findings. The core shift: the product is a configured agent instance with the right system prompt, connected substrate, and trust boundaries — not a pile of custom tools. Six of eleven Shopify plugin tool files are deprecated by this direction.
