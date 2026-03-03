# 12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model

*Operational control plane for engineering, design, and product decisions during
beta. This document turns strategy into execution gates and measurable outcomes.*

---

## Why This Document Exists

The vision documents define what we want to build. This document defines how we
ship it safely and learn fast with beta clients, especially when AI coding agents
make implementation velocity high.

Core rule:

> Fast delivery is allowed. Blind delivery is not.

---

## Non-Negotiable Go/No-Go Gates

These gates are sequential. Do not skip forward.

| Gate | Objective | Exit Criteria | Evidence Required |
|---|---|---|---|
| **G0 — Trust Foundation** | Prevent avoidable security/compliance failures | OAuth `state` + callback HMAC implemented, uninstall flow active, merchant self-serve disconnect available, privacy policy published | Test traces, callback validation tests, uninstall cleanup logs, dashboard screenshots |
| **G1 — Onboarding Reliability** | Reach first value quickly and repeatably | Median time-to-first-value under 10 minutes, provisioning success >= 95%, onboarding completion >= 60% | Funnel metrics, provisioning logs, support ticket categories |
| **G2 — PMF Loop Proof** | Prove one high-value loop works end-to-end | `brief -> alert -> approved action -> measurable outcome` running for beta stores, weekly active usage >= 70% in cohort | Weekly KPI reports per tenant, action audit logs, merchant outcome summaries |
| **G3 — Paid Beta Validation** | Confirm commercial viability | 10+ paying stores, 30-day logo retention >= 80%, clear willingness to pay at target tier | Stripe cohort exports, churn report, interview notes from paying merchants |

If a gate is red, new feature expansion is automatically lower priority than
closing that gate.

---

## Beta Exploration Policy (Fast AI-Agent Delivery)

Exploration is required in beta. It is not a free-for-all.

### Work Allocation Rule

- **60%**: reliability/trust/onboarding foundations for current gates
- **30%**: improvements to the validated value loop
- **10%**: exploratory features for beta discovery

If G0 or G1 is not green, exploration allocation drops to 0% until restored.

### Exploration Entry Criteria

Every exploratory feature must include:

1. A written hypothesis (`If we add X for segment Y, metric Z improves by N%`)
2. A single primary metric and a time window (usually 1-2 weeks)
3. Feature flag or explicit rollout guard (subset of beta tenants)
4. A rollback/disable path that does not require schema surgery
5. No violation of security invariants from [09](./09-security-and-access.md)

### Exploration Exit Outcomes

At review time each experiment is marked:

- **Adopt**: metric moved meaningfully and user feedback is positive
- **Iterate**: signal is mixed, one more bounded iteration approved
- **Kill**: no signal or negative signal; remove from near-term roadmap

---

## AI-Agent Work Packet Standard

When assigning work to an AI coding agent, use this template:

```md
Title:
Gate:
Hypothesis:
Primary metric:
Affected docs:
Safety constraints:
Acceptance tests:
Rollback plan:
```

No work packet, no implementation.

---

## Security and Compliance Invariants (Always On)

These do not become optional during beta experiments:

- No agent-level `exec`/`shell`/`fs_write` in production tenant configs
- Per-tenant isolation remains mandatory (one tenant, one container, one state dir)
- OAuth callback authenticity checks and CSRF checks stay enforced
- Scope minimization remains in effect; write scopes require explicit product decision
- Data deletion path on uninstall must continue to work for every tenant

Authoritative references:
- [09 — Security, Access, and Trust Model](./09-security-and-access.md)
- [10 — Shopify Integration Requirements](./10-shopify-app-requirements.md)

---

## Weekly Operating Cadence

### Monday
- Review gate status (G0-G3)
- Select work packets for the week
- Define beta experiment cohort and success thresholds

### Midweek
- Check leading metrics (onboarding, sync health, alert delivery, approvals)
- Roll back failing experiments quickly

### Friday
- Record outcomes: adopt/iterate/kill decisions
- Update roadmap priorities in [05](./05-full-product-vision.md)
- Update deployment/compliance tasks in [08](./08-production-deployment.md) and [10](./10-shopify-app-requirements.md)

---

## Core Scoreboard

Track these every week:

1. Onboarding completion rate
2. Median time-to-first-value
3. Provisioning success rate
4. Snapshot freshness compliance
5. Alert delivery success rate
6. Weekly active beta stores
7. Action approval rate
8. Paid conversion rate
9. 30-day retention

These metrics drive priority decisions more than feature requests.

---

## How This Document Connects to Others

- Product direction: [05 — Full Product Vision](./05-full-product-vision.md)
- Delivery mechanics: [08 — Production Deployment](./08-production-deployment.md)
- Security guardrails: [09 — Security and Access](./09-security-and-access.md)
- Platform compliance: [10 — Shopify Requirements](./10-shopify-app-requirements.md)
- Integration constraints: [11 — Integration Strategy](./11-integration-strategy.md)

Use this document as the weekly execution layer above those strategy docs.
