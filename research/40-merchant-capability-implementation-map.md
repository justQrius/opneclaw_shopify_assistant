# Merchant Capability Map: Needs, Reality, and Implementation

Date: 2026-04-03

Correction note (2026-04-07):
The implementation method recommendations in this document remain generally
valid, but the default has shifted: where this document recommends "custom
build" for an operator capability, the current direction (research/51) is to
use system prompt instructions + native runtime skills + official MCP servers
instead of custom TypeScript. The Shopify Admin plugin remains the one justified
deep custom integration. Dual-runtime parity (referenced in related docs 35 and
38) has been deferred indefinitely per D030.

## Purpose

This document consolidates:
1. **What merchants actually need** — Peace of mind, time savings, superpowers
2. **What's working in production** — Real results from the industry
3. **How to implement each capability** — Plugin, skill, MCP server, CLI tool, or custom build

---

## Executive Summary

### The Gap

| Vision Promise | Current Reality |
|----------------|-----------------|
| "Handles the routine" | ❌ No write actions — can't refund, edit, reorder |
| "Coordinates tools" | ❌ Single system — Shopify only |
| "Flags the important" | ⚠️ Passive alerts — no action |
| "Knows the store" | ✅ Good store data access |
| "Always reachable" | ✅ Telegram/Discord/Slack work |
| "Feels alive" | ❌ Query tool, not partner |

### The Fix

1. **Ship write-path authority** — Refunds, reorders, responses with approval gates
2. **Multi-system orchestration** — Stripe, Klaviyo, ads, accounting
3. **Proactive action** — Not just alerting, but drafting and executing
4. **Merchant experience** — From "check dashboard" to "AI tells me what matters"

---

## Capability Map: Merchant Needs + Implementation

### Category 1: Peace of Mind (Sleep Well at Night)

| Merchant Need | What AI Delivers | Implementation Method | Status | Priority |
|---------------|------------------|----------------------|--------|----------|
| **"Did anything go wrong?"** | Proactive monitoring, anomaly detection, priority inbox | OpenClaw `cron` skill + custom logic | 🔴 Gap: Need anomaly detection | P1 |
| **"Am I making money?"** | True P&L after fees, costs, returns | Custom plugin (Shopify fees + payment processor API) | 🔴 Gap: Need financial integration | P1 |
| **"Are there fires?"** | Immediate alerts for failures, unhappy customers, fraud | OpenClaw built-in alerts + sentiment detection | ⚠️ Partial: Have inventory alerts | P1 |
| **"Is my store secure?"** | Fraud detection, chargeback management, security monitoring | Stripe MCP (disputes) + custom fraud rules | 🔴 Gap: Need Stripe + fraud detection | P2 |
| **"What did I forget?"** | Task management, deadline tracking, follow-up reminders | OpenClaw `memory` skill + custom task plugin | 🔴 Gap: Need task tracking | P2 |

### Category 2: Time Savings (Hours → Minutes)

| Merchant Need | What AI Delivers | Implementation Method | Status | Priority |
|---------------|------------------|----------------------|--------|----------|
| **Customer emails** | 80% handled automatically, drafts for complex cases | Gorgias MCP (when available) OR custom Shopify support plugin | 🔴 Gap: Need write path + support integration | P1 |
| **"Where's my order?"** | Instant order status responses | Shopify plugin (already have) + response automation | ⚠️ Partial: Can query, can't auto-respond | P1 |
| **Returns/refunds** | Draft return labels, request approval for refunds | Shopify Admin API (write) + approval flow | 🔴 Gap: Need write path | P1 |
| **Inventory management** | Forecasting, reorder alerts, PO drafts | Shopify inventory API + forecasting model + email/portal | 🔴 Gap: Need forecasting + supplier integration | P2 |
| **Financial admin** | Categorization, tax-ready reports, P&L | QuickBooks MCP (when available) OR custom plugin | 🔴 Gap: Need accounting integration | P2 |
| **Reporting** | Natural language queries, instant answers | Shopify plugin (already have) + enhanced query routing | ✅ Working: Can query metrics | Enhance |
| **Order processing** | Batch operations, smart rules, one-click workflows | Shopify Admin API (write) + batch processing | 🔴 Gap: Need write path | P2 |

### Category 3: Superpowers (Do More Than One Person Could)

| Merchant Need | What AI Delivers | Implementation Method | Status | Priority |
|---------------|------------------|----------------------|--------|----------|
| **Be everywhere at once** | Multi-system monitoring, cross-platform alerts | Unified alerting across Shopify + Stripe + Klaviyo + ads | 🔴 Gap: Need multi-system integration | P2 |
| **See invisible patterns** | Trend detection, correlation analysis, opportunity ID | Analytics model + OpenClaw `memory` for patterns | 🔴 Gap: Need analytics model | P3 |
| **Predict problems** | Demand forecasting, stockout prediction, risk ID | Forecasting model + proactive alerting | 🔴 Gap: Need forecasting | P2 |
| **Understand customers** | Segmentation, LTV analysis, churn prediction | Shopify customer API + analytics model | 🔴 Gap: Need customer analytics | P3 |
| **Compete on insights** | Competitor monitoring, market analysis, positioning | agent-browser CLI wrapper + web research (WP-038) | ✅ Working: Have web research | Enhance |
| **Act at scale** | Multi-campaign management, A/B testing, optimization | Meta Ads API + Google Ads API (MCP when available) | 🔴 Gap: Need ad platform integration | P3 |

---

## Morning Briefing: Complete Implementation

### What the Merchant Sees

```
Good morning! Here's your overnight summary:

📦 23 orders (↑18% vs last Tuesday)
💰 $4,821 revenue
🏆 Best seller: Vintage Logo Hoodie (8 units)

⚠️ ATTENTION:
• Blue Cap - Large is at 3 units (below threshold)
• Payment gateway had 2 failed retries overnight
• Customer Sarah left a 1-star review

📊 You're on track for $25k weekly goal (73%)

💼 Today's focus:
• Approve restock order (I drafted it)
• Review Facebook ad (ROAS 0.52, I recommend pausing)
• 3 customer emails need your input

Anything you want to dig into?
```

### Implementation Breakdown

| Component | Method | Status |
|-----------|--------|--------|
| Order count, revenue, trends | Shopify GraphQL API | ✅ Have |
| Best seller identification | Shopify plugin query | ✅ Have |
| Low stock alert | Shopify inventory + threshold check | ✅ Have |
| Payment gateway errors | Shopify webhooks + error monitoring | 🔴 Need |
| Review sentiment | Shopify reviews API + sentiment | 🔴 Need |
| Goal tracking | Shopify metrics + goal config | ⚠️ Partial |
| Restock order draft | Shopify inventory + supplier integration + email | 🔴 Need write path |
| Ad ROAS alert | Meta Ads API + threshold check | 🔴 Need |
| Customer email triage | Gorgias/Tidio API + AI response | 🔴 Need |

---

## Customer Support: Complete Implementation

### What Merchants Need

| Query Type | Volume | Current State | Target State |
|------------|--------|---------------|--------------|
| "Where's my order?" | ~60% | ⚠️ Can query, manual response | Auto-response |
| "Can I return this?" | ~15% | 🔴 Manual | Draft return + approval |
| "Change my address" | ~5% | 🔴 Manual | Auto-draft + approval |
| "This is damaged" | ~10% | 🔴 Manual | AI response + refund draft |
| Complex complaint | ~10% | 🔴 Manual | AI draft for merchant edit |

### Implementation Map

| Capability | Implementation | Priority |
|------------|----------------|----------|
| Order status auto-response | Shopify query + Telegram response (already have data) | P1 - Easy |
| Return label generation | Shopify Admin API (write) + return portal OR ShipStation API | P1 - Need write path |
| Refund processing | Shopify Admin API (write) + approval gate | P1 - Need write path |
| Response drafting | OpenClaw `memory` + response templates + AI generation | P1 - Need templates |
| Complex complaint handling | AI draft → merchant edit → send | P2 |
| VIP customer identification | Shopify customer API + LTV calculation | P3 |

### Integration Method

| Platform | Method | Availability |
|----------|--------|--------------|
| **Gorgias** | MCP server (official) OR custom API plugin | 🔴 No official MCP, need custom |
| **Tidio** | Custom API plugin | 🔴 Need custom |
| **Shopify native** | Shopify Admin API (read + write) | ✅ Have read, need write |
| **Zendesk** | MCP server (community) OR custom | ⚠️ Community MCP exists |

---

## Financial Clarity: Complete Implementation

### What Merchants Need

| Insight | Current State | Target State |
|---------|---------------|--------------|
| True P&L | 🔴 Manual spreadsheet | Automatic, real-time |
| Profit by product | 🔴 Unknown | Clear ranking |
| Fee tracking | 🔴 Unknown | Itemized breakdown |
| Tax-ready reports | 🔴 End-of-year scramble | Quarterly, auto-generated |
| Cash flow projection | 🔴 Guesswork | AI forecast |

### Implementation Map

| Capability | Implementation | Priority |
|------------|----------------|----------|
| Revenue tracking | Shopify GraphQL (already have) | ✅ |
| Shopify fees | Shopify API (need order transactions endpoint) | P1 |
| Payment processing fees | Stripe API (need integration) | P1 |
| App subscription costs | Shopify API OR manual config | P2 |
| COGS tracking | Custom inventory model | P2 |
| Return/refund impact | Shopify API (need write path for refunds) | P1 |
| P&L generation | Aggregation + formatting | P1 |
| Tax categorization | Rules + QuickBooks MCP (when available) | P2 |

### Integration Method

| System | Method | Availability |
|--------|--------|--------------|
| **Stripe** | Official MCP server (`stripe`, `stripe-remote`) | ✅ Available |
| **PayPal** | Official MCP server | ✅ Available |
| **QuickBooks** | Custom API plugin (no official MCP) | 🔴 Need custom |
| **Xero** | Custom API plugin (no official MCP) | 🔴 Need custom |
| **Shopify fees** | Shopify Admin API | ✅ Available |

---

## Inventory & Supplier Management: Complete Implementation

### What Merchants Need

| Need | Current State | Target State |
|------|---------------|--------------|
| Low stock alerts | ✅ Working | Enhanced with velocity |
| Reorder timing | 🔴 Manual tracking | AI forecast |
| Supplier coordination | 🔴 Email/notes | AI-drafted POs |
| Shipment tracking | 🔴 Manual check | Proactive alerts |
| Multi-supplier | 🔴 Spreadsheet | AI management |

### Implementation Map

| Capability | Implementation | Priority |
|------------|----------------|----------|
| Inventory levels | Shopify API (already have) | ✅ |
| Sales velocity calculation | Custom model from order data | P1 |
| Reorder prediction | Forecasting model | P2 |
| PO draft generation | Email integration + template | P2 |
| Supplier performance tracking | Custom tracking + memory | P3 |
| Shipment tracking | ShipStation API OR EasyPost API | P2 |
| Multi-location inventory | Shopify inventory API (multi-location) | P3 |

### Integration Method

| System | Method | Availability |
|--------|--------|--------------|
| **Shopify inventory** | Shopify Admin API | ✅ Have read, need write for adjustments |
| **ShipStation** | Custom API plugin (no MCP) | 🔴 Need custom |
| **EasyPost** | Custom API plugin (no MCP) | 🔴 Need custom |
| **Shippo** | Custom API plugin (no MCP) | 🔴 Need custom |
| **Supplier email** | OpenClaw email skill + templates | ⚠️ Need email integration |
| **Supplier portal** | agent-browser CLI wrapper | ⚠️ Complex but possible |

---

## Marketing & Ads: Complete Implementation

### What Merchants Need

| Need | Current State | Target State |
|------|---------------|--------------|
| Ad performance | 🔴 Manual login | AI monitoring |
| ROAS alerts | 🔴 Manual check | Proactive alert |
| Budget optimization | 🔴 Guesswork | AI recommendations |
| Campaign management | 🔴 Manual | Draft + approve |

### Implementation Map

| Capability | Implementation | Priority |
|------------|----------------|----------|
| Meta Ads monitoring | Meta Marketing API | P2 |
| Google Ads monitoring | Google Ads API | P2 |
| TikTok Ads monitoring | TikTok Marketing API | P3 |
| ROAS threshold alerts | Threshold check + OpenClaw messaging | P2 |
| Budget reallocation drafts | API write + approval gate | P3 |
| Competitor ad monitoring | agent-browser web research | ✅ Have |

### Integration Method

| System | Method | Availability |
|--------|--------|--------------|
| **Meta Ads** | Custom API plugin (no official MCP) | 🔴 Need custom |
| **Google Ads** | Custom API plugin (no official MCP) | 🔴 Need custom |
| **TikTok Ads** | Custom API plugin (no MCP) | 🔴 Need custom |
| **Klaviyo** | Custom API plugin (no official MCP) | 🔴 Need custom |

---

## Customer Intelligence: Complete Implementation

### What Merchants Need

| Need | Current State | Target State |
|------|---------------|--------------|
| VIP identification | 🔴 Manual scanning | AI ranking |
| Segmentation | 🔴 Manual lists | AI segments |
| LTV analysis | 🔴 Unknown | Clear metric |
| Churn prediction | 🔴 Unknown | Proactive alerts |
| Win-back campaigns | 🔴 Manual | AI suggestions |

### Implementation Map

| Capability | Implementation | Priority |
|------------|----------------|----------|
| Customer data aggregation | Shopify customer API | P1 |
| LTV calculation | Custom model from order history | P2 |
| RFM segmentation | Custom model (recency, frequency, monetary) | P2 |
| Churn prediction | ML model + proactive alert | P3 |
| Win-back suggestions | Rules + Klaviyo integration | P3 |
| Personalized recommendations | Collaborative filtering or rules | P3 |

---

## Implementation Priority Roadmap

### Phase 1: Write Path Authority (Immediate - 4 weeks)

| Capability | Method | Effort | Impact |
|------------|--------|--------|--------|
| Refund processing (with approval) | Shopify Admin API write | Medium | High |
| Order status auto-response | Telegram response + Shopify query | Low | High |
| Response drafts for complex cases | Template + AI generation | Medium | High |
| Return label generation | Shopify return API | Medium | Medium |
| Restock order drafts | Email integration | Medium | Medium |

### Phase 2: Multi-System Integration (4-8 weeks)

| Capability | Method | Effort | Impact |
|------------|--------|--------|--------|
| Stripe disputes/refunds | Official Stripe MCP | Low | High |
| Fee tracking | Shopify + Stripe data | Medium | High |
| P&L generation | Aggregation logic | Medium | High |
| Klaviyo segments | Custom API plugin | Medium | Medium |
| Inventory forecasting | Custom model | High | Medium |

### Phase 3: Advanced Intelligence (8-12 weeks)

| Capability | Method | Effort | Impact |
|------------|--------|--------|--------|
| Ad monitoring | Meta/Google API | High | Medium |
| Customer LTV | Custom model | Medium | Medium |
| Competitor tracking | Web research (have) | Low | Low |
| Supplier coordination | Email automation | Medium | Medium |
| Accounting sync | QuickBooks plugin (no MCP) | High | Medium |

---

## Official Integration Catalog

### Available Now (Use These)

| Category | System | Method | Notes |
|----------|--------|--------|-------|
| **Payments** | Stripe | Official MCP (`stripe`, `stripe-remote`) | ✅ Ready to use |
| **Payments** | PayPal | Official MCP | ✅ Ready to use |
| **Payments** | Razorpay | Official MCP | ✅ Ready to use |
| **CRM** | HubSpot | Official MCP | ✅ Ready to use |
| **Collaboration** | Slack | Official MCP | ✅ Ready to use |
| **Dev** | GitHub | Official MCP | ✅ Ready to use |
| **Dev** | Linear | Official MCP | ✅ Ready to use |
| **Project** | Monday.com | Official MCP | ✅ Ready to use |
| **Browser** | Playwright | MCP server | For web automation |
| **Browser** | agent-browser | CLI wrapper | ✅ Already implemented |

### Not Available (Build Custom)

| Category | System | Method | Priority |
|----------|--------|--------|----------|
| **E-commerce** | Shopify Admin (write) | Custom plugin (have read) | P1 |
| **Support** | Gorgias | Custom API plugin | P1 |
| **Support** | Tidio | Custom API plugin | P2 |
| **Email** | Klaviyo | Custom API plugin | P2 |
| **Accounting** | QuickBooks | Custom API plugin | P2 |
| **Accounting** | Xero | Custom API plugin | P3 |
| **Ads** | Meta Ads | Custom API plugin | P2 |
| **Ads** | Google Ads | Custom API plugin | P3 |
| **Shipping** | ShipStation | Custom API plugin | P2 |
| **Shipping** | EasyPost | Custom API plugin | P2 |

---

## Production Success Patterns

### What's Working in Production (2026)

| Pattern | Success Rate | Our Status |
|---------|--------------|------------|
| Plan-Execute-Verify architecture | 60-90% automation | 🔴 Need to implement |
| Human-in-the-loop for financial actions | Tiered approvals | 🔴 Need approval gates |
| Durable workflows with retries | Temporal-style | 🔴 Need workflow engine |
| Audit trails + cost circuit breakers | Standard in production | 🔴 Need audit logging |
| Multi-system orchestration | Klarna, Alibaba scale | 🔴 Single system only |

### Our Gap Analysis

| What We Have | What We Need |
|--------------|--------------|
| Store read queries | Write path with approval gates |
| Single system (Shopify) | Multi-system orchestration |
| Passive alerts | Proactive action drafts |
| Query response | Partner experience |
| Threat models | Shipped capabilities |

---

## Runtime Version Tracking

### Current Versions (2026-04-03)

| Runtime | Version | Key Features | Security Updates |
|---------|---------|--------------|------------------|
| **OpenClaw** | v2026.4.2 | Plugin web fetch migrated, MCP remote support | Fail-closed for dangerous-code |
| **Hermes** | v0.6.0 | Profiles, MCP server mode, Docker | `litellm` removal, CVE scanning |

### Weekly Changelog Review Process

1. Check GitHub releases for OpenClaw and Hermes
2. Review `CHANGELOG.md` for breaking changes, security fixes
3. Assess impact on current implementation
4. Document relevant changes in this file
5. Apply security-critical updates immediately

---

## Merchant Experience Transformation

### Before (Current)

```
Wake up → Check dashboard → Numbers but no meaning
→ Customer emails → Respond manually (hours)
→ Inventory check → React to stockouts
→ Ad review → Confused by ROAS
→ Work evening → Miss things → Stress → Repeat
```

### After (Target)

```
Wake up → Read morning brief (3 min)
→ Handle 3 flagged items (AI handled 80%)
→ One-click approve AI's recommendations
→ Ask "how are we doing?" → Get clear answer
→ Go to bed knowing AI is watching
```

### Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Customer support time | Hours | 15 min |
| Morning routine | 2 hours | 15 min |
| Missed issues | Frequent | Near zero |
| Time to decision | Hours | Minutes |
| Merchant anxiety | High | Low |

---

## What Success Looks Like

### Target Merchant Quote

> "I used to spend 3 hours every morning checking orders, responding to emails,
> and worrying about what I was missing. Now I spend 15 minutes with my coffee
> reading my AI's summary. It's like having a co-founder who actually enjoys
> the operational stuff and never sleeps."

### Key Capabilities Shipped

| Capability | Implementation | Merchant Impact |
|------------|----------------|-----------------|
| Morning briefing with actions | Shopify + alerting + approval gates | 2 hours → 15 min |
| Customer support automation | Shopify write + Gorgias/Tidio + AI drafts | Hours → 15 min |
| Refunds with approval gates | Shopify Admin API + approval flow | Instant resolution |
| Inventory forecasting | Order history + velocity model | Never stock out |
| Financial clarity | Stripe MCP + fee tracking | True P&L |
| Ad monitoring | Meta/Google API + thresholds | Stop wasting spend |

---

## Related Documents

- [05 — Full Product Vision](./05-full-product-vision.md)
- [11 — Integration Strategy](./11-integration-strategy.md)
- [22 — Reference Architecture](./22-reference-architecture-for-a-private-personal-assistant-platform.md)
- [35 — Composite Runtime Architecture](./35-composite-runtime-architecture-hermes-plus-infrastructure.md)
- [38 — Dual-Runtime Strategy](./38-dual-runtime-capability-matrix.md)