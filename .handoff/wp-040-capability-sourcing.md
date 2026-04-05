# WP-040 OpenClaw Capability Sourcing

Date: 2026-04-05
Packet: `WP-040`

## Runtime Baseline

- OpenClaw latest stable verified from official sources: `v2026.4.2`
- Release date: `2026-04-02`

Primary sources:

- GitHub latest release: https://github.com/openclaw/openclaw/releases/latest
- Release notes: https://github.com/openclaw/openclaw/releases/tag/v2026.4.2
- Updating docs: https://docs.openclaw.ai/install/updating

Important current-release signals:

- `v2026.4.2` strengthens the runtime-native automation surface with restored
  Task Flow substrate, managed-vs-mirrored sync modes, durable flow state, and
  inspection/recovery primitives.
- The release also contains breaking plugin config moves for `x_search` and
  `web_fetch`, which matters if the repo re-exposes those providers on the
  OpenClaw side.

## M1 Verdict

OpenClaw already has enough native and official ecosystem capability to support
the current `WP-039` merchant/operator surface bar.

The main gap is not "OpenClaw lacks the primitives." The main gap is:

- repo-side runtime exposure
- OpenClaw-side configuration and host wiring
- active product-surface shaping on the OpenClaw runtime

So `WP-040` should treat OpenClaw as a real current product runtime, not as a
rollback artifact that needs net-new architecture before it can participate.

## Capability Classification Against The WP-039 Surface

### 1. Open-Ended Merchant Prompt Entry

Target prompt class:

- `What should I care about today?`
- `Anything weird going on in the store right now?`
- `Handle this: I feel like we're missing something important.`

Classification:

- `runtime-native`

Why:

- OpenClaw already supports open chat surfaces, standing orders, hooks,
  heartbeat, cron, background tasks, and task/flow orchestration that can shape
  an operator-like surface without forcing named workflows.

Primary sources:

- Automation overview: https://docs.openclaw.ai/automation
- Hooks: https://docs.openclaw.ai/automation/hooks

Repo reality:

- The repo already has the Shopify plugin for OpenClaw under
  `extensions/shopify-assistant/`.
- What is missing is an active OpenClaw operator surface configuration and
  current product-shaping work, not the basic runtime entry model.

### 2. Web / Public Research

Target prompt class:

- competitor checks
- market scanning
- broad public research prompts

Classification:

- `runtime-native`
- `official ecosystem`

Why:

- OpenClaw has built-in `web_search`, `x_search`, and `web_fetch` tool families.
- It also has a native browser surface for JS-heavy pages and automation.

Primary sources:

- Web Search: https://docs.openclaw.ai/tools/web
- Browser: https://docs.openclaw.ai/tools/browser

Notes:

- `web_search` is lightweight HTTP search, not browser automation.
- Browser is the correct native lane for JS-heavy sites, verification, and
  richer inspection.
- Current release notes matter here because `x_search` and Firecrawl-backed
  `web_fetch` config moved into plugin-owned paths in `v2026.4.2`.

### 3. Store-Aware Operator Surface

Target prompt class:

- store state, orders, products, status, sync, attention, metrics

Classification:

- `custom-only` for Shopify-specific domain semantics
- `runtime-native` for the surrounding OpenClaw chat/tool/plugin surface

Why:

- OpenClaw does not natively know Shopify.
- The repo's Shopify assistant plugin is the actual domain adapter.
- The plugin is already an OpenClaw-native product surface, not a foreign bolt-on.

Repo reality:

- The plugin already supports:
  - sync
  - status
  - query routing
  - brief
  - alerts
  - cron
  - webhooks
- The next question is not whether OpenClaw can host Shopify capability.
- The next question is whether the current plugin exposure and operator shaping
  are broad enough for the current merchant/operator bar.

Relevant local areas:

- `extensions/shopify-assistant/`
- `docs/operations/remote-host.md`
- `docs/operations/tenant-template.md`

### 4. Daily Admin / Operator Burden

Target prompt class:

- `What admin stuff should I handle today?`
- `Prepare my supplier call for today.`
- `What follow-ups am I probably forgetting right now?`

Classification:

- `runtime-native`
- `official ecosystem`
- `custom-only` only where the specific business system is not yet connected

Why:

- OpenClaw already has the right primitive families for admin/operator help:
  - heartbeat for periodic awareness
  - cron for precise reports/reminders
  - hooks for event-driven behaviors
  - skills and ClawHub for broader integration reach
  - browser/web for research and verification

Primary sources:

- Automation overview: https://docs.openclaw.ai/automation
- Hooks: https://docs.openclaw.ai/automation/hooks
- ClawHub: https://docs.openclaw.ai/tools/clawhub

Interpretation:

- The runtime can already support admin/operator behavior structurally.
- The real limitation is which business/admin systems are actually connected and
  how well the current OpenClaw surface is shaped to use them.

### 5. Durable Multi-Step Work

Target prompt class:

- recurring reports
- morning ops loops
- multi-step operator routines
- future approval-gated action paths

Classification:

- `runtime-native`

Why:

- OpenClaw now has first-class automation layers:
  - scheduled tasks (cron)
  - heartbeat
  - tasks ledger
  - Task Flow
  - Lobster

Primary sources:

- Automation overview: https://docs.openclaw.ai/automation
- Task Flow: https://docs.openclaw.ai/automation/taskflow
- Lobster: https://docs.openclaw.ai/tools/lobster

Interpretation:

- OpenClaw is already strong for the later program stages too.
- `WP-040` should not use that as an excuse to widen into action flows yet, but
  it does mean the runtime is a credible long-term product surface, not just a
  stopgap.

### 6. Approval-Friendly / Bounded Execution

Target prompt class:

- future merchant-visible prepared actions
- later approval checkpoints

Classification:

- `runtime-native`
- `custom-only` for repo-specific business policy

Why:

- Lobster explicitly supports deterministic multi-step tool sequences with
  approval checkpoints and resumable state.
- Task Flow supports durable orchestration and inspection.
- Repo-specific authority policy is still custom and should remain in the
  shared trust model.

Primary sources:

- Lobster: https://docs.openclaw.ai/tools/lobster
- Task Flow: https://docs.openclaw.ai/automation/taskflow

### 7. Ecosystem Expansion

Classification:

- `official ecosystem`

Why:

- ClawHub is the public registry for OpenClaw skills and plugins.
- Native `openclaw` commands can search, install, and update skills/plugins
  directly in the active workspace.

Primary source:

- ClawHub: https://docs.openclaw.ai/tools/clawhub

Interpretation:

- `WP-040` should explicitly check whether the next useful OpenClaw-side
  expansions are already available through official ecosystem packages before
  inventing repo-local custom layers.

## Where OpenClaw Already Looks Strong

Strong native fit for the current operator doctrine:

- open-ended chat surface
- browser and web research
- periodic awareness and recurring work
- event hooks
- durable task/flow substrate
- approval-friendly workflow shell
- official ecosystem install/update path

This means OpenClaw is not starting from zero relative to the Hermes proof.

## Where The Repo Is Actually Behind

The main repo-side gaps are:

1. `runtime/openclaw/` is almost empty
   - only `README.md` existed locally before `M0`
   - no active current OpenClaw operator shaping lives here yet

2. OpenClaw is still documented operationally as rollback-first in several older
   host docs
   - this is historical truth, but it no longer matches the forward product
     plan under `D020`

3. The current product shaping work happened on Hermes
   - evals
   - operator-surface tone
   - live dogfood loops
   - widened surface use

4. The Shopify plugin exists, but `WP-040` still has to prove how OpenClaw
   should expose and use it for the current merchant/operator bar

## Implication For M2

`WP-040 M2` should prefer:

1. OpenClaw runtime/config exposure
2. OpenClaw-native capability enablement
3. Shopify plugin exposure and operator shaping
4. official ecosystem additions where clearly useful
5. custom work only where the current product bar still cannot be reached

Notably, `M2` should not start with:

- new broker/domain architecture
- generalized quality optimization
- broad authority expansion
- replaying Hermes-only internal patterns where OpenClaw already has a native answer

## OpenClaw Catch-Up Starting Point

Most likely first-focus areas for implementation:

- active OpenClaw runtime surface / host baseline
- OpenClaw-side tool/plugin exposure for the Shopify assistant
- standing orders / operator shaping on the OpenClaw side
- browser/web/admin capability exposure where the current merchant/operator bar
  needs it

## Final M1 Conclusion

OpenClaw is viable for the current merchant/operator slice now.

The main product question for `WP-040` is not "can OpenClaw do enough?" It is:

> what is the narrowest OpenClaw-side catch-up slice that gets us real parity
> signal against the current Hermes merchant/operator baseline?
