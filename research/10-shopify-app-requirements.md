# Shopify Integration Requirements & Platform Compliance

*Technical and platform compliance requirements for the Shopify AI Assistant.*
*This document originally assumed a clean direct-install SaaS path with no*
*Shopify review for unrelated merchants. The 2026 Partner/Dev Dashboard reality*
*check below narrows that assumption: internal QA and constrained custom paths*
*still exist, but broader unrelated-merchant installs likely require a public*
*distribution app and Shopify review.*

Sources:
- https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
- https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices

---

## Decision: Website-First SaaS, With Shopify Distribution As A Separate Constraint

> **"Shopify app" and "listed on the Shopify App Store" are different things.**
> But as of the 2026 dashboard model, "not broadly listed" does not necessarily
> mean "no review required" for unrelated merchants.

We are building a Shopify app (OAuth integration, API access). The product goal
is still a website-first SaaS, not a Shopify-App-Store-first business. That
remains a deliberate choice. What changed is the operational constraint:
Shopify's public distribution path may still require review even when visibility
is limited and installs are driven by direct links from our own site.

| | Website-first SaaS intent | Public App Store path |
|---|---|---|
| Billing | Stripe or any external processor | Depends on distribution/listing path |
| Revenue share | 0% | ~15–20% to Shopify |
| App review | Not needed for internal/dev-store testing; may still be required for unrelated merchants | Required |
| Iteration speed | Fast for internal and constrained pilots | Gated by review/submission cycles |
| Pricing control | Full (annual plans, custom deals) | Constrained by Billing API |
| Discovery | Own channels (SEO, content, outreach) | Shopify App Store search |

**Why the website-first posture still makes sense for our product:** A premium
AI assistant at $99–299/month is better sold through targeted outreach and
content than App Store browsing. The economics of forfeiting 15–20% on that
price point are hard to justify unless App Store organic traffic demonstrably
exceeds your own channel volume.

The important correction is that Shopify's distribution controls may still force
review before unrelated merchants can install, even if our acquisition funnel
starts on our own site. Treat Shopify review as a platform/distribution
constraint, not as proof that the company should become App-Store-led.

The App Store path is documented in [§9](#9-future-app-store-listing-deferred)
for reference if we ever revisit a fully listed App Store strategy.

### 2026 distribution reality check

The newer Dev Dashboard / Partner Dashboard model makes the boundary sharper
than earlier assumptions:

- `Public distribution` is the path for apps intended for many unrelated
  merchants.
- `Limited visibility` still means an App Store listing with listing content and
  review obligations; it only reduces discoverability.
- `Custom distribution` is documented for one store, multiple stores in the
  same Plus organization, or transfer-disabled development stores. It is not a
  general "private public beta" path for many unrelated merchants.
- Dev Dashboard development stores are still the canonical low-friction path for
  internal QA and pre-review testing.

Practical consequence for this repo:

- "Direct-install SaaS" remains the desired product posture.
- But if Shopify requires public distribution for unrelated-merchant installs,
  then multi-store beta and "no App Store review yet" may no longer coexist as
  cleanly as earlier planning assumed.
- This must be treated as a product/distribution strategy decision, not just an
  implementation detail in the onboarding host.

### Constrained pilot fallback: merchant-created custom app

For a tiny, high-touch pilot, there is still a fallback lane that does not
depend on our public app identity: the merchant creates an app in their own
Shopify organization for their own store, installs it there, and shares the
resulting credentials with us through an operator-managed secure channel.

This is explicitly **not** the mainline product flow. It is useful only for:

- founder dogfooding when the normal install path is blocked
- technical design partners willing to follow setup instructions
- one-off constrained pilots where speed matters more than polish

It is **not** acceptable as the long-term onboarding shape because it is
support-heavy, easy to misconfigure, and does not scale to a broader beta.

#### Operator procedure

1. Ask the merchant to create an app in Shopify Dev Dashboard for **their own
   store**.
2. Configure the required Admin API scopes only:
   - `read_orders`
   - `read_products`
   - `read_inventory`
   - add `read_customers` only if the pilot truly needs it
3. Have the merchant install the app to that same store.
4. Collect securely:
   - store domain (`<store>.myshopify.com`)
   - client ID
   - client secret
5. Exchange those credentials server-side using Shopify's client credentials
   grant for apps developed by the same organization and installed in stores it
   owns.
6. Store the resulting access token as tenant secret material and provision the
   tenant through the normal hosted path.
7. Refresh the token on the cadence required by Shopify for this grant type.

#### Why this works

Shopify's current client-credentials flow is documented for apps developed by
your own organization and installed in stores that your organization owns. That
fits a merchant-created custom app for the merchant's own store, but it does
not generalize to unrelated-merchant self-serve installs.

Operational rules:

- never ask the merchant to paste credentials into the public onboarding form
- never treat this as evidence that the broad beta distribution problem is
  solved
- always keep this lane manual/operator-mediated so misconfiguration is caught
  before provisioning

Reference doc:
- https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant

---

## 1. What Applies to Us (Our Product Type)

Our app reads Shopify store data and delivers insights via external channels
(Telegram, Discord, etc.). It does **not** modify storefronts, process payments,
customise checkout, or act as a sales channel. This narrows applicable rules
substantially.

### Requirements that apply regardless of distribution method

| Requirement | Our Current Design | Status |
|---|---|---|
| Use GraphQL Admin API | `client.ts` uses GraphQL | ✅ Already compliant |
| Valid TLS/SSL certificate | Required for any public endpoint | Infrastructure task |
| Minimal access scopes | 4 standard read scopes (see §4) | ✅ Already minimal |
| HMAC validation on OAuth callback | Verifies request is genuinely from Shopify | ✅ Implemented in onboarding server |
| CSRF state token in OAuth URL | Prevents cross-site request forgery | ✅ Implemented in onboarding server |
| Merchant can disconnect the app | Self-serve, no support ticket needed | Needs UI (see §5) |
| Privacy policy | Required when handling customer/order data | Needed before public launch |
| app/uninstalled webhook | Stop agent + delete data on uninstall | Designed in 08 §3 |

### Not applicable to our product type

These categories have detailed requirements that do not apply to an AI assistant
that reads data and delivers insights externally:

- Theme app extensions — only for apps that modify storefronts
- Checkout customisation — only for checkout UI extensions
- Payment processing — we're not a payment gateway
- Purchase option / subscriptions (Shopify's commerce feature) — not applicable
- Sales channel apps — we're not listing merchant products externally
- Post-purchase upsells — we're not adding items to orders
- NFT/blockchain — not applicable

---

## 2. Billing: Stripe (No Shopify Revenue Share)

We bill merchants directly via Stripe or equivalent. Shopify has no involvement
in our billing, and we owe them no revenue share.

### What this enables

- Full pricing flexibility: monthly, annual, usage-based, custom enterprise deals
- Standard SaaS trial logic (7-day, 14-day, credit card required or not)
- Immediate charge capture — no confirm-URL redirect to Shopify admin
- Dunning, invoices, receipts, MRR tracking — all native to Stripe
- Customer portal for self-serve plan changes and billing management

### The Stripe subscription flow

```
Merchant completes OAuth on your website
→ Redirect to /checkout?session=...  (Stripe Checkout)
→ Merchant enters payment details
→ Stripe webhook confirms subscription active
→ Provisioning service spins up agent container
→ Welcome message sent via chosen channel
```

Or for a free trial model:
```
Merchant completes OAuth
→ Trial starts immediately (no card yet)
→ On day 7: email prompts card entry (Stripe Billing portal link)
→ Trial end: if no card, agent paused; if card, subscription active
```

### What to build in the onboarding web app

```
POST /billing/subscribe       → Creates Stripe Checkout session, redirects
GET  /billing/success         → Stripe redirects here after payment; triggers provisioning
GET  /billing/manage          → Stripe Customer Portal link (self-serve upgrades/cancels)
POST /billing/webhook         → Receives Stripe events (subscription.deleted, etc.)
```

When a Stripe `customer.subscription.deleted` event fires, mirror the same
cleanup as `app/uninstalled`: stop the agent container, retain data per retention
policy, email the merchant.

---

## 3. OAuth & Installation Flow

Our OAuth design (from [08 §1](./08-production-deployment.md#1-onboarding-web-app))
now has the critical callback and launch-entry protections in place. The most
important implemented items are:

### Implemented: CSRF state token

The `state` parameter prevents an attacker from tricking a merchant into
authorising your app for a different store.

```typescript
// In GET /connect/shopify?shop=...
const state = crypto.randomBytes(16).toString('hex');
req.session.oauthState = state;

const authUrl = `https://${shop}.myshopify.com/admin/oauth/authorize`
  + `?client_id=${CLIENT_ID}`
  + `&scope=read_orders,read_products,read_inventory,read_customers`
  + `&redirect_uri=${CALLBACK_URL}`
  + `&state=${state}`
  + `&grant_options[]=offline`;

res.redirect(authUrl);

// In GET /callback
if (req.query.state !== req.session.oauthState) {
  return res.status(403).send('State mismatch — possible CSRF attack');
}
```

### Implemented: HMAC validation

Verify the callback is genuinely from Shopify before exchanging the code.
See [09 §7](./09-security-and-access.md#7-hooks-and-prompt-injection) for the
same HMAC pattern used for webhook signature verification.

```typescript
// In GET /callback — validate before anything else
function validateShopifyHmac(query: Record<string, string>, secret: string): boolean {
  const { hmac, ...rest } = query;
  const message = Object.keys(rest).sort()
    .map(k => `${k}=${rest[k]}`).join('&');
  const digest = crypto.createHmac('sha256', secret).update(message).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
}

if (!validateShopifyHmac(req.query, CLIENT_SECRET)) {
  return res.status(401).send('Invalid HMAC');
}
```

The same HMAC verification pattern should also be applied to Shopify-signed
launch parameters on the post-install entry path before consuming `shop` from
`/onboard?shop=...&timestamp=...&hmac=...`.

### Full OAuth checklist

```
[x] Generate random state token, store in server-side session
[x] Include state= in OAuth URL
[x] On callback: verify state matches session value (CSRF check)
[x] On callback: validate hmac parameter before exchanging code (HMAC check)
[ ] Exchange code for access token immediately
[ ] Redirect to app dashboard after successful exchange
[ ] Store token encrypted per-tenant (see 09 §1)
[ ] On reinstall: full OAuth again even if merchant previously installed
```

---

## 4. Access Scopes: Our Request Is Already Minimal

Our current scope set:
```
read_orders, read_products, read_inventory, read_customers
```

This remains a read-first scope set, but two important caveats now matter:

- `read_all_orders` is still outside the current set and requires an explicit
  Shopify access request before it works beyond the default recent-order window.
- `read_customers` is not enough by itself for broad non-development-store
  customer-data access. Protected customer data remains gated by Shopify's
  protected-customer-data requirements and approval path.

Practical repo implication:

- for the current owner-store app identity, do not assume we can expand into
  `read_all_orders` or broader customer-data use just by toggling another scope
  in the UI
- treat those expansions as part of a later app-identity / distribution
  transition, not as a same-day owner-runtime change

When we add capabilities that require writes (e.g., AI-generated product
descriptions, draft order creation), add only the specific write scopes needed
and document the justification. See [09 §10](./09-security-and-access.md#10-shopify-api-scope-minimization)
for the full scope minimization rationale.

---

## 5. Merchant Dashboard (Required for Usability)

The Telegram/Discord bot alone is not a sufficient merchant interface. Merchants
need a web-based dashboard to:

- View connection status and last sync time
- Configure settings (timezone, alert thresholds, delivery channel)
- Disconnect the app themselves (no support ticket)
- Manage billing (Stripe Customer Portal link)

Minimum viable merchant dashboard:

```
/dashboard          → Connection status, store info, last sync, current plan
/settings           → Timezone, delivery channel, alert thresholds
/billing/manage     → Stripe Customer Portal (upgrade, downgrade, cancel, invoices)
/disconnect         → Revoke OAuth token, stop agent, confirm data deletion
```

The `/disconnect` flow is important both for trust and for any future App Store
listing. Merchants should never need to contact support to disconnect.

---

## 6. Privacy Policy and Data Handling

Required before any public-facing launch (beta or otherwise), since we handle
orders containing customer names, addresses, and emails.

The policy must cover:

- **Data accessed**: orders, products, inventory, customer records (via Shopify Admin API)
- **Data stored**: snapshots stored per-tenant on our servers (see [09 §6](./09-security-and-access.md#6-the-multi-tenancy-gap))
- **Data use**: AI inference for briefings, query responses, alert evaluation
- **Retention**: how long data is kept after uninstall or subscription cancellation
- **Deletion**: merchants can request deletion; uninstall triggers automatic cleanup
- **GDPR**: applies to any merchant with EU customers — we process their customers' personal data as a data processor

Draft this before beta launch. It can be a single-page document initially.

---

## 7. Technical Compliance

### GraphQL Admin API

Our `client.ts` uses GraphQL for all Shopify API calls. ✅

This is the right approach regardless of App Store intentions — GraphQL is
more efficient (request only what you need), better maintained by Shopify,
and future-proof as REST is gradually deprecated.

### API Version Policy

Shopify releases a new API version quarterly and deprecates old ones with
90 days notice. Pin `client.ts` to a recent stable version and review
quarterly.

Check current stable version: `https://shopify.dev/docs/api/usage/versioning`

### Webhook Reliability Pattern (Recommended)

For production robustness, webhook handling should be:

1. Idempotent (safe on duplicate deliveries)
2. Retry-tolerant (at-least-once semantics)
3. Backed by periodic reconciliation syncs against Shopify source-of-truth
4. Backed by publicly reachable HTTPS ingress (not tailnet-only endpoints)
5. Verified with app client secret (`shpss_...`) for webhook HMAC validation

This aligns with Shopify webhook delivery expectations and prevents silent data drift.

### Platform-Layer Reliability Requirements

Even though this document is Shopify-specific, onboarding/billing/install
operations should run on shared platform layers (used by all verticals):

1. Durable workflow execution for OAuth success, billing activation, and
   offboarding cleanup.
2. Idempotent state transitions persisted in a control-plane database.
3. Trace IDs and audit events linked across callback -> billing -> provisioning.
4. Replay tooling for failed onboarding or uninstall flows.

### TLS/SSL

All public endpoints (onboarding web app, OAuth callback, Stripe webhook
receiver, merchant dashboard) require valid TLS certificates. Handled
automatically by Railway, Fly.io, and most cloud platforms.

### Performance Impact on Merchant Stores

The Lighthouse performance requirement (don't degrade by more than 10 points)
applies only to apps that inject code into storefronts. Our app does not
touch the merchant storefront. Not applicable.

---

## 8. Operational Checklist (Direct-Install SaaS)

Everything needed before the first merchant is onboarded:

This checklist maps directly to execution gates in
[12 — Execution Gates, Beta Learning Loop, and AI-Agent Delivery Model](./12-execution-gates-beta-learning-ai-agents.md):
- **G0 (Trust Foundation):** OAuth CSRF/HMAC, uninstall cleanup, privacy/legal baseline
- **G1 (Onboarding Reliability):** dashboard status/settings/disconnect + stable provisioning path

```
Technical
[x] GraphQL Admin API in client.ts
[x] Minimal scope set (4 read scopes)
[x] OAuth flow designed (08 §1)
[x] CSRF state token in OAuth flow
[x] HMAC validation on callback
[ ] TLS/SSL on all public endpoints
[ ] app/uninstalled webhook (stop agent + data cleanup)
[ ] Stripe billing integration (subscribe, manage, webhook)
[ ] Durable workflow for callback -> billing -> provisioning path
[ ] Control-plane state log for install/offboard lifecycle
[ ] Trace IDs across OAuth, billing, and provisioning operations
[ ] Replay tooling for failed onboarding/uninstall runs

Merchant experience
[ ] /dashboard — connection status, store info, last sync
[ ] /settings — timezone, delivery channel, alert thresholds
[ ] /disconnect — self-serve revoke with confirmation
[ ] /billing/manage — Stripe Customer Portal link

Legal & trust
[ ] Privacy policy live at /privacy
[ ] Terms of service live at /terms
[ ] Data deletion flow on uninstall
[ ] GDPR processor agreement (if targeting EU merchants)
```

---

## 9. Future: App Store Listing (Deferred)

This section documents what would be needed if we ever decide the App Store
discovery benefit outweighs the revenue share cost. The decision trigger:
when organic App Store traffic would materially exceed our own channel
acquisition, and the addressable market there justifies the overhead.

### What changes vs. direct install

1. **Billing**: Replace Stripe with Shopify's `AppSubscription` GraphQL API.
   All charges go through Shopify; they pay you monthly minus ~15–20%.

2. **Billing flow**: After OAuth, create a subscription charge and redirect
   merchant to Shopify's `confirmationUrl` for approval. On approval,
   Shopify calls your `returnUrl`.

3. **App Review**: Submit to Shopify's review team. Provide test credentials,
   a screencast (2–3 min, English), and a demo store. Review cycles take
   days to weeks.

4. **Merchant disconnect from Shopify admin**: Merchants can uninstall directly
   from their Shopify admin — your `app/uninstalled` webhook handles cleanup.
   Your own disconnect UI still needed for data deletion confirmation.

### App Store listing requirements summary

- App name: start with brand name, ≤30 characters
- No pricing in images, logos, or description text
- No unsubstantiated stats or marketing superlatives ("the best", "the only")
- Privacy policy URL in listing
- App icon: 1200×1200px, no text, no Shopify trademarks
- Screenshots: 3–6 at 1600×900px
- Screencast: 2–3 min, English or English subtitles
- Demo store with app installed and test credentials provided

### App Store compliance additions

```
[ ] Shopify Billing API (AppSubscription GraphQL mutation)
[ ] Merchant plan upgrade/downgrade without reinstall
[ ] App icon (1200×1200px, compliant)
[ ] Screenshots (3–6, 1600×900px)
[ ] Screencast (2–3 min, English)
[ ] Demo store + test credentials
[ ] App Store listing text (no superlatives, no pricing in images)
[ ] Shopify Partner Dashboard: emergency developer contact set
```

---

## 10. Integration with Other Research Docs

| Topic | This Doc | Related Doc |
|---|---|---|
| OAuth flow implementation | §3 (code + checklist) | [08 §1](./08-production-deployment.md#1-onboarding-web-app) |
| HMAC validation | §3 | [09 §7](./09-security-and-access.md#7-hooks-and-prompt-injection) |
| Token storage (encrypted) | §3 | [09 §1](./09-security-and-access.md#1-the-agents-access-to-secrets) |
| app/uninstalled webhook | §8, §9 | [08 §3](./08-production-deployment.md#3-token-refresh--rotation-handling) |
| Access scopes (minimal) | §4 | [09 §10](./09-security-and-access.md#10-shopify-api-scope-minimization) |
| Per-tenant data isolation | §6 (privacy) | [09 §6](./09-security-and-access.md#6-the-multi-tenancy-gap) |
| Durable onboarding/offboarding workflows | §7, §8 | [07 §Layer 5](./07-technical-architecture.md#layer-5-platform-control-plane-cross-vertical), [08 §Platform Baseline](./08-production-deployment.md#platform-baseline-for-multi-vertical-scale) |
| App Store vs. direct install | §intro, §9 | [08 — Production Deployment](./08-production-deployment.md) |
