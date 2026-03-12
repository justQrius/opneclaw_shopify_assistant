# Research Consolidation and Canonical Map

Date: 2026-03-06

## Why This Document Exists

The research set is now large enough that the next risk is not missing context.
The next risk is fragmentation.

This document consolidates the current state of the research into a canonical map:

- which documents are source of truth
- which documents are supporting analysis
- which documents are still useful but should be read as Shopify-first or bridge-stage context
- what stable conclusions now govern future decisions

## Executive Summary

The research set is broadly coherent, but it has evolved in phases.

The biggest structural change is this:

- earlier documents often treated OpenClaw as the foundation to extend
- newer documents treat OpenClaw as useful context and a bridge, but not the long-term platform center

That is not a fatal contradiction. It is an evolution in the architecture decision.
The consolidation rule is:

> The newer platform doctrine and architecture documents outrank the earlier
> Shopify-first OpenClaw-shaped documents when there is tension between them.

## Canonical Document Hierarchy

### Tier A: Canonical Core

These are the primary source-of-truth documents for future work.

- [05 — Full Product Vision](./05-full-product-vision.md)
- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [22 — Reference Architecture for a Private Personal Assistant Platform](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
- [23 — Technology Decision Scorecard for an Agent-Native Platform](./23-technology-decision-scorecard-for-an-agent-native-platform.md)

Role:

- vision
- stable doctrine
- implementation-ready reference architecture
- reusable decision framework

### Tier B: Canonical Supporting Decision Set

These documents materially shape the canonical platform position and should be
read with Tier A for major decisions.

- [19 — Vision to Platform Requirements for Production Agentic AI](./19-vision-to-platform-requirements-for-production-agentic-ai.md)
- [21 — Agent-Native Stack Map for Production-Grade Personal Assistants](./21-agent-native-stack-map-for-production-grade-personal-assistants.md)
- [24 — Current Agentic AI Market Direction and Product Implications](./24-current-agentic-ai-market-direction-and-product-implications.md)
- [25 — Model Capability Commoditization and Product Survival](./25-model-capability-commoditization-and-product-survival.md)
- [26 — Research Resource Stack and Freshness Policy](./26-research-resource-stack-and-freshness-policy.md)

Role:

- derive platform primitives from the vision
- map the current agent-native landscape
- incorporate market direction
- incorporate model-substitution pressure
- govern the research system itself

### Tier C: Shopify-First and Bridge-Stage Architecture Set

These are still useful and should not be discarded, but they should be read as:

- Shopify-first
- near-term operational
- OpenClaw-bridge specific

Documents:

- [06 — Deployment Strategy: Fork vs. Plugin](./06-deployment-strategy.md)
- [07 — Technical Architecture: Rebranded Product](./07-technical-architecture.md)
- [08 — Production Deployment Guide](./08-production-deployment.md)
- [09 — Security, Access, and Trust Model](./09-security-and-access.md)
- [10 — Shopify Integration Requirements](./10-shopify-app-requirements.md)
- [11 — Integration Strategy](./11-integration-strategy.md)
- [13 — Memory Architecture](./13-memory-architecture.md)
- [14 — Infrastructure](./14-infrastructure.md)
- [16 — Runtime Selection for Production](./16-runtime-selection-for-production.md)
- [17 — Integration Layer Selection for Production](./17-integration-layer-selection-for-production.md)
- [18 — Production Architecture and Migration Path](./18-production-architecture-and-migration-path.md)

Role:

- practical bridge decisions
- Shopify-first operational guidance
- migration and replacement path from the current OpenClaw implementation

### Tier D: Market, Opportunity, and Historical Context

These remain important for background and business framing:

- [01](./01-market-research-openclaw-ecosystem.md)
- [02](./02-independent-deep-research.md)
- [03](./03-shopify-vertical-analysis.md)
- [04](./04-concept-shopify-personal-assistant.md)
- [12](./12-execution-gates-beta-learning-ai-agents.md)
- [15](./15-openclaw-alternatives-and-integration-stack-deep-research.md)
- [30](./30-beta-vision-and-offer.md)
- [31](./31-landing-page-messaging-and-structure.md)
- [32](./32-beta-funnel-and-design-partner-application.md)

Role:

- opportunity framing
- early constraints
- execution governance
- exploratory comparison work
- beta launch-surface and design-partner GTM guidance

### Tier E: External Research Inputs And Working Syntheses

These are useful inputs and should be discoverable, but they do not outrank repo
canon by default.

Documents:

- [chatgpt_beta_launch_research.md](./chatgpt_beta_launch_research.md)
- [.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-research-memo.md)
- [.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md](/D:/Projects/openclaw_assistant_business/.sisyphus/drafts/openclaw-shopify-assistant-market-teardown.md)

Role:

- external market scan input
- launch-pattern synthesis
- adjunct reasoning material behind newer beta-launch docs

Precedence rule:

- use these to inform strategy discussion and new research docs
- do not treat them as decision authority over Tier A through Tier D documents
- when their recommendations conflict with repo doctrine, repo doctrine wins

## Stable Conclusions That Now Govern The Set

These points appear stable across the newer research and should be treated as
the current canonical conclusions.

### 1. Product rule

> Agentic at the product surface. Deterministic at the trust boundary.

### 2. Platform shape

The company is building a reusable operating layer for domain-specific assistants,
not merely a Shopify plugin and not merely a generic agent shell.

### 3. Runtime stance

OpenClaw is useful for bridge-stage work and historical context, but it is not
the preferred long-term center of the production platform.

### 4. Integration stance

Direct official APIs are preferred on the core trust path.
Official MCP is important but brokered.
Temporal-class durable orchestration is central.

### 5. Moat stance

The moat should live in:

- trust
- workflow ownership
- domain semantics
- private data handling
- approvals
- operator-grade reliability

not in generic assistant features that frontier models are absorbing.

### 6. Research stance

Research must be broad enough to include:

- vendors
- neutral standards
- independent eval and benchmark orgs
- academic/open ecosystems
- practitioner synthesis

## Main Tensions That Are Now Resolved

### OpenClaw as center vs OpenClaw as bridge

Resolution:

- OpenClaw is no longer the canonical long-term center
- the canonical position is the layered platform in [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md)

### Fork strategy vs thinner long-term platform

Resolution:

- the earlier fork decision remains valid for near-term branding or bridge deployment
- it does not override the newer long-term runtime and platform conclusions

### Shopify-first docs vs multi-vertical platform docs

Resolution:

- Shopify remains the first vertical and testbed
- multi-vertical platform guidance outranks purely Shopify-local architectural assumptions

## Practical Reading Guidance

### If a reader wants the current canonical view fast

Read:

1. [05](./05-full-product-vision.md)
2. [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
3. [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
4. [23](./23-technology-decision-scorecard-for-an-agent-native-platform.md)

### If a reader needs Shopify operational bridge context

Read the canonical set above, then:

1. [07](./07-technical-architecture.md)
2. [08](./08-production-deployment.md)
3. [09](./09-security-and-access.md)
4. [18](./18-production-architecture-and-migration-path.md)

### If a reader is evaluating ecosystem shifts

Read:

1. [24](./24-current-agentic-ai-market-direction-and-product-implications.md)
2. [25](./25-model-capability-commoditization-and-product-survival.md)
3. [26](./26-research-resource-stack-and-freshness-policy.md)

## Recommended Maintenance Rule

Going forward:

- Tier A and Tier B documents should be kept aligned first
- Tier C documents should be updated when they materially conflict with Tier A/B
- historical and exploratory docs do not need constant rewriting, but should not
  silently compete with the canonical set

## Final Consolidation Rule

When there is tension between documents, use this order of precedence:

1. [20](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
2. [22](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
3. [23](./23-technology-decision-scorecard-for-an-agent-native-platform.md)
4. [19](./19-vision-to-platform-requirements-for-production-agentic-ai.md), [21](./21-agent-native-stack-map-for-production-grade-personal-assistants.md), [24](./24-current-agentic-ai-market-direction-and-product-implications.md), [25](./25-model-capability-commoditization-and-product-survival.md), [26](./26-research-resource-stack-and-freshness-policy.md)
5. Shopify-first and bridge-stage docs
6. historical and exploratory docs
7. external research inputs and working syntheses

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [20 — Vision-First Technical Doctrine for a Private Personal Assistant Platform](./20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md)
- [22 — Reference Architecture for a Private Personal Assistant Platform](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
- [23 — Technology Decision Scorecard for an Agent-Native Platform](./23-technology-decision-scorecard-for-an-agent-native-platform.md)
