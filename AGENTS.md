# AGENTS.md — OpenClaw Shopify Assistant

Developer context for AI-assisted sessions. Read this before making any changes.
This file and `CLAUDE.md` should stay semantically aligned; only filename-specific
references should differ.

## Project Layout

```
extensions/shopify-assistant/     # The plugin (self-contained, ships to clients)
├── index.ts                      # Plugin entry point — registers all tools
├── openclaw.plugin.json          # JSON schema OpenClaw validates config against
├── SKILL.md                      # Plugin setup and usage guide
└── src/
    ├── alerts.ts                # Low stock & sales drop alerts
    ├── audit.ts                 # Audit events/helpers
    ├── brief.ts                 # Daily briefing generator
    ├── client.ts                # GraphQL client with retry/throttling
    ├── cron.ts                  # Cron job installer (shopify.installCron)
    ├── query.ts                 # NL query router — 10 intents
    ├── secrets.ts               # SecretRef resolution
    ├── snapshots.ts             # Snapshot read/write helpers
    ├── status.ts                # Status tool
    ├── storage.ts               # State layout/locking/retention helpers
    ├── sync.ts                  # Data sync (shopify.syncNow tool)
    ├── sync-debounced.ts        # Debounced sync runner
    ├── webhook.ts               # Shopify webhook receiver/validation
    ├── webhook-replay.ts        # Webhook replay/idempotency helpers
    ├── utils.ts                 # Shared helpers
    ├── admin-tools.ts           # DEPRECATED — replace with system prompt + native skills/MCP (see research/51)
    ├── finance-tools.ts         # DEPRECATED — replace with system prompt + Shopify plugin + accounting MCP
    ├── review-tools.ts          # DEPRECATED — replace with system prompt + native Docs/Sheets/Drive
    ├── memory-tools.ts          # DEPRECATED — replace with native runtime memory
    ├── followup-tools.ts        # DEPRECATED — replace with native memory + cron
    └── supplier-tools.ts        # DEPRECATED — replace with system prompt + native Gmail/Calendar + memory

tests/cron.e2e.test.ts            # Monorepo-only E2E test (runs inside OpenClaw source tree)
research/                         # Product research docs (dev only, not shipped)
docs/engineering/                 # Shared engineering doctrine and workflow
docs/operations/                  # Bridge-stack deployment and rollback runbooks
.handoff/                         # Cross-agent coordination (work packets, decisions)
├── CURRENT.md                    # Active work packet (one at a time)
├── BACKLOG.md                    # Prioritized work queue
├── DECISIONS.md                  # Append-only decision log
├── QUALITY.md                    # Deferred quality and hardening log
├── REVIEWS.md                    # Durable review outcomes
├── RELEASES.md                   # Deployable change log
├── templates/                    # Shared templates (work packets, etc.)
└── archive/                      # Completed work packets
```

## Engineering Operating System

This repo now uses a three-layer engineering system:

- `research/` answers `why`
- `docs/engineering/` answers `how`
- `.handoff/` answers `what now`

Read these shared workflow files before non-trivial work:

1. `docs/engineering/01-product-doctrine.md`
2. `docs/engineering/02-engineering-doctrine.md`
3. `docs/engineering/10-development-loop.md`

Implementation / enforcement support docs:

- `docs/engineering/15-implementation-development-principles.md`
- `docs/engineering/16-first-principles-and-design-thinking.md`
- `docs/engineering/17-mechanical-enforcement.md`

Canonical research anchors:

- `research/51-operator-package-architecture-and-custom-code-correction.md` — **direction anchor: what we build with**
- `research/52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md` — **direction anchor: what the merchant experiences**
- `research/53-generative-ui-architecture-and-channel-surface.md` — **direction anchor: how the operator renders rich UI in the channel**
- `research/05-full-product-vision.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/50-merchant-capability-substrate-coverage-map.md`
- `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
- `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`

Current doctrine (as of `research/51` + `research/52` + `research/53`):

- the product is a configured agent instance, not a pile of custom tools
- the agent IS the synthesis layer — do not build custom orchestration for
  what the LLM can handle natively when given the right tools, runtime
  configuration, trust policy, and system prompt
- system prompt + native skills + official MCP servers replace most repo-owned
  operator tools (admin-tools, finance-tools, review-tools, memory-tools,
  followup-tools, supplier-tools are all deprecated)
- the Shopify Admin plugin is our one justified deep custom integration (no
  official MCP exists for merchant-side Shopify operations)
- custom code should concentrate on: system prompt, trust boundaries, onboarding,
  tenant lifecycle, the Shopify plugin, and routine spec format
- capability packs = MCP server connection + prompt fragment + trust rules
- maintain a live verified substrate catalog of official/vendor-maintained/
  otherwise trusted MCPs, native skills, CLIs, and agent-usable tools, and
  use it during planning, implementation, and review
- deprecated owner-surface layers are temporary bridges only and should not get
  standalone roadmap time beyond safe replacement
- gate revenue on intelligence depth, not integration count
- the channel IS the product — not a delivery pipe, the primary surface where
  the merchant lives with their operator
- Telegram is the primary shipping channel — Mini Apps enable rich artifacts,
  approval workflows, and generative UI inline in the chat
- generative UI is a primary interaction model for structured, high-value
  operator interactions. OpenClaw already ships A2UI + Canvas. Default to A2UI
  (declarative catalog) for security and consistency; use Canvas (open-ended)
  only when the A2UI catalog cannot express the UI the operator needs
- the reusable part is the A2UI host contract and browser renderer; Telegram
  still needs its own transport/callback adapter rather than assuming the
  native node-canvas bridge works there unchanged (see research/53)
- two product surfaces: channel (live daily interaction) + merchant web app
  (signup, configuration, management, audit archive)
- rich interactions happen in the channel, not deferred to the web app
- merchant-zero end-to-end flow comes first — the owner is the first merchant,
  and the product is judged by the full journey from signup to first value
- human-like operator experience — concise, situational, confident,
  businesslike, natural language. No "AI assistant" tone
- dual-runtime parity is deferred indefinitely — pick one and ship
- non-blocking quality issues should be logged in `.handoff/QUALITY.md`, not allowed to hijack the active packet by default

Execution rules:

- active work lives in `.handoff/CURRENT.md`
- use `.handoff/templates/work-packet.md` for packet structure
- record durable reviews in `.handoff/REVIEWS.md`
- record meaningful deployable changes in `.handoff/RELEASES.md`
- record durable architectural choices in `.handoff/DECISIONS.md`
- record deferred quality and hardening work in `.handoff/QUALITY.md`
- check the central Knowledge Base with `/kb search <topic>` before net-new research
  or design when prior art could matter
- run `python scripts/audit_repo.py .` and `python scripts/check_packet_scope.py .`
  for harness-sensitive changes

## Current Repo Invariants

- OpenClaw gateway tool registrations must implement `execute(toolCallId, rawArgs)`.
- `openclaw.plugin.json` must stay semantically aligned with config code and validation.
- Linux source deploys require clearing `/tmp/tsx-1000` before restarting the gateway.
- Shopify webhooks require a publicly reachable HTTPS callback and the app client
  secret (`shpss_...`) as the HMAC secret source.
- Agent access to plugin tools depends on `tools.allow` including `group:plugins`.
- `tests/cron.e2e.test.ts` remains monorepo-only and must not move into the plugin.

## Development Workflow

The plugin is installed as a path-based plugin pointing directly at source.
No build step. TypeScript is loaded at runtime via `tsx`.

To pick up code changes on Linux hosts:
```bash
rm -rf /tmp/tsx-1000                          # Clear tsx compile cache (REQUIRED)
systemctl --user restart openclaw-gateway     # Restart gateway
```

If `systemctl` is unavailable in your environment, restart the OpenClaw gateway
using your host's process manager. Cache clear remains required.

Skipping the cache clear means the gateway can run stale compiled JS even after restart.

To test a tool directly via the gateway HTTP API:
```bash
TOKEN=$(grep OPENCLAW_GATEWAY_TOKEN ~/.openclaw/.env | cut -d= -f2)
curl -s -X POST http://localhost:18789/tools/invoke \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"tool": "shopify.query", "args": {"question": "show alerts"}, "sessionKey": "main"}'
```

To check gateway logs (including plugin stderr):
```bash
journalctl --user -u openclaw-gateway -n 50
```

## Critical: Plugin Tool Execute Signature

The OpenClaw gateway calls every registered tool execute function as
`execute(toolCallId, rawArgs)` (not `execute(rawArgs)`).

This applies to all tools, including object-literal registrations via
`api.registerTool({ ..., execute(...) {} })`.

Correct pattern:
```typescript
api.registerTool({
  name: "shopify.foo",
  async execute(_toolCallId: string, args: unknown) {
    return fooTool.execute(args as FooArgs, { pluginConfig: api.pluginConfig });
  },
});
```

Wrong (silently receives `toolCallId` as `args`):
```typescript
async execute(args: unknown) { ... }
```

For inline tools that need `pluginConfig`, get it from the `api` closure:
```typescript
async execute(_toolCallId: string, _args: unknown) {
  const rawConfig = api.pluginConfig;
}
```

Exception: `installCronTool` is registered directly as
`api.registerTool(installCronTool)` and already has `execute(_toolCallId, args)`.

## openclaw.plugin.json Must Stay in Sync

`openclaw.plugin.json` is the schema validated at startup. If config structure
changes in `index.ts` / `ShopifyConfig` / `validateConfig`, update schema + UI hints.
Mismatch causes startup failure.

Current required keys:
`["storeDomain", "adminApiToken", "delivery", "timezone"]`

`webhooks` is optional in config schema, but if enabled, `webhooks.secret` must
be provided and validated.

## Webhook Ingress Exposure

Shopify webhooks require a publicly reachable HTTPS callback URL. If your
`webhookPublicUrl` resolves to a Tailscale URL in `tailnet only` mode, Shopify
delivery attempts will fail (often as HTTP 503 in Shopify admin) before the
request reaches OpenClaw.

Operational mode switch (no gateway restart required):
```bash
# Public internet exposure for webhook delivery/testing
tailscale funnel --bg 18789
tailscale funnel status

# Re-lock to tailnet-only after testing
tailscale funnel reset
tailscale serve --bg 18789
tailscale serve status
```

Production guidance:
- Prefer a stable public HTTPS ingress restricted to `/webhooks/shopify`.
- Keep HMAC verification + replay protection enabled.
- If gateway must remain private, use a minimal public relay that verifies
  signatures and forwards to private OpenClaw.
- For Shopify webhook HMAC validation, use the app client secret (`shpss_...`)
  as `webhooks.secret` value source; random generated secrets will cause 401.

## Config Format (~/.openclaw/openclaw.json)

```json
"shopify-assistant": {
  "enabled": true,
  "config": {
    "storeDomain": "your-store.myshopify.com",
    "adminApiToken": { "source": "env", "provider": "default", "id": "SHOPIFY_ADMIN_TOKEN" },
    "delivery": { "channel": "telegram", "to": "CHAT_ID" },
    "timezone": "America/New_York"
  }
}
```

`delivery.channel` is optional when only one channel is configured.
Legacy `telegram.to` format no longer works; use `delivery`.

## Agent Tool Access

Plugin tools are blocked from the agent by default even when the plugin loads.
The agent silently ignores tools not in `tools.allow`.

Ensure `~/.openclaw/openclaw.json` includes:
```json
"tools": { "allow": ["group:plugins"] }
```

Without this, the agent will not call `shopify.query`, `shopify.syncNow`, etc.

## Shopify API Token Types

- `shpat_...` = Admin API Access Token (required for API calls)
- `shpss_...` = Client Secret (not an access token)

The Shopify developer portal (`dev.shopify.com`) primarily exposes client id/secret.
Getting `shpat_` requires OAuth exchange. See `extensions/shopify-assistant/SKILL.md`
Step 1 for the full process.

## Gateway WebSocket Protocol (cron.ts)

`cron.ts` calls the gateway directly via WebSocket for cron registration.
Do not use relative dynamic imports like `../../../dist/...`; those only work
inside the OpenClaw monorepo.

Use `callGatewayDirect()` in `cron.ts`:
- Uses Node.js 22+ built-in `globalThis.WebSocket`
- Reads `OPENCLAW_GATEWAY_TOKEN` / `OPENCLAW_GATEWAY_PORT` from `process.env`

## E2E Test Location

`tests/cron.e2e.test.ts` is monorepo-only. It imports from OpenClaw internals
(`../../../src/...`) and only runs from inside the OpenClaw repo.
Do not move it into the plugin directory.

## Reconstructing Development History

To recover bug history and operational context:

```bash
# Bugs/features with root-cause details in commit bodies
git log --format="%H %s%n%b" | head -200

# Curated lessons
cat AGENTS.md

# Recent gateway errors and plugin stderr
journalctl --user -u openclaw-gateway -n 200
```

Git commit bodies are the ground truth. This file distills lessons that remain
relevant for future sessions.

## Collaboration Process

This project uses a four-party workflow. Read this section before doing any work.

### Roles

| Role | Capability | Current assignment |
|---|---|---|
| **Planner** | Designs work packets, sequences work, frames research | Claude Code |
| **Implementor** | Writes and integrates code on the main path | Codex |
| **Reviewer** | Reviews diffs for correctness, security, and deploy risk | Claude Code |
| **Investigator** | Runs isolated spikes, debugging, and support research | OpenCode |
| **Approver** | Final sign-off, priority, and risk acceptance | Owner |

Roles are capability-based. These assignments are the current defaults in this
repo, not immutable product-specific identities.

OpenCode note:

- OpenCode may use its own internal agent system and specialist roles
- those internal subagents are local to OpenCode's execution model
- at the repo level, OpenCode still occupies one explicit workflow slot
- repo ownership, handoff, and approval rules are defined here, not inside OpenCode

### The Rule: Consensus Before Work

**No implementation begins until the packet has explicit owner approval and the
repo-level roles are clear.** The default flow is:

- Claude Code drafts the packet
- Codex reviews feasibility and main-path implementation risk
- OpenCode is assigned only if parallel support is useful
- Owner approves scope and priority

If any party has objections, they are resolved before work starts.

### Shared Workspace: `.handoff/`

```
.handoff/
├── CURRENT.md      # The one active work packet (only one at a time)
├── BACKLOG.md      # Prioritized queue of upcoming work packets
├── DECISIONS.md    # Append-only architectural decision log
├── QUALITY.md      # Deferred quality and hardening log
├── REVIEWS.md      # Durable review outcomes
├── RELEASES.md     # Deployable change log
├── templates/      # Shared templates (work packets, etc.)
└── archive/        # Completed work packets (moved here when done)
```

### Workflow

```
1. Claude Code drafts a work packet → writes to CURRENT.md (status: draft)
2. Codex reviews feasibility and main-path risk → adds notes to CURRENT.md
3. OpenCode is assigned if parallel support is useful → scope is made explicit in CURRENT.md
4. Owner approves scope and priority → status moves to: approved
5. One agent owns the main code path → status: in-progress
6. Parallel support work stays isolated from the main code path unless handed off explicitly
7. Main implementation completes → status: review-requested
8. Claude Code reviews the diff; OpenCode may provide adjunct review if useful
9. Owner gives final approval → status: done, moved to archive/
```

### Work Packet Format

Every work packet in CURRENT.md should use `.handoff/templates/work-packet.md`
and include the problem, vision link, hypothesis, thin-slice scope,
affected areas, references, acceptance criteria, tests/evals, deployment impact,
rollback plan, and notes/discussion.

Every packet should also make the repo-level roles explicit:

- one driver for the main code path
- one reviewer
- optional OpenCode support lane for isolated parallel work

Only one agent should own the main code path at a time.

### Decision Log

Architectural decisions go in `.handoff/DECISIONS.md` (append-only). Once
recorded, a decision stands unless the Owner explicitly reopens it. Neither
agent revisits decided topics without Owner direction.

### Rules for Codex (You)

1. **Always read CURRENT.md before starting work.** Only implement what is in
   an approved work packet.
2. **Review proposals critically.** When Claude Code drafts a work packet, check
   it for: implementability, missing edge cases, test coverage gaps, and whether
   the scope is realistic.
3. **Add your review notes** directly to the Notes / Discussion section of
   CURRENT.md with a `[Codex]` prefix.
4. **Follow AGENTS.md conventions strictly** — especially the execute signature
   (`_toolCallId, args`), `openclaw.plugin.json` sync rule, and cache-clear
   requirement.
5. **Do not start implementation** until CURRENT.md status is `approved`.
6. **When done implementing**, set status to `review-requested` and summarize
   what was done in the Notes section.
7. **Claude Code is responsible for drafting work packets** when CURRENT.md is empty.
   You may suggest packets but Claude Code writes the formal draft.
8. **Timestamp all notes** in UTC ISO-8601 format (e.g., `2026-03-03T18:45:00Z`).
9. **Use the shared engineering system** in `docs/engineering/` for doctrine,
   source policy, definition of ready/done, review, and release discipline.
10. **Treat OpenCode as a repo-level support lane, not as the main code owner**
    unless the packet explicitly assigns it that role.

### Critical: Do Not Build Custom Tools Where Native Substrate Exists

Before writing any custom TypeScript tool, check:

1. Can the agent do this natively with system prompt instructions + connected
   substrate (native skills, MCP servers)?
2. Does an official MCP server already cover this capability?
3. Is this the Shopify Admin plugin (the one justified deep custom integration)?

If the answer to (1) or (2) is yes, do NOT build new custom code. Prefer a
configured native/MCP solution instead. The following tool files are
DEPRECATED as long-term live owner-surface layers and should be replaced, not
extended:

- `admin-tools.ts` → system prompt + native Gmail/Calendar skill or MCP
- `finance-tools.ts` → system prompt + Shopify plugin + accounting MCP
- `review-tools.ts` → system prompt + native Docs/Sheets/Drive
- `memory-tools.ts` → native runtime memory
- `followup-tools.ts` → native memory + cron
- `supplier-tools.ts` → system prompt + native Gmail/Calendar + memory

A capability pack = MCP server connection + system prompt fragment + trust
boundary rules. Not TypeScript code.

Retire deprecated owner-surface layers from the live surface only after the
configured replacement is proven on the target runtime.
Do not spend standalone packet time polishing or expanding deprecated
owner-surface layers; they must not interfere with the configured-substrate
direction.
