# Merchant Capability Map: Running the Business

Date: 2026-04-03

## Purpose

This document maps capabilities from the **merchant's perspective** — what they actually need to run their business, save time, gain peace of mind, and feel powerful.

The previous capability map (research/38) focused on integration categories. This map focuses on merchant outcomes.

---

## The Merchant's Reality

### Who We're Building For

**Primary persona:** Solo store owner or tiny team (1-3 people) running a Shopify store.

**Their reality:**
- They're doing everything: product, marketing, customer service, fulfillment, finances
- They're overwhelmed and isolated
- They don't have a CFO, marketing director, or operations manager
- They make decisions with incomplete information
- They work evenings and weekends
- They're one person trying to be an entire company

**What they want:**
- "Someone who watches my business while I sleep"
- "Someone who tells me what I'm missing"
- "Someone who handles the routine so I can think"
- "Someone who makes me feel less alone in this"

---

## Capability Map by Merchant Need

### Category 1: Peace of Mind (Sleep Well at Night)

| Need | Current State | What They Want | AI Capability |
|------|---------------|----------------|---------------|
| **"Did anything go wrong today?"** | Check dashboard obsessively, worry constantly | Wake up to a clear status: "Everything is fine" or "Here's the 1 thing that needs attention" | Proactive monitoring, anomaly detection, priority inbox |
| **"Am I making money?"** | Revenue numbers, but real profit is mystery | Know true profitability after fees, costs, returns | Fee tracking, profit calculation, cash flow visibility |
| **"Are there fires I should know about?"** | Discover problems days later | Immediate alert: "Your payment gateway failed 3 orders" or "A customer is very unhappy" | Error monitoring, sentiment detection, escalation |
| **"Is my store secure?"** | Hope nothing bad happens | Confidence that fraud, chargebacks, and security issues are being handled | Fraud detection, chargeback management, security monitoring |
| **"What did I forget?"** | Mental to-do list, dropping balls | Know that recurring tasks are tracked and reminded | Task management, deadline tracking, follow-up automation |

### Category 2: Time Savings (Hours → Minutes)

| Need | Current State | What They Want | AI Capability |
|------|---------------|----------------|---------------|
| **Customer emails** | Hours responding to "where's my order?" | AI handles 80% automatically, drafts responses for complex cases | Customer support automation, order status queries, return handling |
| **Inventory management** | Manual spreadsheet, constant "is this in stock?" | Know what to reorder before running out, automate PO drafts | Inventory forecasting, reorder alerts, supplier coordination |
| **Financial admin** | End-of-month scramble, tax anxiety | Clean records, automatic categorization, tax-ready reports | Transaction categorization, expense tracking, P&L generation |
| **Reporting** | Export data, build spreadsheets, interpret | Ask questions in plain English, get answers immediately | Natural language queries, custom reports, trend analysis |
| **Order processing** | Click through Shopify admin for every task | Batch operations, smart rules, one-click workflows | Bulk order management, smart rules, fulfillment coordination |

### Category 3: Superpowers (Do More Than One Person Could)

| Need | Current State | What They Want | AI Capability |
|------|---------------|----------------|---------------|
| **Be everywhere at once** | Can only focus on one thing at a time | Monitor marketing, operations, and customers simultaneously | Multi-system monitoring, cross-platform alerts, unified inbox |
| **See patterns invisible to me** | Gut decisions, hindsight realizations | "Your top product is trending on social, consider increasing ad spend" | Trend detection, correlation analysis, opportunity identification |
| **Predict problems before they happen** | React to problems after they occur | "Inventory will run out in 5 days based on current velocity, reorder now" | Predictive alerts, demand forecasting, risk identification |
| **Understand customers deeply** | See individual orders, no big picture | Know who VIP customers are, what segments convert, who's at risk | Customer segmentation, LTV analysis, churn prediction |
| **Compete on insights** | Guess what competitors are doing | Know competitor pricing, promotions, and positioning | Competitor monitoring, market analysis, positioning recommendations |
| **Act at scale** | Can only execute a few campaigns | Launch and optimize multiple campaigns simultaneously | Campaign management, A/B testing, performance optimization |

---

## Detailed Capability Breakdown

### Morning Briefing (Start the Day Informed)

**What merchants need:**
- "What happened while I slept?"
- "What do I need to know right now?"
- "What should I focus on today?"

**AI delivers:**
```
Good morning! Here's your overnight summary:

📦 23 orders (↑18% vs last Tuesday)
💰 $4,821 revenue
🏆 Best seller: Vintage Logo Hoodie (8 units)

⚠️ ATTENTION:
• Blue Cap - Large is at 3 units (below your threshold of 5)
• Payment gateway had 2 failed retries overnight
• Customer Sarah left a 1-star review — may need follow-up

📊 You're on track for your $25k weekly goal (73% with 3 days left)

💼 Today's focus:
• Approve the restock order I drafted for Blue Cap
• Review the Facebook ad I paused (ROAS 0.52)
• 3 customer emails need your input

Anything you want to dig into?
```

**Implementation:**
- Data: Shopify GraphQL API (already have)
- Intelligence: Trend analysis, anomaly detection
- Delivery: Telegram/Discord/Slack (already have)
- **Gap:** Need write-path actions for approvals

### Customer Support (Hours → Minutes)

**What merchants need:**
- "Where's my order?" (80% of tickets)
- "Can I return this?"
- "Can you change my shipping address?"
- "This arrived damaged"
- "I never received my order"

**AI handles automatically:**
- Order status queries (pull from Shopify, respond)
- Return requests (draft return, request approval if needed)
- Shipping issues (check tracking, escalate if stuck)
- Common questions (FAQ from store policies)

**AI drafts for merchant review:**
- Complex complaints (draft response, merchant edits/sends)
- Refund requests above threshold (draft refund, request approval)
- VIP customer issues (highlight, suggest response)

**Implementation:**
- Read path: Shopify GraphQL (already have)
- Write path: Shopify Admin API for order edits, refunds
- Support: Gorgias/Tidio integration OR native handling
- **Gap:** No write-path authority, no support integration

### Inventory & Supplier Management (Stop Running Out)

**What merchants need:**
- "What's running low?"
- "When should I reorder?"
- "How much should I order?"
- "Did the supplier shipment arrive?"

**AI provides:**
- Low stock alerts with velocity context
- Reorder recommendations based on sales velocity
- Draft purchase orders for approval
- Supplier communication tracking
- Inventory forecasting

**Example interaction:**
```
Merchant: "When will we run out of the Blue Cap - Large?"

AI: At current sales velocity (4.2 units/week), you'll be out in 
5 days. I've drafted a restock order for 50 units from your 
supplier (Pacific Headwear). 

Estimated cost: $350
Lead time: 7-10 days

Should I send this to your supplier for confirmation?
```

**Implementation:**
- Read path: Shopify inventory API (already have)
- Intelligence: Sales velocity calculation, forecasting
- Write path: Draft POs (email or supplier portal)
- **Gap:** No supplier integration, no forecasting model

### Financial Clarity (Know Your Real Profit)

**What merchants need:**
- "Am I actually making money?"
- "What are my real costs?"
- "How much for taxes?"
- "Which products are profitable?"

**AI provides:**
- True P&L after all fees (Shopify, payment processing, apps)
- Profit by product (revenue minus COGS minus fees minus returns)
- Cash flow projection
- Tax-ready reports (sales tax by state, quarterly estimates)
- Fee audit (are you overpaying for apps?)

**Example interaction:**
```
Merchant: "How did we do last month?"

AI: February P&L:

Revenue: $47,821
├─ Shopify fees: -$1,194 (2.5%)
├─ Payment processing: -$1,435 (3%)
├─ App subscriptions: -$247
├─ Returns/refunds: -$2,340
└─ COGS: -$18,900

Gross profit: $23,705 (49.6% margin)

Top performers by profit margin:
1. Vintage Hoodie — $89, 58% margin (your flagship!)
2. Premium T-Shirt — $34, 52% margin
3. Accessories bundle — $45, 48% margin

Bottom performers:
1. Basic Tee — $18, 22% margin (consider discontinuing or repricing)

Tax reminder: Q1 estimated tax payment due April 15
```

**Implementation:**
- Data: Shopify, payment processor APIs
- Integration: QuickBooks/Xero or custom calculation
- **Gap:** No financial integration, no fee tracking

### Marketing Intelligence (Stop Wasting Ad Spend)

**What merchants need:**
- "Are my ads working?"
- "Which campaigns should I pause?"
- "What should I promote?"
- "What's my ROAS?"

**AI provides:**
- Ad performance monitoring (Meta, Google, TikTok)
- ROAS alerts when campaigns underperform
- Budget reallocation recommendations
- Product promotion suggestions based on trends
- Competitor ad monitoring

**Example proactive alert:**
```
AI: ⚡ Just noticed: your Summer Collection Facebook ad has 
spent $340 today but only 2 conversions ($178 revenue). 
ROAS is 0.52. Your usual threshold is 2.0+.

Want me to pause it and reallocate budget to the Hoodie 
campaign that's running at 4.1 ROAS?

[Pause and reallocate] [Pause only] [Keep running]
```

**Implementation:**
- Integration: Meta Ads API, Google Ads API
- Write path: Pause/resume campaigns, adjust budgets
- **Gap:** No ad platform integration

### Operations Dashboard (What's Actually Happening)

**What merchants need:**
- "Is everything working?"
- "Are there errors?"
- "What needs attention?"

**AI monitors:**
- Store uptime and performance
- Payment gateway health
- Shipping carrier delays
- App failures
- Fraud attempts
- Unusual activity spikes

**Implementation:**
- Integration: Shopify webhooks, uptime monitoring
- Write path: Alert routing, escalation
- **Gap:** No monitoring integration, no alerting beyond inventory

### Customer Intelligence (Know Your Customers)

**What merchants need:**
- "Who are my best customers?"
- "Who's about to leave?"
- "What do they want?"

**AI provides:**
- VIP customer identification
- Segment analysis (new, repeat, at-risk)
- Customer lifetime value
- Purchase patterns
- Personalized recommendations
- Win-back campaign suggestions

**Example interaction:**
```
Merchant: "Who are my VIP customers?"

AI: Your top 10 customers by lifetime value:

1. Sarah M. — $2,340 over 12 orders (avg $195/order)
   - Prefers: Premium products, gift wrapping
   - Last order: 3 weeks ago (usually orders monthly)
   - Action: Consider reaching out

2. James K. — $1,890 over 8 orders
   - Prefers: New arrivals, full price
   - Last order: Yesterday
   - Action: Welcome to VIP tier?

3. Maria L. — $1,650 over 15 orders
   - Prefers: Sales, bundles
   - Last order: 2 months ago
   - Action: Win-back campaign?

Segment insights:
• Top 10% of customers = 47% of revenue
• 23 customers haven't ordered in 60+ days (win-back opportunity)
• Average LTV: $340
```

**Implementation:**
- Data: Shopify customer API
- Intelligence: LTV calculation, segmentation, RFM analysis
- **Gap:** No customer analytics, no segmentation

### Supplier & Operations (Don't Miss Reorders)

**What merchants need:**
- "When do I need to order?"
- "Is my supplier reliable?"
- "Where's my shipment?"

**AI provides:**
- Reorder timing based on velocity
- Supplier performance tracking
- Shipment tracking and delays
- Purchase order history
- Multi-supplier coordination

**Implementation:**
- Integration: Supplier emails/portals, tracking APIs
- Write path: Draft POs, send to suppliers
- **Gap:** No supplier integration

---

## Implementation Priority Matrix

### Priority 1: Peace of Mind (Immediate)

| Capability | Impact | Effort | Gap |
|------------|--------|--------|-----|
| Proactive anomaly alerts | High | Low | Just monitoring logic |
| Morning briefing with attention items | High | Low | Already have data |
| Error/failure notifications | Medium | Medium | Need monitoring integration |
| Financial dashboard | High | Medium | Need fee tracking |

### Priority 2: Time Savings (Next Quarter)

| Capability | Impact | Effort | Gap |
|------------|--------|--------|-----|
| Customer support automation | High | High | Need write path + support integration |
| Inventory forecasting | High | Medium | Need forecasting model |
| Financial categorization | Medium | Medium | Need accounting integration |
| Natural language queries | Medium | Low | Already partially working |

### Priority 3: Superpowers (Growth)

| Capability | Impact | Effort | Gap |
|------------|--------|--------|-----|
| Cross-platform monitoring | High | High | Need multiple integrations |
| Predictive alerts | High | High | Need ML models |
| Competitor intelligence | Medium | Medium | Need web monitoring |
| Customer intelligence | High | Medium | Need analytics |

---

## The Merchant Experience

### Before (Current State)

```
Merchant wakes up → Checks dashboard → Sees numbers but not meaning
→ Gets customer emails → Responds manually → Checks inventory 
→ Realizes something's low → Tries to remember supplier details 
→ Checks ads → Doesn't understand ROAS → Works evening 
→ Misses something important → Stresses → Repeats
```

### After (With AI Partner)

```
Merchant wakes up → Reads morning brief (3 min) → Knows what matters
→ Customer emails handled (AI did 80%, 3 need input) → Approves restock order (AI drafted)
→ Reviews AI's ad recommendation → One click → Done
→ Asks "how are we doing?" → Gets clear answer
→ Goes to bed knowing AI is watching
```

**Time saved:** Hours per day
**Peace of mind:** Knowing someone's watching
**Superpower:** Acting on insights they'd never see

---

## Integration Map by Merchant Need

| Merchant Need | Systems | Integration Method |
|--------------|---------|-------------------|
| Order status, inventory, products | Shopify | ✅ Already have (read) |
| Refunds, order edits | Shopify Admin API | 🔴 Need write path |
| Customer support | Shopify + Gorgias/Tidio | 🔴 Need integration |
| Payments, refunds, disputes | Stripe/PayPal | 🔴 Need Stripe MCP |
| Email marketing | Klaviyo | 🔴 Need integration |
| Ad performance | Meta/Google Ads | 🔴 Need integration |
| Accounting | QuickBooks/Xero | 🔴 Need integration |
| Shipping | ShipStation/EasyPost | 🔴 Need integration |
| Supplier coordination | Email/portal | 🔴 Need automation |

---

## What Success Looks Like

### Merchant Quote (Target Experience)

> "I used to spend 3 hours every morning checking orders, responding to emails, 
> and worrying about what I was missing. Now I spend 15 minutes with my coffee 
> reading my AI's summary. It's like having a co-founder who actually enjoys 
> the operational stuff and never sleeps."

### Metrics

| Metric | Target |
|--------|--------|
| Customer support time | 80% reduction |
| Morning routine time | 50% reduction |
| Missed issues | Near zero |
| Time to decision | Hours → minutes |
| Merchant anxiety | Measurable decrease |

---

## Related Documents

- [37 — Production Agentic Commerce Reality Check](./37-production-agentic-commerce-reality-check.md)
- [38 — Dual-Runtime Strategy and Capability Matrix](./38-dual-runtime-capability-matrix.md)
- [05 — Full Product Vision](./05-full-product-vision.md)
- [11 — Integration Strategy](./11-integration-strategy.md)