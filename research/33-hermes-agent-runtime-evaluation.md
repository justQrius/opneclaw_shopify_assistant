# Hermes Agent Runtime Evaluation

Strategic evaluation of [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) as potential OpenClaw replacement or alternative runtime.

**Date:** 2026-03-30
**Context:** Owner raised the question of experimenting with Hermes Agent as an alternative to OpenClaw. Claude Code conducted deep research; Codex synthesis to be appended.

## What It Is

- Open-source, self-hosted AI agent framework by Nous Research (MIT license)
- Direct successor to OpenClaw — ships `hermes claw migrate` for importing config, memories, skills, API keys
- Python-based (not TypeScript like current plugin)
- 18k+ stars, v0.6.0, extremely fast release cadence (6 minor releases in ~3 weeks as of 2026-03-30)
- Pre-1.0 — API surface likely unstable

## Where It Aligns With Project Vision

- Self-hosted, no SaaS dependency (matches "private by default")
- Profile-based multi-tenancy with isolated config/env/memories/sessions/cron/state per profile
- Built-in cron (file-based, 60s tick) and webhook receiver (HMAC, rate limiting)
- 20+ LLM providers including local models (matches "no single-model lock-in")
- Plugin system: `plugin.yaml` + `register(ctx)` with hooks, tools, slash commands
- MCP server discovery and namespaced tool registration
- Multi-platform messaging gateway (Telegram, Discord, Slack, etc.)

## Where It Breaks Project Non-Negotiables

1. **No policy broker layer** — Agent proposes AND executes. Vision requires "policy must exist outside the prompt" with deterministic systems owning side effects.
2. **No durable workflow engine** — No Temporal-style provisioning/onboarding/retries/approvals. File-based cron and event-to-session webhooks only.
3. **No structured audit system** — Has session transcripts (SQLite + JSONL) but not per-tenant audit trails for sensitive actions.
4. **Open trust boundary** — Skills Hub pulls from community sources (ClawHub, LobeHub, skills.sh). Vision explicitly rejects unvetted third-party packages in agent trust boundary.
5. **No tool broker mediation** — LLM tool calls dispatch directly. No policy layer between agent and tools.

## Coverage vs Reference Architecture

Hermes covers ~30% of the 8-layer reference architecture (research/22):

- Layers 1-2 (experience + runtime): strong coverage
- Layer 5 (execution tier): partial (Docker/SSH backends)
- Layers 3, 4, 6, 7, 8 (policy broker, domain packages, durable workflows, control plane, data/memory): minimal or absent

The uncovered layers are identified in research/22 as the product's competitive moat.

## Plugin Migration Cost

- Full Python rewrite of ~12 TypeScript source files
- Tool registration semantics map (`api.registerTool` -> `ctx.register_tool`) but code doesn't port
- Cron and webhook logic would be replaced by Hermes built-ins (simpler but less controlled)

## Assessment

| Dimension | Verdict |
|---|---|
| As runtime layer replacement | Viable candidate — better gateway, more providers, community momentum |
| As full platform replacement | No — covers ~30% of reference architecture |
| Timing (as of 2026-03-30) | Risky — pre-1.0 API churn, WP-029 in progress |
| What you'd gain | Built-in multi-platform gateway, cron/webhooks, model diversity, community |
| What you'd lose | Tested deployment topology, provisioning pipeline, time |

## Recommendation

Experiment after WP-029/WP-030 close. A good spike:

1. Stand up Hermes locally with a profile
2. Write minimal Shopify query plugin (just `shopify.status`) in Python
3. Test against dev store
4. Evaluate: does the runtime add value, or is it lateral movement?

The product's value lives in layers above the runtime (policy model, tenant isolation, durable workflows, Shopify domain package). Swapping runtimes doesn't advance those.

## Key Reference

The project's own vision doc (research/22) lists "agent runtime framework" as explicitly **replaceable**. OpenClaw was never meant to be permanent. The question is timing and whether Hermes is the right next runtime.

---

*Codex synthesis to be appended below.*

## Codex Synthesis

Claude's conclusion is basically correct, but I would sharpen it in three ways.

### 1. Hermes is a better **bridge-runtime** candidate than it is a platform candidate

That matters because this repo's canon already says the runtime is replaceable
and the durable product value lives above it:

- policy outside the prompt
- deterministic ownership of side effects
- durable workflows for onboarding, provisioning, retries, approvals, and deletion
- a control plane and domain package boundary that survive runtime changes

On that frame, Hermes should only be evaluated as:

> "Is this a better assistant shell than OpenClaw for the current bridge stage?"

It should not be evaluated as:

> "Can this become the product substrate?"

The answer to the second question is still no.

### 2. The migration cost is slightly worse than it first appears

The obvious cost is a Python rewrite of the current TypeScript plugin surface.
The less obvious cost is boundary reshaping.

Inference:
- Hermes' migration tooling explicitly covers persona, memories, settings,
  secrets, and skills.
- It does not claim compatibility with the current OpenClaw plugin execute
  contract or our path-loaded Shopify plugin runtime.

That means the real migration is not "port the plugin." It is closer to:

1. extract the Shopify capability surface we actually want to preserve
2. decide whether Hermes should call that surface through:
   - a native Hermes Python plugin
   - an internal service boundary
   - an MCP/server adapter
3. keep product logic out of Hermes-specific internals as much as possible

If we do test Hermes, the right success condition is not "feature parity fast."
The right success condition is "cleaner runtime edge with no deeper coupling."

### 3. Timing matters more than fit

Even if Hermes is directionally better than OpenClaw as a shell, the current
critical path is still:

- `WP-029`: Shopify public app review readiness and submission
- `WP-030`: public-app cutover and external-store proof

Hermes does not unblock either of those packets.
It is therefore easy to spend real time on a runtime migration while the actual
go-to-market blocker remains distribution and external-store proof.

### Practical Recommendation

My recommendation is:

- do **not** replace OpenClaw now
- do **not** discard Hermes
- run a narrow, time-boxed runtime spike only after `WP-029` and `WP-030`, or
  earlier only if OpenClaw starts actively slowing down beta operations

Best experiment shape:

1. Stand up Hermes on an isolated test profile or disposable host.
2. Dry-run `hermes claw migrate` only for persona, memory, and safe settings.
3. Implement one read-only Shopify capability first, ideally `shopify.status`
   or a narrow `shopify.query` slice.
4. Evaluate:
   - gateway quality
   - provider/runtime ergonomics
   - secret handling
   - approval / dangerous-command posture
   - deploy and rollback simplicity
   - how much product logic must move into Hermes-specific code
5. Kill the experiment immediately if it starts pulling core business logic
   into the runtime instead of keeping Hermes as a replaceable edge.

### Final Decision Statement

Hermes is worth a bounded experiment as a possible **OpenClaw successor at the
runtime edge**.

It is **not** currently a reason to change the platform direction, and it is
**not** the highest-leverage work until distribution and unrelated-merchant
proof are complete.
