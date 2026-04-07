# WP-044 Memory And Routine Capability Sourcing

Updated: `2026-04-06T08:35:00Z`

## Purpose

This note records the concrete memory/session substrates available for the
first `WP-044` slice:

- primary proving target: bookkeeping review prep preferences
- secondary target: recurring follow-up / `what am I forgetting` patterns

The goal is to classify what each runtime already gives us before adding any
repo-owned memory or routine layer.

## Working Decision

`WP-044` should stay **OpenClaw-first** for the live proof.

Why:

- the active owner surface is now strongest on OpenClaw after `WP-040` through
  `WP-043`
- OpenClaw already has a natural workspace-memory model that fits
  observation/suggestion/confirmation well
- the first slice does not need autonomous execution yet, so standing orders
  and heartbeat are useful context but not the primary proving mechanism

Hermes stays in view as the comparison/fallback runtime because it already has:

- bounded built-in persistent memory
- session search across history
- agent-managed procedural memory via skills
- optional deeper user modeling through Honcho

## OpenClaw Audit

### Runtime-native

1. Workspace bootstrap files

- Official OpenClaw docs say the workspace bootstrap injects:
  - `AGENTS.md`
  - `SOUL.md`
  - `TOOLS.md`
  - `IDENTITY.md`
  - `USER.md`
  - `HEARTBEAT.md`
  - `BOOTSTRAP.md`
  - `MEMORY.md`
- This is important for the first slice because:
  - `MEMORY.md` and `USER.md` can hold stable owner-specific facts/preferences
  - `AGENTS.md` / `TOOLS.md` / `HEARTBEAT.md` can shape recurring prep behavior

2. Workspace memory model

- Official OpenClaw memory docs describe canonical human-readable workspace
  memory and automatic memory flush before compaction.
- The workspace model is a good fit for:
  - observed merchant preferences
  - confirmed prep conventions
  - open loops and repeated follow-up patterns

3. Internal hooks

- Official OpenClaw hooks docs show bundled `session-memory`.
- `session-memory` saves recent session context into `<workspace>/memory/`.
- This is strong substrate for:
  - capturing recurring preparation patterns
  - preserving cross-session signals without a separate memory service

4. Heartbeat

- `HEARTBEAT.md` is runtime-native and can encode small stable recurring checks.
- Useful later for routine execution shape, but not required for the first
  `WP-044` slice because `M2` stops at observation/suggestion/confirmation.

5. Standing orders

- OpenClaw standing orders are runtime-native and loaded through workspace
  bootstrap files.
- They are relevant to the long-term routine lifecycle, but they are **not**
  the first proving substrate here because they imply a more durable authority
  model than `WP-044` currently needs.

### Official ecosystem

- OpenClaw docs provide native hooks, heartbeat, cron, and standing orders as
  the official substrate.
- For this packet, no extra ClawHub or gateway integration is required to prove
  the first memory/routine slice.

### Thin custom-only

- A repo-owned layer is still needed for:
  - extracting repeated bookkeeping-prep preferences from the active owner
    workflows
  - deciding what belongs in merchant facts/preferences vs repeated interaction
    patterns
  - surfacing conversational routine suggestions and recording merchant
    confirmation/rejection cleanly
- This should remain thin and built on top of workspace-native files/hooks,
  not a separate memory platform.

## Hermes Audit

### Runtime-native

1. Built-in persistent memory

- Official Hermes memory docs describe bounded persistent memory via:
  - `MEMORY.md`
  - `USER.md`
- These are stored in `~/.hermes/memories/` and injected into the system prompt
  at session start.
- Good fit for:
  - stable owner preferences
  - environment conventions
  - durable user-profile facts

2. Session storage and search

- Official Hermes session docs describe:
  - SQLite session history in `~/.hermes/state.db`
  - JSONL transcripts in `~/.hermes/sessions/`
  - built-in `session_search`
- Strong fit for:
  - repeated interaction-pattern recall
  - cross-session comparison prompts like:
    - `What changed from the way you prepared this for me last time?`

3. Skills as procedural memory

- Official Hermes skills docs describe agent-managed skills as procedural
  memory.
- This is a meaningful contrast with OpenClaw: Hermes has a more explicit
  runtime-native place for reusable workflow knowledge once a routine shape is
  proven.

### Official ecosystem

1. External memory providers

- Official Hermes docs include memory providers, including Honcho.
- Honcho adds deeper cross-session user modeling and derived conclusions about
  patterns/preferences.
- This is powerful, but it is more than the first `WP-044` slice requires.

### Thin custom-only

- If OpenClaw remains the primary live proof runtime, Hermes does not need a
  separate custom routine layer first.
- Hermes mainly serves as:
  - a comparison runtime
  - a fallback route if OpenClaw workspace-native persistence proves too thin

## Classification Summary

### Runtime-native

- OpenClaw:
  - workspace bootstrap files (`MEMORY.md`, `USER.md`, `AGENTS.md`,
    `HEARTBEAT.md`)
  - automatic memory flush
  - `session-memory` hook
  - standing orders
  - heartbeat
- Hermes:
  - built-in persistent memory (`MEMORY.md`, `USER.md`)
  - full session persistence
  - `session_search`
  - procedural memory through skills

### Official ecosystem

- OpenClaw:
  - official hooks/heartbeat/standing-orders model, but no extra ecosystem
    dependency is needed for the first slice
- Hermes:
  - official memory providers, especially Honcho, as a deeper future option

### Thin custom-only

- repo-owned extraction of repeated merchant prep preferences and interaction
  patterns
- conversational suggestion/confirmation handling
- thin persistence rules that separate:
  - explicit facts/preferences
  - inferred patterns pending confirmation

## M1 Decision

The first `WP-044` implementation should be:

- **OpenClaw-first**
- built on **workspace-native memory surfaces**
- using a **thin repo-owned layer** for:
  - observed bookkeeping prep preferences
  - recurring follow-up patterns
  - conversational confirmation/rejection

It should **not** start with:

- standing-order automation
- autonomous execution
- Honcho
- a new external memory platform
- a workflow/routine editor

## What M2 Should Build On

The first slice should distinguish:

1. Explicit facts/preferences

- examples:
  - what the owner wants in the bookkeeping review packet
  - what to surface first
  - stable review-prep conventions

These can be saved after explicit owner input or explicit owner confirmation.

2. Inferred patterns

- examples:
  - repeated follow-up asks
  - repeated ordering of concerns
  - repeated prep structure

These should be surfaced as a conversational suggestion first and only become
durable after owner confirmation.

## Sources

### Official OpenClaw docs

- Memory Overview: https://docs.openclaw.ai/concepts/memory
- Agent Workspace: https://docs.openclaw.ai/concepts/agent-workspace
- Hooks: https://docs.openclaw.ai/automation/hooks
- Standing Orders: https://docs.openclaw.ai/automation/standing-orders
- Heartbeat: https://docs.openclaw.ai/heartbeat

### Official Hermes docs

- Persistent Memory: https://hermes-agent.nousresearch.com/docs/user-guide/features/memory/
- Sessions: https://hermes-agent.nousresearch.com/docs/user-guide/sessions/
- Skills System: https://hermes-agent.nousresearch.com/docs/user-guide/features/skills/
- Honcho Memory: https://hermes-agent.nousresearch.com/docs/user-guide/features/honcho/
