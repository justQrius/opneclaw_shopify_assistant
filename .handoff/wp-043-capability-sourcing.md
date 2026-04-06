# WP-043 Capability Sourcing

Updated: `2026-04-06T03:33:34Z`

## Decision

`WP-043` should stay **OpenClaw-first** and extend the existing repo-owned
Google Workspace CLI (`gws`) pattern rather than jumping to a new MCP server,
gateway, or broad custom integration.

The best first slice is:

- thin OpenClaw-side wrappers for review-packet context
- first-class plugin tools for review preparation
- read-only access to the minimum Drive / Docs / Sheets context needed for:
  - bookkeeper-review packet prep
  - payout / bookkeeping review prep
  - supplier-review packet prep

Hermes stays in view as the comparison/fallback runtime because its bundled
Google Workspace skill already covers Drive, Docs, and Sheets. But the leading
live proof path for this packet should remain OpenClaw.

## Why This Packet Exists

`WP-041` proved inbox and calendar.

`WP-042` proved finance-prep and finance follow-ups.

The remaining live gap is not another Gmail / Calendar improvement. It is
review-packet context:

- which spreadsheet or payout artifact matters
- which shared doc or notes file should be in front of the owner
- which supplier or bookkeeper review materials should be assembled before the
  conversation

So this packet needs document and spreadsheet context, not a full workspace UI
and not broad file mutation authority.

## Current Repo Baseline

### OpenClaw

The repo already has a working OpenClaw-side `gws` substrate:

- tenant image installs `@googleworkspace/cli`
- owner Google auth is already proven
- repo-managed wrappers exist for:
  - inbox triage
  - specific email read
  - calendar agenda
  - meeting prep
- those wrappers are already surfaced as first-class plugin tools, which fixed
  the earlier discoverability problem

What is missing:

- Drive / Docs / Sheets review-packet context
- plugin tools that let broad owner prompts naturally reach that workspace lane

### Hermes

Hermes remains the clean fallback/comparison substrate because its bundled
Google Workspace skill already covers:

- Gmail
- Calendar
- Drive
- Docs
- Sheets

That means this packet does not need a new product rethink if OpenClaw later
needs a Hermes comparison pass.

## Option Classes

### 1. OpenClaw Repo-Owned `gws` Extension

Shape:

- extend the current wrapper pattern with narrow read-only document /
  spreadsheet helpers
- expose those through first-class plugin tools on the active owner surface

Why it fits:

- continues the already proven OpenClaw auth and install path
- stays inside the current trust boundary
- avoids another hidden-skill discoverability problem
- does not require a new external platform

Recommendation:

- **best first path**

### 2. Hermes Bundled Google Workspace Skill

Shape:

- use Hermes as comparison/fallback substrate if OpenClaw proof becomes blocked

Why it fits:

- bundled and already broad
- useful portability guard

Why it is not first:

- owner direction for this phase is OpenClaw first
- this packet is about broadening the live OpenClaw owner surface, not proving
  the same lane again on Hermes first

Recommendation:

- **keep in view, not the primary `M2` runtime**

### 3. OpenClaw Skills / ClawHub / Third-Party Skill Install

Shape:

- install a third-party Drive / Docs / Sheets skill through OpenClaw's skill
  system or ClawHub

Why it is credible:

- OpenClaw officially supports skills and ClawHub install/update flows
- skills can be installed directly into the workspace

Why it is not first:

- OpenClaw's own docs say third-party skills should be treated as untrusted code
- current repo already owns a narrower and more trustworthy `gws` path
- this packet needs product shaping more than marketplace breadth

Recommendation:

- **fallback only**

### 4. MCP Server Path

Shape:

- adopt a Google Workspace MCP server or similar document/spreadsheet bridge

Why it is credible:

- cross-runtime reuse
- standardized tool protocol

Why it is not first:

- usually third-party
- adds another substrate while the current runtime-local path is already proven
- `WP-043` only needs a narrow slice, not a generalized workspace platform

Recommendation:

- **later widening option, not `M2`**

### 5. Gateway Platforms Like Pipedream / Composio

Shape:

- use a hosted integration gateway for docs, spreadsheets, and other business
  systems

Why it is credible:

- broad app coverage
- managed auth
- useful later for multi-system expansion

Why it is not first:

- bigger trust and dependency surface
- too much substrate for the next learning slice

Recommendation:

- **defer**

### 6. Direct API / Broad Custom Integration

Shape:

- build direct Google Drive / Docs / Sheets integration logic inside the repo

Why it is not first:

- more OAuth and API shaping than the packet needs
- repeats work that `gws` already absorbs

Recommendation:

- **last resort**

## Classification For WP-043

### Runtime-Native / Already Proven Enough To Extend

- OpenClaw plugin surface
- repo-managed `gws` install/auth path
- current OpenClaw wrapper-based Google Workspace lane
- browser / web / fetch if needed for fallback investigation

### Official Ecosystem / Supported Comparison Surface

- OpenClaw skills and ClawHub install model
- Hermes bundled Google Workspace skill

### Thin Custom-Only

- the actual review-packet assembly logic
- plugin tool shaping for broad owner prompts
- any repo-owned wrapper narrowing for Drive / Docs / Sheets

This is the right place for custom work. The repo should not custom-build the
whole integration substrate. It should custom-build the narrow owner-facing
review-prep logic on top of the existing substrate.

## Recommended `M2` Shape

Build the narrowest review-packet context lane that can improve the three
proving prompts.

That likely means:

1. extend the OpenClaw `gws` wrapper set with read-only helpers for:
   - Drive file search / listing
   - Docs read / export to text
   - Sheets read / summary
2. expose first-class plugin tools rather than hidden skills or raw exec
3. use those tools to prepare:
   - bookkeeper review packet context
   - payout / bookkeeping review packet context
   - supplier-review packet context
4. keep broad file mutation out of scope

## Product Implication

This packet should not turn into:

- a file browser
- a spreadsheet UI
- a generalized Google Workspace admin platform

It should become:

- a better owner operator for review preparation

That means the implementation target is a **review-packet lane**, not generic
workspace breadth for its own sake.

## Sources

### Local

- `.handoff/CURRENT.md`
- `.handoff/wp-042-gap-map.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `extensions/shopify-assistant/src/admin-tools.ts`
- `runtime/openclaw/README.md`
- `runtime/openclaw/bin/`
- `runtime/openclaw/skills/`

### Primary Sources

- OpenClaw skills docs:
  - https://docs.openclaw.ai/tools/skills
- Hermes skills catalog:
  - https://hermes-agent.nousresearch.com/docs/reference/skills-catalog/
- Google Workspace CLI:
  - https://github.com/googleworkspace/cli

## Closing

The right `WP-043` move is not another integration platform choice.

It is:

- extend the existing OpenClaw `gws` lane
- surface it as first-class review-prep tools
- prove better owner review-packet prep on the live surface
