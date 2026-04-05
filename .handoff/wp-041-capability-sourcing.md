# WP-041 Capability Sourcing

Date: 2026-04-05
Packet: `WP-041`

## Purpose

Audit Hermes and OpenClaw against the first `WP-041` business/admin proving
targets:

- inbox / customer reply drafting
- calendar / meeting prep
- bookkeeping / payout-review prep as a pressure-test prompt

The goal is to identify what is already available through runtime-native and
official ecosystem lanes before inventing new custom infrastructure.

## Verified Runtime Baselines

- Hermes latest stable: `v0.7.0 / v2026.4.3`, released April 3, 2026
- OpenClaw latest stable: `v2026.4.2`, released April 2, 2026

## Evaluation Frame

This audit distinguishes four things:

1. what the runtime can do natively
2. what the runtime's official ecosystem can add without a custom repo-owned integration
3. what the repo currently exposes on the live owner surface
4. what still remains custom-only for the product

That distinction matters because `WP-041` is about broader product capability,
not confusing "supported by the runtime" with "already exposed in this repo's
current tenant config."

## Current Repo Baseline

### Hermes owner surface today

Current Telegram toolset in `runtime/hermes/config.owner-template.yaml`:

- `clarify`
- `memory`
- `research`
- `session_search`
- `shopify`
- `tts`
- `web`

Interpretation:

- Hermes already exposes strong public-web, memory, and brokered Shopify lanes
- the repo does **not** yet expose Google Workspace or inbox-specific skills on
  the live owner surface

### OpenClaw owner surface today

Current generated tenant baseline in `ops/render-tenant-config.py`:

- `group:plugins`
- `web_search`
- `web_fetch`
- `browser`

Interpretation:

- OpenClaw already exposes the browser/web substrate and the Shopify plugin
- the repo does **not** yet expose an inbox/calendar-specific skill or plugin
  lane on the live owner surface

## Sourcing Matrix

### 1. Inbox / Customer Reply Drafting

#### Hermes

- Runtime-native support:
  - persistent memory / session context
  - web search and browser automation
  - cron for recurring inbox checks
  - MCP support for external tool ecosystems
- Official ecosystem support:
  - built-in `google-workspace` skill for Gmail, Calendar, Drive, Contacts,
    Sheets, and Docs
  - official optional `agentmail` skill for an agent-owned email inbox
- Repo-current exposure:
  - not yet exposed on the owner surface
- Custom-only remainder:
  - merchant-specific reply style and approval semantics
  - mapping inbox work into the merchant/operator product language

Verdict:

- Hermes has the strongest first-proof path for inbox drafting
- the first slice can likely stay mostly skill/config-driven rather than
  custom-integration-driven

#### OpenClaw

- Runtime-native support:
  - browser for authenticated inbox/web flows
  - `web_search` / `web_fetch` for lightweight research and prep
  - heartbeat for periodic inbox/calendar/notification checks
  - cron / hooks / Task Flow / Lobster for durable follow-up and preparation
- Official ecosystem support:
  - skills discovery and install through ClawHub / `openclaw skills`
  - official docs explicitly position ClawHub as the capability-discovery path,
    including plain-language skill search
- Repo-current exposure:
  - not yet exposed on the owner surface
- Custom-only remainder:
  - choosing and validating a concrete inbox skill/plugin for the hosted owner surface
  - merchant-specific reply shaping and approval semantics

Verdict:

- OpenClaw is portable enough for this family, but the concrete first proof is
  less turnkey than Hermes from the official docs alone
- the product shape can stay portable if the slice is framed around
  "draft replies from grounded inbox/admin context" rather than a Hermes-only
  integration seam

### 2. Calendar / Meeting Prep

#### Hermes

- Runtime-native support:
  - memory / session context
  - browser automation
  - cron
  - MCP support
- Official ecosystem support:
  - built-in `google-workspace` skill includes Calendar, Docs, Drive, Sheets,
    and Contacts
- Repo-current exposure:
  - not yet exposed on the owner surface
- Custom-only remainder:
  - merchant-specific meeting-prep patterns
  - operator-style agenda / briefing output

Verdict:

- Hermes can support meeting prep with very little new infrastructure
- this is a strong first-slice candidate alongside inbox drafting

#### OpenClaw

- Runtime-native support:
  - heartbeat explicitly supports batched inbox/calendar/notification checks
  - browser for supplier portals, calendars, and meeting docs
  - web_search / web_fetch for briefing and research
  - Task Flow / Lobster for repeatable prep workflows later
- Official ecosystem support:
  - ClawHub / skills search explicitly supports plain-language skill discovery
    (for example, `openclaw skills search "calendar"`)
- Repo-current exposure:
  - not yet exposed on the owner surface
- Custom-only remainder:
  - selecting the concrete calendar/workspace skill path for the hosted owner surface
  - merchant-specific meeting-prep formatting and context policy

Verdict:

- OpenClaw is also credible for meeting prep
- this family looks portable across both runtimes even if Hermes leads the first
  live proof

### 3. Bookkeeping / Payout-Review Prep

#### Hermes

- Runtime-native support:
  - web
  - browser
  - memory
  - MCP
- Official ecosystem support:
  - built-in `google-workspace` skill covers Sheets and Docs
- Repo-current exposure:
  - not exposed on the owner surface
- Custom-only remainder:
  - accounting-system-specific integrations
  - merchant-specific finance workflow logic

Verdict:

- Hermes can support prep work if the source material is already in Shopify,
  docs, sheets, or the web
- a deeper accounting integration is not proven from official Hermes docs alone

#### OpenClaw

- Runtime-native support:
  - web_search / web_fetch
  - browser
  - heartbeat / cron for reminders and periodic prep
  - Task Flow / Lobster for later durable prep workflows
- Official ecosystem support:
  - ClawHub skills discovery path exists, but no specific official accounting
    integration is established from the current official docs reviewed here
- Repo-current exposure:
  - not exposed on the owner surface
- Custom-only remainder:
  - accounting-system-specific integrations
  - merchant-specific finance workflow logic

Verdict:

- bookkeeping/payout prep is useful as an eval pressure test
- it is weaker as the first implementation lane because the official/runtime
  path is less direct than inbox drafting or meeting prep

## Recommended M2 Slice

Recommended first implementation focus:

1. inbox / customer reply drafting
2. calendar / meeting prep

Keep as eval pressure-test prompt, not first implementation target:

3. bookkeeping / payout-review prep

Why:

- both top families map directly to `research/46`
- both have strong runtime-native and official-ecosystem support
- both improve the operator's day-to-day usefulness without expanding broad
  unsafe authority
- both are easier to keep portable to OpenClaw than a finance-specific slice

## Runtime Posture Recommendation

Primary live proof:

- Hermes should lead `M2` unless a concrete OpenClaw ecosystem option proves
  materially better during implementation selection

OpenClaw posture:

- keep the capability choice portable
- spot-check the chosen slice against OpenClaw's browser/web/skills/automation
  substrate
- avoid a Hermes-only product shape that would require a second design pass
  later

## What Is Still Custom-Only

Even with strong runtime/ecosystem support, these remain product work for the
repo:

- merchant/operator reply tone and preparation format
- how inbox/admin context blends with store context
- what gets drafted automatically versus prepared for approval
- merchant-specific memory and routines
- later authority-gated execution

## Main Conclusion

`WP-041` does **not** need a new architecture layer to start proving broader
business/admin capability.

The clean first move is:

- Hermes-first proof on inbox drafting and meeting prep
- keep bookkeeping-prep as a pressure test
- preserve OpenClaw portability by using broad runtime-native and official
  ecosystem seams rather than a Hermes-only custom workflow

## Sources

- Hermes release `v2026.4.3`:
  - https://github.com/NousResearch/hermes-agent/releases/tag/v2026.4.3
- Hermes features overview:
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/overview/
- Hermes cron:
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/cron/
- Hermes MCP:
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp/
- Hermes browser:
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/browser/
- Hermes memory:
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/memory/
- Hermes skills hub:
  - https://hermes-agent.nousresearch.com/docs/skills/
- Hermes official optional skills catalog:
  - https://hermes-agent.nousresearch.com/docs/reference/optional-skills-catalog/
- OpenClaw release `v2026.4.2`:
  - https://github.com/openclaw/openclaw/releases/tag/v2026.4.2
- OpenClaw automation:
  - https://docs.openclaw.ai/automation
- OpenClaw Task Flow:
  - https://docs.openclaw.ai/automation/taskflow
- OpenClaw Lobster:
  - https://docs.openclaw.ai/tools/lobster
- OpenClaw browser:
  - https://docs.openclaw.ai/tools/browser
- OpenClaw web tools:
  - https://docs.openclaw.ai/tools/web
- OpenClaw ClawHub:
  - https://docs.openclaw.ai/tools/clawhub
- OpenClaw FAQ:
  - https://docs.openclaw.ai/help/faq
- OpenClaw skills:
  - https://docs.openclaw.ai/tools/skills
