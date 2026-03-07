# Hosted Beta Rollout Sequence and Bridge Host Access Model

Date: 2026-03-07

## Purpose

This document makes the near-term hosted rollout sequence explicit.

It sits between:

- the program roadmap in `research/28-execution-roadmap-and-program-plan.md`
- the long-term architecture and migration direction in `research/18-production-architecture-and-migration-path.md`
- the trust model in `research/09-security-and-access.md`
- the practical deployment work packets in `.handoff/`

It answers:

- what the next deployment stages actually are
- what the first real cloud OpenClaw bridge host is for
- how that differs from customer-ready hosted production
- what access model the coding agents and operators need for remote deployments

## Core Rule

The next remote deployment is a **bridge-host deployment**, not the final hosted
platform.

This means:

- it should produce real production-like learning quickly
- it should not lock the product into OpenClaw as the permanent runtime center
- it must still respect the vision: personal, private, secure, reliable

That stays aligned with:

- `research/20` — trust, privacy, and replaceability at the edge
- `research/22` — layered architecture with deterministic trust boundaries
- `research/18` — OpenClaw as bridge runtime, not final production substrate

## Near-Term Rollout Sequence

### Stage 1: First Real Cloud OpenClaw Bridge Host

Goal:

- prove one real remote deploy/operate/recover loop for the current bridge stack

What it is:

- one real cloud host
- one real OpenClaw gateway deployment
- one real Shopify assistant plugin deployment
- real secrets, ingress, logs, smoke checks, and rollback

What it is not:

- not the final customer-facing multi-tenant architecture
- not shared-customer production
- not the control plane
- not the runtime transition

Success criteria:

- the team can deploy the bridge stack remotely
- the team can access and operate it reliably
- smoke checks and rollback work on the real host
- webhook ingress is production-safe
- the operational failure modes are understood

### Stage 2: Tenant-Isolated Hosted Template

Goal:

- define the repeatable isolation unit for hosted beta tenants

What it should establish:

- one tenant per isolated runtime/container/VM boundary
- one gateway token per tenant
- one state volume per tenant
- one secrets/env injection boundary per tenant
- no shared tenant memory, secrets, or sessions

This is the minimum hosted pattern that stays consistent with
`research/09-security-and-access.md`.

### Stage 3: Onboarding and Provisioning MVP

Goal:

- make tenant creation and store connection operationally repeatable

What it should cover:

- Shopify OAuth callback handling
- token exchange and secure storage
- config/env generation
- deployment trigger
- initial smoke verification
- first-message / ready state

This is the point where customer setup starts moving from manual/operator-driven
to product-assisted.

### Stage 4: Managed Beta

Goal:

- support a small number of real merchants with isolated hosted deployments

Required properties:

- private deployments
- safe onboarding
- reliable operator visibility
- rollback and offboarding path
- observable failures

This is the first stage that should be called customer-facing hosted beta.

### Stage 5: Platform Extraction and Runtime Transition

Goal:

- reduce OpenClaw dependence while preserving business logic

This follows the sequence already defined in `research/18`:

- extract Shopify core
- add control-plane responsibilities
- introduce durable workflows
- move toward the longer-term runtime

## What Customer-Ready Hosted Production Means

Customer-ready hosted production should not mean:

- a single shared OpenClaw gateway
- shared tenant memory
- shared tenant secrets
- broad shell or filesystem tools for the agent
- manual operator-only setup forever

Customer-ready hosted production should mean:

- simple setup for the merchant
- clear and bounded permissions
- isolated tenant runtime and data boundary
- stable operator management path
- documented rollback, deletion, and offboarding

## Access Model for Codex, Claude Code, OpenCode, and Operators

The remote deployment must be operable by all three coding agents and by the
human operator through the same secure, scriptable access path.

That means the remote environment must not depend on:

- browser-only dashboards
- click-only operations with no CLI equivalent
- one person's local ad hoc shell history
- credentials scattered across unmanaged tools

### Required access properties

1. One operator access model that all agents can use from the same workstation context.
2. Scriptable remote execution and file access.
3. Scriptable deployment, restart, smoke-check, log inspection, and rollback.
4. Credentials managed in a single operator environment, not copied per agent.
5. Secure private access by default, with public ingress only where required.

### Recommended baseline access model

- SSH access for host administration
- Tailscale for private network access and operator safety
- provider CLI or API only when it improves automation materially
- remote commands wrapped in documented scripts or make-like commands where useful

Practical implication:

If Codex, Claude Code, and OpenCode all run under the same local operator
environment, then the remote deployment should be reachable through:

- shared local SSH config
- shared local Tailscale session or equivalent private network path
- shared provider CLI authentication where required

This keeps the remote environment manageable by all coding agents without
introducing a second hidden control plane.

## What WP-013 Must Decide Explicitly

`WP-013` should not start with a vague "deploy somewhere" instruction.

It should explicitly choose:

1. **Cloud provider**
   - which provider is used for the first bridge host
   - why it is the narrowest acceptable option

2. **Remote access model**
   - SSH only, Tailscale + SSH, provider console fallback, or equivalent
   - how Codex, Claude Code, OpenCode, and the owner all reach the same host

3. **Deployment stack**
   - bare VM + systemd
   - VM + Docker Compose
   - provider machine/container primitive
   - reverse proxy / ingress shape

4. **Secrets model**
   - where runtime secrets live
   - how they are injected
   - how operators rotate or update them

5. **Ingress model**
   - how webhooks are exposed safely
   - what remains private

6. **Operational command surface**
   - deploy
   - restart
   - smoke-check
   - logs
   - rollback

## Provider and Stack Selection Criteria for WP-013

The first bridge host should optimize for:

1. simplicity
2. private access
3. scriptable operations
4. webhook-capable ingress
5. low operational surprise
6. easy rollback
7. low lock-in for a single-host learning deployment

### Questions WP-013 should answer

- Is a single VPS/VM enough for the first learning host?
- Is Docker Compose or direct systemd simpler for the current bridge stack?
- Is Tailscale + SSH the default private-ops path?
- Do we need a public reverse proxy only for webhook ingress?
- Which provider gives the cleanest first-host experience without overbuilding?

## Default Position Going Into WP-013

Until the packet proves otherwise, the default assumptions should be:

- one remote host only
- private access first
- public ingress only for webhooks
- scriptable operations for all agents
- minimal deployment stack
- no control-plane work yet
- no multi-tenant runtime shape yet

## Relationship to the Roadmap

This sequence refines `research/28`.

Near-term interpretation:

- Stage 1 maps to Phase A / production baseline
- Stages 2 to 4 map to the start of Phase B / production learning loop
- Stage 5 maps to Phases C through E

## Final Recommendation

The next packet should treat the first cloud OpenClaw host as:

- a production-learning environment
- a bridge-stage deployment
- a private, scriptable operator target

It should not pretend that this first host is already the final hosted product.

That honesty is what keeps the deployment useful now without bending the long-term
architecture in the wrong direction.

