# Admin Integration Substrate Strategy For WP-041

Date: 2026-04-05

## Purpose

This note consolidates the `WP-041` admin/business integration research from:

- repo-grounded Codex research
- Claude's follow-up review and substrate analysis
- official runtime and vendor documentation

It exists to answer one concrete question:

> what is the best substrate for the first business/admin capability slice?

The answer needs to respect the current doctrine:

- broad product capability first
- runtime-native and official ecosystem first
- avoid premature custom integration work
- keep both runtimes in view
- do not let later quality or integration sprawl hijack the active packet

## The Product Question

`WP-041` is not asking:

- "which integration stack is most enterprise-complete?"

It is asking:

- "what is the best first substrate for proving inbox drafting and meeting prep
  on a merchant operator surface?"

That difference matters.

The first substrate should be:

- fast to prove
- product-relevant
- portable enough not to lock the product into one runtime
- thin enough that we do not build an integration platform before the product
  is broad enough to deserve one

## Capability Families Under Consideration

The first `WP-041` proving targets remain:

1. inbox / customer reply drafting
2. calendar / meeting prep

And the pressure-test prompt remains:

3. bookkeeping / payout-review prep

## Option Classes

### 1. Runtime-Vendor Skill / Plugin Path

Examples:

- Hermes bundled `google-workspace` skill
- OpenClaw skills via ClawHub / workspace install

Strengths:

- closest to the runtime surface
- lower glue-code burden
- preserves agent/product shape

Weaknesses:

- not always symmetrical across runtimes
- quality varies when the path is community-maintained

### 2. Google Workspace CLI Path

Primary candidate:

- `googleworkspace/cli` (`gws`)

Strengths:

- one Google Workspace CLI covering Gmail, Calendar, Drive, Docs, Sheets, Chat,
  Admin, and more
- structured JSON output
- Google-authored
- upstream includes AI-agent skills and explicit OpenClaw setup guidance

Weaknesses:

- explicitly **not an officially supported Google product**
- still pre-`v1.0`
- requires OAuth setup discipline

Interpretation:

- strong first proving substrate
- should not be overclaimed as stable first-party vendor infrastructure

### 3. MCP Server Path

Examples:

- Workspace MCP
- other Google Workspace MCP servers

Strengths:

- standardized protocol
- good fit for multi-runtime reuse
- can become the broad substrate later

Weaknesses:

- often third-party
- not always the thinnest path for first proof

Interpretation:

- credible fallback / later broadening layer
- not necessarily the best first proving move when `gws` already maps directly
  to the target jobs

### 4. Integration Gateway Path

Examples:

- Pipedream MCP
- Composio MCP / tool routing

Strengths:

- huge breadth quickly
- managed auth
- faster multi-system expansion later

Weaknesses:

- external data plane / dependency
- broader trust/privacy tradeoffs
- easy to over-adopt before the product actually needs that breadth

Interpretation:

- excellent later accelerators
- not the best first proving substrate for `WP-041`

### 5. Direct API / Custom Integration Path

Examples:

- direct Microsoft Graph integration
- direct Gmail / Calendar API integration
- repo-owned OAuth and token refresh handling

Strengths:

- maximum control
- strongest product-specific shaping

Weaknesses:

- highest build/maintenance cost
- premature for the current packet

Interpretation:

- last resort for this phase

## Google Workspace Assessment

### Hermes

Hermes already ships a bundled `google-workspace` skill documented as:

- Gmail
- Calendar
- Drive
- Contacts
- Sheets
- Docs

It uses OAuth2 with automatic token refresh and requires no external binaries.

This makes Hermes the cleanest turnkey path.

### OpenClaw

OpenClaw does not show an equivalent bundled Google Workspace integration in the
official docs reviewed here.

But the `gws` upstream README explicitly includes OpenClaw setup guidance:

- symlink or copy `gws-*` skills into `~/.openclaw/skills`
- use `gws-shared` for CLI bootstrap/install behavior

That makes `gws` the strongest OpenClaw-first substrate for this packet.

### Final Google Workspace View

For this packet, Google Workspace is the right first domain because:

- it directly covers inbox drafting and meeting prep
- it maps cleanly to merchant daily admin burden
- it has the thinnest practical substrate path

## Microsoft 365 Assessment

Microsoft 365 has strong official surfaces:

- Microsoft Graph mail
- Microsoft Graph calendar
- Office 365 Outlook connectors
- broader Microsoft 365 / Copilot extensibility

But those paths are currently:

- more API / connector oriented
- more custom-app shaped
- less obviously thin for this packet than Google Workspace + `gws`

So Microsoft 365 should remain:

- in evaluation
- not the first implementation lane for `WP-041`

## Pipedream And Composio Assessment

### Pipedream

Strengths:

- large API breadth
- managed MCP
- mature security/compliance posture

Tradeoffs:

- cloud-first external dependency
- larger trust/data plane than a runtime-local substrate

### Composio

Strengths:

- AI-native toolkit / MCP posture
- managed auth
- self-host / on-prem options

Tradeoffs:

- still an external integration platform
- broader dependency surface than needed for the first proving slice

### Final Gateway View

Both are strong later tools for breadth acceleration.

Neither should be the first proving substrate while the packet can still be
proven with a thinner runtime-local Google Workspace path.

## Recommended Integration Ladder

For `WP-041` specifically:

1. `gws` on OpenClaw
2. Hermes bundled `google-workspace` skill as comparison/fallback
3. MCP server path when runtime-local substrate becomes limiting
4. Pipedream / Composio for later multi-system breadth
5. direct API / custom integration last

## Recommended Runtime Posture

The earlier `M1` conclusion favored Hermes first because it was easier.

After owner direction and combined research, the better packet move is:

- **OpenClaw first**
- **`gws` as the first substrate**
- Hermes retained as:
  - fallback
  - comparison runtime
  - portability guard

This is a good trade because:

- it advances the OpenClaw surface directly
- it keeps the product shape portable
- it avoids building a Hermes-only admin surface first and porting it later

## Practical Packet Implication

`WP-041 M2` should now be interpreted as:

1. install and wire the minimum OpenClaw-side `gws` skills
2. complete owner Google auth setup
3. prove:
   - inbox / customer reply drafting
   - calendar / meeting prep
4. keep bookkeeping/payout-review prep as a pressure test
5. spot-check parity / fallback behavior on Hermes if needed

## Caveats

- `gws` is not an officially supported Google product
- it is still under active development
- OpenClaw third-party skills remain untrusted until reviewed
- merchant communication and finance prep still require careful product shaping
  even if the raw integration works

## Closing

The best first move is not the biggest integration platform.

It is:

- a thin, high-value substrate
- on the runtime we now want to advance first
- in the domain that most directly unlocks the operator's daily admin value

That means:

- **OpenClaw first**
- **Google Workspace first**
- **`gws` first**

## Sources

- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/47-runtime-native-admin-and-operator-use-cases-from-the-openclaw-ecosystem.md`
- `.handoff/wp-041-capability-sourcing.md`
- `.handoff/wp-041-substrate-choice.md`
- Hermes bundled skills catalog:
  - https://hermes-agent.nousresearch.com/docs/reference/skills-catalog/
- OpenClaw skills / ClawHub:
  - https://docs.openclaw.ai/tools/skills
  - https://docs.openclaw.ai/tools/clawhub
  - https://docs.openclaw.ai/reference/AGENTS.default
- Google Workspace CLI:
  - https://github.com/googleworkspace/cli
- Workspace MCP:
  - https://workspacemcp.com/
- Microsoft Graph / connectors:
  - https://learn.microsoft.com/en-us/graph/outlook-mail-concept-overview
  - https://learn.microsoft.com/en-us/graph/outlook-calendar-concept-overview
  - https://learn.microsoft.com/en-us/connectors/office365/
- Pipedream MCP / security:
  - https://pipedream.com/docs/connect/mcp/developers
  - https://pipedream.com/docs/privacy-and-security/
- Composio MCP:
  - https://docs.composio.dev/mcp/introduction
