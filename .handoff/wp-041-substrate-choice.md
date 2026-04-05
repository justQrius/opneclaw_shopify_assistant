# WP-041 Substrate Choice

Date: 2026-04-05
Packet: `WP-041`

## Decision

For `WP-041 M2`, the first implementation path is:

- **runtime focus:** OpenClaw first
- **admin substrate:** `googleworkspace/cli` (`gws`)
- **initial capability families:**
  - inbox / customer reply drafting
  - calendar / meeting prep

This choice follows owner direction after the `M1` audit and the combined
Codex + Claude research review.

## Why This Overrode The Earlier Hermes-First Bias

The earlier `M1` audit concluded that Hermes had the cleanest turnkey path
because it ships a bundled `google-workspace` skill.

That remains true.

But the owner explicitly directed the repo to:

- focus OpenClaw first
- use `googleworkspace/cli`

Given that direction, the right move is not to keep Hermes as the default just
because it is slightly easier. The correct move is to use the packet to prove
the OpenClaw-side business/admin slice with a substrate that can remain
portable and runtime-neutral.

`gws` is the best fit for that role.

## Combined Research Summary

### 1. Google Workspace is the right first business/admin domain

Why:

- it directly covers the current `WP-041` targets:
  - Gmail / customer reply drafting
  - Calendar / meeting prep
- it matches the merchant/admin burden documented in `research/46`
- it matches the ecosystem demand patterns documented in `research/47`

### 2. `gws` is strong, but not fully official

Verified from the upstream repo:

- `gws` is Google-authored under `googleworkspace/cli`
- it is **not an officially supported Google product**
- it is still pre-`v1.0`
- latest release at time of review: `v0.22.5` on March 31, 2026

Important implication:

- treat `gws` as a strong Google-authored substrate
- do **not** overclaim it as a stable first-party Google product

### 3. `gws` is still the best first substrate for this packet

Why:

- one CLI covers Gmail, Calendar, Drive, Docs, Sheets, Chat, Admin, and more
- structured JSON output is built in
- OAuth flows are already part of the tool
- the repo includes OpenClaw-oriented skill guidance directly in the upstream
  README:
  - copy or symlink `gws-*` skills into `~/.openclaw/skills`
  - `gws-shared` can auto-install the CLI if missing

That makes `gws` a better OpenClaw-first proving path than:

- custom direct API integration
- Pipedream / Composio immediately
- Microsoft 365 as the first domain

### 4. Hermes remains the strongest fallback / comparison path

Hermes still has:

- bundled `google-workspace` skill
- official Hermes documentation for that skill

So Hermes remains:

- the comparison runtime
- the fallback if the OpenClaw-first `gws` proof is blocked

But it is no longer the packet's leading live proof path.

### 5. Microsoft 365 stays in evaluation, not first implementation

Microsoft has official surfaces:

- Microsoft Graph mail/calendar APIs
- Office 365 Outlook connectors
- Microsoft 365 / Copilot extensibility paths

But for this packet:

- those paths are more custom-app / connector-centric
- they are not a cleaner first proof than Google Workspace + `gws`

So Microsoft 365 remains:

- strategically relevant
- not the first implementation lane for `WP-041`

### 6. Pipedream and Composio are bridge-stage accelerators, not first choice

Both are credible:

- Pipedream:
  - large integration breadth
  - mature compliance posture
  - managed auth
  - cloud-first dependency
- Composio:
  - AI-native tooling shape
  - managed auth / toolkit routing
  - on-prem / self-hosted options
  - external platform dependency

They are useful when:

- we want breadth quickly
- official/runtime-native paths are fragmented

They are not the right first choice for this packet because:

- they add external dependency and trust-surface complexity
- the packet can be proven with a thinner runtime-local substrate first

## Preferred Integration Ladder For This Repo

For this phase:

1. runtime-local / runtime-shaped Google Workspace substrate (`gws` on OpenClaw)
2. runtime-vendor skill path (Hermes bundled `google-workspace`) as fallback/comparison
3. MCP server / gateway path where runtime-local substrate is weak or unavailable
4. third-party gateway (Pipedream / Composio) for later breadth
5. direct API / custom integration last

## Practical M2 Direction

The next implementation should aim for:

1. install `gws` on the OpenClaw tenant image
2. expose it through a narrow repo-owned read/prepare wrapper lane rather than
   raw broad `gws` authority
   - inbox triage
   - specific message read
   - calendar agenda
   - meeting prep
2. complete Google OAuth setup for the owner account
3. prove the three packet prompts on OpenClaw:
   - `Draft the customer replies I should send this morning.`
   - `Prepare my supplier call for today.`
   - `Help me get ready for my bookkeeping and payout review.`
4. keep Hermes as comparison/fallback, not the first live path

## Caveats

- `gws` is not an officially supported Google product
- it is under active development and may break before `v1.0`
- OpenClaw ClawHub skills and third-party skills should still be treated as
  untrusted code and reviewed before enabling
- bookkeeping/payout prep is still a pressure-test prompt, not necessarily a
  first-class supported integration path in this slice

## Sources

- `WP-041` packet and sourcing note
- Claude review/research summary provided on 2026-04-05
- `googleworkspace/cli`:
  - https://github.com/googleworkspace/cli
- Hermes bundled skills catalog:
  - https://hermes-agent.nousresearch.com/docs/reference/skills-catalog/
- OpenClaw skills / ClawHub docs:
  - https://docs.openclaw.ai/tools/skills
  - https://docs.openclaw.ai/tools/clawhub
- Workspace MCP:
  - https://workspacemcp.com/
- Microsoft Graph / Outlook / connectors:
  - https://learn.microsoft.com/en-us/graph/outlook-mail-concept-overview
  - https://learn.microsoft.com/en-us/graph/outlook-calendar-concept-overview
  - https://learn.microsoft.com/en-us/connectors/office365/
- Pipedream MCP / security:
  - https://pipedream.com/docs/connect/mcp/developers
  - https://pipedream.com/docs/privacy-and-security/
- Composio MCP:
  - https://docs.composio.dev/mcp/introduction
