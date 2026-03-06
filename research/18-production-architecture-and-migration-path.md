# Production Architecture and Migration Path

Date: 2026-03-05

## Executive Summary

The production answer is not "deploy OpenClaw harder." The right move is to keep the current OpenClaw plugin as a bridge, extract the reusable Shopify logic, and build the long-term product around a thinner, more controllable architecture.

Recommended end state:

- Framework-agnostic Shopify core for sync, analytics, alerts, briefings, and webhook handling
- PydanticAI as the agent runtime
- Temporal as the durable workflow engine
- A small application control plane for tenancy, credentials, policy, audit, and scheduling
- Standard production backing services such as Postgres, Redis, and object storage

This keeps the valuable business logic and removes the need to commit the long-term product to an assistant shell that was never the ideal final trust boundary.

## Why the Current OpenClaw Deployment Should Not Be the Final Shape

The current research in this repo already points toward one-container-per-tenant OpenClaw deployments as the safe early-stage pattern. That is acceptable for beta learning, but it should be treated as a bridge strategy, not the final architecture.

Reasons:

- Too much runtime surface for a narrow merchant product
- Plugin trust assumptions are broader than the eventual hosted-service needs
- Integration governance is weaker than a dedicated product control plane
- Scheduling and workflow durability are better handled by a workflow engine than by runtime-local cron and plugin calls

Relevant local docs:

- `research/08-production-deployment.md`
- `research/09-security-and-access.md`
- `research/14-infrastructure.md`

## Recommended End-State Architecture

Control plane:

- Tenant registry
- Credential vault integration
- Policy and approval service
- Audit and observability service

Execution layer:

- PydanticAI worker services for agent-facing reasoning and tool selection
- Temporal workers and workflows for scheduled sync, replay, retries, and reconciliations

Domain layer:

- Shopify API client
- Sync engine
- Alert engine
- Briefing engine
- Query and interpretation layer
- Webhook validation and replay protection

Data layer:

- Postgres for durable product state
- Redis for short-lived coordination and rate control
- Object storage for snapshots, exports, and artifacts

## Code Portability in This Repo

The current codebase already contains logic worth preserving. The most important architectural move is to split reusable Shopify logic from OpenClaw adapters.

Likely reusable with moderate refactoring:

- `extensions/shopify-assistant/src/client.ts`
- `extensions/shopify-assistant/src/sync.ts`
- `extensions/shopify-assistant/src/query.ts`
- `extensions/shopify-assistant/src/brief.ts`
- `extensions/shopify-assistant/src/alerts.ts`
- `extensions/shopify-assistant/src/snapshots.ts`
- `extensions/shopify-assistant/src/webhook.ts`
- `extensions/shopify-assistant/src/webhook-replay.ts`
- `extensions/shopify-assistant/src/notification-policy.ts`

Likely OpenClaw-specific and better replaced by adapters:

- `extensions/shopify-assistant/index.ts`
- `extensions/shopify-assistant/src/cron.ts`
- `extensions/shopify-assistant/src/storage.ts`
- `extensions/shopify-assistant/src/secrets.ts`
- `extensions/shopify-assistant/src/status.ts`

This split is the key to preserving current investment while changing runtimes safely.

## Migration Strategy

### Phase 0: Freeze Deeper OpenClaw Coupling

Immediate rule:

- Do not add new core business logic that depends on OpenClaw-specific interfaces unless there is no short-term alternative

Goal:

- Stop increasing migration cost

### Phase 1: Extract the Shopify Core

Create a framework-agnostic package or internal module boundary for:

- Shopify API access
- Sync pipelines
- Snapshot and analytic transforms
- Alerts and briefings
- Webhook verification and replay logic

Goal:

- Make the merchant logic reusable from both OpenClaw and the future runtime

### Phase 2: Build the Product Control Plane

Introduce services for:

- Tenant and store registration
- Credential references and vault integration
- Policy, approvals, and audit logging
- Job scheduling and run tracking

Goal:

- Move production concerns out of the agent shell

### Phase 3: Add Temporal

Move long-running and scheduled operations into Temporal:

- Initial sync and backfill
- Daily briefing generation
- Webhook-triggered reconciliation
- Retry-heavy vendor interactions
- Notification delivery workflows

Goal:

- Replace runtime-local scheduling and fragile retry behavior with durable workflows

### Phase 4: Add the New Runtime Adapter

Build the next assistant layer with PydanticAI, calling the extracted Shopify core and orchestration services rather than re-implementing business logic.

Goal:

- Preserve product behavior while changing the runtime shell

### Phase 5: Dual-Run and Validate

Run OpenClaw and the new runtime in parallel on a limited set of internal or beta tenants. Compare:

- Sync correctness
- Alert output
- Briefing output
- Webhook processing
- Operator workflows

Goal:

- Prove parity before cutting over

### Phase 6: Sunset OpenClaw Runtime Dependency

Once parity and operational confidence are reached:

- Remove OpenClaw from the core production path
- Keep it only for compatibility, demos, or self-hosted niche use if still useful

## Multi-Tenant Direction After Migration

The final hosted architecture should be built around a shared control plane with per-tenant isolation at the credential, policy, workflow, and data levels. That is a better fit than trying to make a general assistant shell become the permanent multi-tenant product substrate.

If very strong isolation is required for selected customers, dedicated workers or dedicated environments can still be layered on top of the new architecture without inheriting all of OpenClaw's runtime assumptions.

## TypeScript-Only Fallback

If the team decides not to introduce Python yet, the fallback path is:

1. Extract the same framework-agnostic Shopify core in TypeScript
2. Rebuild the control plane and workflow layer first
3. Use Temporal as the durability backbone
4. Build a thinner TypeScript runtime around that core, borrowing ideas from `pi-mono` where useful

This fallback is still better than committing long-term to OpenClaw as the permanent production shell.

## Final Recommendation

Short term:

- Keep OpenClaw for beta learning and regression comparison

Medium term:

- Extract the Shopify core and stand up the control plane plus Temporal

Long term:

- Move production runtime responsibility to PydanticAI and retire OpenClaw from the primary hosted path

This preserves the work already done, improves the security and deployment posture, and gives the product a cleaner long-term architecture for a Shopify-focused assistant business.

## Related Documents

- `research/16-runtime-selection-for-production.md`
- `research/17-integration-layer-selection-for-production.md`
