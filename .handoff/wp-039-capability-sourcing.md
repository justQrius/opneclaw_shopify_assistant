## WP-039 Capability Sourcing

Date: 2026-04-04
Packet: `WP-039`

## Purpose

This note completes `WP-039 M1`.

It verifies the current Hermes and OpenClaw stable versions from official
sources, then classifies which parts of the target merchant-operator surface are
already available as:

- runtime-native
- official ecosystem
- custom-only

The goal is to prevent us from custom-building capability layers that the
runtimes already provide well enough for this packet.

## Stable Versions Verified

### Hermes

- Verified latest stable release: `v2026.4.3`
- Official release date: `2026-04-03`
- Source: official GitHub releases for `NousResearch/hermes-agent`
- Prior packet assumption `v0.6.0 / v2026.3.30` is now stale

Reference:
- https://github.com/NousResearch/hermes-agent/releases/tag/v2026.4.3

### OpenClaw

- Verified latest stable release: `v2026.4.2`
- Official release date: `2026-04-02`
- Source: official GitHub release for `openclaw/openclaw`
- Consistent with:
  - OpenClaw FAQ guidance that `latest` is the stable npm dist-tag
  - `npm view openclaw version` returning `2026.4.2` on `2026-04-04`

References:
- https://github.com/openclaw/openclaw/releases/tag/v2026.4.2
- https://docs.openclaw.ai/help/faq

## Surface-Oriented Sourcing Matrix

| Surface Need | Hermes | OpenClaw | Classification | M1 Read |
|---|---|---|---|---|
| Broad natural prompt handling on chat surfaces | Native toolsets and platform presets, including `hermes-telegram`, built-in planning/clarify/delegation/memory/session-search toolsets | Native channels, standing orders, full tool/plugin surfaces, background work primitives | Runtime-native in both | This packet should improve surface feel mostly through runtime-native exposure and prompt/persona behavior, not new bespoke routers |
| Lightweight web research | Native `web` toolset | Native `web_search`, `x_search`, `web_fetch`, with multiple official providers | Runtime-native in both | We should stop treating shallow web lookup as a custom feature; both runtimes already provide it |
| Public browser investigation | Native `browser` toolset with multiple supported backends/integrations | Native browser plugin with managed `openclaw` profile, `user` attach profile, remote CDP support, SSRF policy | Runtime-native in both | Deeper page investigation should default to runtime-native browser before any custom wrapper |
| Scheduled briefs, reminders, recurring monitoring | Native `cronjob` + outbound delivery | Native cron, heartbeat, standing orders, hooks, task ledger | Runtime-native in both | Daily brief / weekly review / inbox check behavior should use runtime-native scheduling primitives first |
| Admin/productivity expansion | Native `skills` toolset plus official Skills Hub | Native ClawHub skills/plugins plus workspace install/update flows | Official ecosystem in both | Inbox, calendar, docs, spreadsheet, and meeting-prep expansion should come from official skill/plugin sourcing before custom integrations |
| External integrations without bespoke plugin code | Native MCP server support with per-server filtering and capability-aware resource/prompt wrappers | Native MCP CLI/docs plus plugin/skill install surface | Runtime-native + official ecosystem in both | MCP should be the default integration path before a new custom adapter |
| Durable multi-step background workflows | Cron/subagent/delegation exist, but not a first-class deterministic workflow shell of the same shape | Native Task Flow plus Lobster with deterministic pipelines and approval checkpoints | OpenClaw runtime-native, Hermes weaker here | This is not a `WP-039` blocker, but it matters for later action/routine packets and parity planning |
| Merchant-specific memory, preferences, recurring routines | Built-in memory/session-search are useful inputs | Standing orders, heartbeat, task/history primitives are useful inputs | Still custom at the product layer | Neither runtime gives us merchant-specific routine emergence out of the box; that remains `WP-040` territory |
| Shopify-specific store/operator intelligence | Existing repo-specific brokered Shopify surface | Existing OpenClaw plugin and repo-specific Shopify surface | Custom, already in repo | This remains product-specific and should stay custom |
| Authority-gated business actions | Some approval-related runtime features exist, but not our merchant-specific action policy | Stronger native substrate via Task Flow/Lobster/approvals, but still not our product policy | Still custom at the authority layer | Do not build this in `WP-039`; reserve for `WP-041` |

## What The Official Sources Change

### Hermes is already broader than our packet draft assumed

Official Hermes docs show that the runtime already exposes:

- native toolsets for `web`, `browser`, `skills`, `memory`, `session_search`,
  `cronjob`, `send_message`, `delegation`, and `clarify`
- platform presets such as `hermes-cli` and `hermes-telegram`
- MCP server registration with per-server include/exclude filtering and
  capability-aware resource/prompt wrappers
- a large official Skills Hub with built-in, optional, and community registries

That means `WP-039` should not invent a surface controller just to simulate
breadth. Hermes already has much of the breadth; we need to expose and use it
better on the owner surface.

References:
- https://hermes-agent.nousresearch.com/docs/user-guide/features/tools/
- https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp/
- https://hermes-agent.nousresearch.com/docs/skills/

### OpenClaw is stronger than our old “reference runtime” framing on workflow and admin primitives

Official OpenClaw docs show native support for:

- managed browser and attached user-browser profiles
- web search plus URL fetch with multiple official provider choices
- cron, heartbeat, hooks, standing orders, task ledger, and Task Flow
- Lobster as a deterministic workflow shell with approval checkpoints
- ClawHub as the native registry for skills and plugins

That means our later parity and action/routine packets should treat OpenClaw as
more than a rollback baseline. Its workflow substrate is especially relevant for
`WP-040` through `WP-042`.

References:
- https://docs.openclaw.ai/tools/browser
- https://docs.openclaw.ai/tools/web
- https://docs.openclaw.ai/automation
- https://docs.openclaw.ai/tools/lobster
- https://docs.openclaw.ai/tools/clawhub

## Recommendations For WP-039 M2

1. Hermes should stay the live proof surface for `WP-039`, but the upgrade
   should lean on native `web`, `browser`, `skills`, `memory`,
   `session_search`, `cronjob`, and MCP-enabled surfaces before adding new
   custom helpers.
2. Daily-admin prompts should be treated as first-class operator prompts where
   the runtime already has general capabilities, not as a separate product.
3. Integration expansion should default to:
   - runtime-native tool
   - official skill/plugin
   - MCP
   - custom only if the above do not satisfy the merchant/operator need
4. Custom work in this repo should stay concentrated on:
   - Shopify-specific merchant/operator semantics
   - merchant-specific memory and routine formation
   - authority-gated action policy
   - cross-runtime parity adapters where needed

## M1 Verdict

`WP-039` does not need another custom capability layer to feel broader.

The real opportunity is:

- better use of Hermes native breadth on the owner surface now
- better parity-aware planning around OpenClaw’s workflow/admin substrate next
- keeping custom code focused on product-specific semantics and authority

That supports the packet hypothesis:

the operator still feels too narrow mainly because of product-surface behavior
and capability exposure, not because the runtimes lack breadth.
