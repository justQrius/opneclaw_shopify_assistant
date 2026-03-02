# Shopify App Store Requirements & Best Practices

*Compliance analysis for the Shopify AI Assistant — evaluated against official
Shopify App Store requirements and best practices as of March 2026.*

Sources:
- https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
- https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices

---

## The Two-Tier Distribution Model

Shopify App Store requirements apply **only if you list on the App Store**. Our
phased plan (from [08 — Production Deployment](./08-production-deployment.md))
starts with direct install, which has fewer formal constraints:

| Rule | Direct Install | App Store Listing |
|---|---|---|
| Use Shopify Billing API | Not required | **Required** |
| App review by Shopify | Not required | **Required** |
| Privacy policy | Good practice | **Required** |
| UI that merchants can interact with | Strongly recommended | **Required** |
| GraphQL Admin API only | Not enforced | **Required** (since April 2025) |
| TLS/SSL certificate | Always required | Always required |
| OAuth immediately on install | Best practice | **Required** |

**The key gates:** Billing API and App Review are the two biggest changes
needed when transitioning from direct install to App Store. Plan for them from
day one even if you don't implement them immediately.

---

## 1. What Applies to Us (AI Assistant Product Type)

Our app reads Shopify store data and delivers insights via external channels
(Telegram, Discord, etc.). It does **not** modify storefronts, process payments,
customise checkout, or act as a sales channel. This narrows the requirements
substantially.

### Applicable requirements (all phases)

| Requirement | Our Current Design | Status |
|---|---|---|
| Use GraphQL Admin API | `client.ts` uses GraphQL — see [07 §2](./07-technical-architecture.md) | ✅ Already compliant |
| Valid TLS/SSL certificate | Any public deployment will need this | Infrastructure task |
| Request only necessary scopes | `read_orders,read_products,read_inventory,read_customers` — four standard read scopes | ✅ Minimal scope set |
| OAuth immediately after install | Onboarding web app handles this | ✅ Already designed |
| Merchant can see and manage the app | Onboarding web app / status page | Partially built |

### Not applicable to our product type

These categories have detailed requirements that **do not apply** to an AI
assistant that reads data and delivers insights externally:

- **Theme app extensions** — only for apps that modify storefronts
- **Checkout customisation** — only for checkout UI extensions
- **Payment processing** — we're not a payment gateway
- **Purchase option / subscriptions** — we're not building subscription commerce
- **Sales channel apps** — we're not listing merchant products externally
- **Post-purchase upsells** — we're not adding items to orders
- **NFT/blockchain** — not applicable

---

## 2. Billing: The Critical Architectural Decision

**This is the most important requirement for the SaaS business model.**

> *"Apps must use Shopify Managed Pricing or Shopify Billing API; off-platform
> billing is prohibited."* — App Store requirements

### What this means in practice

For **direct install** (our beta phase): you can charge merchants however you
like — external Stripe billing, invoices, etc. Shopify does not enforce billing
rules outside the App Store.

For **App Store listing** (production phase): ALL recurring charges to Shopify
merchants must go through Shopify's Billing API. You cannot use Stripe or any
external payment processor for the app subscription fee.

### Shopify Billing API mechanics

```
Merchant installs app
→ App creates a RecurringApplicationCharge via Billing API
→ Merchant confirms the charge in Shopify admin
→ Shopify handles the subscription billing, dunning, cancellations
→ Shopify pays you monthly via your Partner Dashboard (minus ~20% revenue share)
```

Merchants can upgrade/downgrade plans without contacting support or reinstalling —
this is a hard requirement.

### Implications for our architecture

1. **Do now (beta):** Design pricing tiers and trial logic using Stripe or
   direct invoicing. Validate willingness-to-pay and plan structure.

2. **Do before App Store listing:** Implement `RecurringApplicationCharge` or
   `AppSubscription` (GraphQL) in your onboarding web app. When a merchant
   completes OAuth, create the billing charge immediately.

3. **Revenue share:** Budget for Shopify taking ~20% of revenue for App Store
   distributed apps. Price accordingly.

4. **Free trial:** Shopify recommends a 14-day free trial for paid apps. The
   Billing API supports trial periods natively.

### Billing API GraphQL snippet

```graphql
mutation appSubscriptionCreate($name: String!, $returnUrl: URL!, $lineItems: [AppSubscriptionLineItemInput!]!) {
  appSubscriptionCreate(name: $name, returnUrl: $returnUrl, lineItems: $lineItems) {
    appSubscription {
      id
      status
    }
    confirmationUrl
    userErrors { field message }
  }
}
```

After creating the subscription, redirect the merchant to `confirmationUrl` for
their one-click approval in Shopify admin. When they approve, Shopify calls your
`returnUrl` with the subscription ID.

---

## 3. OAuth & Installation Flow Compliance

Our OAuth design (from [08 §1](./08-production-deployment.md#1-onboarding-web-app))
is already mostly compliant. Key requirements to verify:

### What Shopify requires

1. **Initiate from Shopify surface** — The install URL should originate from an
   App Store listing or a standard install link. Merchants should not have to
   manually enter their `myshopify.com` URL on a third-party site.
   - *Our design:* We ask for the shop URL on our own website. For App Store
     listing, this changes — install starts from Shopify's UI.
   - *For direct install (beta):* The shop URL form is fine.

2. **Authenticate immediately after install** — OAuth before any other steps,
   even on reinstall.
   - *Our design:* OAuth is the first step in the callback sequence. ✅

3. **Redirect to app UI after install** — After OAuth, land on the app's UI,
   not an external page.
   - *Our design:* We redirect to `/status/:tenantId`. This satisfies the
     requirement. ✅

4. **HMAC validation on callback** — Verify the `hmac` parameter to confirm
   the request is genuinely from Shopify before exchanging the code.
   - *Our design:* Documented as required in [08 §1](./08-production-deployment.md).
   - *See also:* [09 §7](./09-security-and-access.md#7-hooks-and-prompt-injection) —
     same HMAC pattern used for webhook signature verification.

5. **No pop-ups for OAuth or charge approvals** — Use redirects, not pop-ups,
   for OAuth flows. Pop-up blockers will prevent the flow from completing.
   - *Our design:* Standard redirect-based OAuth. ✅

6. **State parameter (CSRF protection)** — Include `state` in the OAuth URL
   and verify it on callback to prevent CSRF attacks.
   - This should be implemented in the onboarding web app before any beta launch.

### OAuth checklist

```
[ ] Generate random state token, store in server-side session
[ ] Include state= in OAuth URL
[ ] On callback: verify state matches session value
[ ] On callback: verify hmac parameter using HMAC-SHA256 of query params
[ ] Exchange code for access token immediately
[ ] Redirect to /status/:tenantId (app UI) after successful exchange
[ ] If App Store listing: create AppSubscription billing charge before redirect
```

---

## 4. Access Scopes: Our Request Is Already Minimal

Our current scope set:
```
read_orders, read_products, read_inventory, read_customers
```

Shopify's review pays attention to "sensitive scopes" that need justification:
- `read_all_orders` — requires explanation (we use `read_orders`, not this)
- `write_*` scopes — require explicit justification
- `read_customers` — standard, no special review needed

**Assessment:** Our four read scopes are standard. None require justification
beyond "this is what a store analytics assistant needs to read."

When we add capabilities (e.g., updating product descriptions via AI), new
`write_*` scopes will require justification in the App Store submission form.

---

## 5. UI Requirement: Every App Needs a Merchant Interface

> *"Have a user interface (UI) that merchants can interact with; all apps require
> operational UI regardless of launch method."*

Our Telegram bot is not sufficient. Merchants need a web-based UI where they can:
- See their connection status
- Configure settings (timezone, alert thresholds, delivery channel)
- Disconnect the app
- See billing/plan information

### What the onboarding web app must include

The `/connect` and `/status/:tenantId` pages described in [08 §1](./08-production-deployment.md)
are a start, but the UI must be functional post-onboarding:

```
Merchant dashboard (minimum viable):
├── /dashboard              → Connection status, store info, subscription plan
├── /settings               → Timezone, delivery channel, alert thresholds
├── /disconnect             → Revoke OAuth token, stop agent
└── /billing (App Store)    → Current plan, upgrade/downgrade, usage
```

This is also required for the "Disconnect without contacting support" rule —
merchants must be able to disconnect (revoke the app) themselves from your UI.

**Note:** For the beta, a minimal status page is acceptable. For App Store
listing, a full settings dashboard is required.

---

## 6. Required: Privacy Policy

A privacy policy is required for App Store listing and strongly recommended
for direct install (especially since we read customer and order data).

The policy must cover:
- What data we access from the store (`read_orders`, `read_products`, etc.)
- Where data is stored (our servers — per-tenant container, see [09 §6](./09-security-and-access.md#6-the-multi-tenancy-gap))
- How data is used (AI inference, briefing generation)
- Data retention and deletion policy
- Contact information for data requests

Since we handle orders (which contain customer names, addresses, emails), we
likely fall under GDPR requirements for EU merchants. The privacy policy should
address this.

---

## 7. Technical Compliance

### GraphQL Admin API (critical for App Store)

> *"As of April 1, 2025, all new public apps must use the GraphQL Admin API
> exclusively."*

Our `client.ts` already uses GraphQL for all Shopify API calls. ✅

Verify that no REST Admin API calls exist anywhere in the codebase before
submitting for App Store review.

### API Version Policy

Shopify deprecates API versions and gives 90 days notice. Apps using deprecated
APIs within 90 days of deprecation are non-compliant.

Ensure `client.ts` uses a recent stable API version (not pinned to an old year).
Check current stable version at `https://shopify.dev/docs/api/usage/versioning`.

### Performance: Lighthouse Impact

> *"Don't reduce Lighthouse performance scores by more than 10 points."*

This applies to apps that inject code into storefronts (theme app extensions,
script tags). Our app does **not** modify merchant storefronts — we read data
and deliver insights via external channels. This requirement does not apply.

### TLS/SSL

All endpoints (onboarding web app, callback URL, status API) must use valid
TLS certificates. Standard for any public web service — use Let's Encrypt or
the certificate management provided by Railway/Fly.io/AWS.

---

## 8. App Store Listing Requirements (When We List)

These are not relevant for beta but document them here for planning.

### Listing content

- **App name**: Start with brand name (e.g., "YourBrand — Shopify AI Assistant")
- **Subtitle** (100 chars): Specific merchant benefit tied to business outcome,
  not a feature list
- **App details** (500 chars): Functional description, minimal marketing language
- **Feature list**: Describe merchant value, not technical mechanics
  - Good: "Daily briefings summarize your sales, inventory, and trends each morning"
  - Bad: "Uses AI to generate reports"

### Listing content not allowed

- Stats or data claims that aren't substantiated
- Pricing in images, logos, or description text
- Reviews, testimonials, or user quotes in listing text
- "The first," "the best," "the only" type claims
- Shopify trademarks except for compatibility communication

### Visual assets required

- **App icon**: 1200×1200px (JPEG/PNG), bold colors, simple, no text, no Shopify
  trademarks, square corners with padding
- **Screenshots**: 3–6 at 1600×900px (16:9), crop browser chrome, no sensitive
  data visible, no pricing information
- **Demo store**: Link to a development store with the app installed
- **Screencast**: 2–3 minute video demonstrating onboarding and key features
  (in English or with English subtitles)
- **Test credentials**: Valid credentials that give reviewers full feature access

### Pricing display

- Use Shopify's designated pricing section only — no pricing in images or text
- Free plans: mark as "Free" under Recurring Charge to show "Free plan available"
- Display plans lowest to highest price
- List enterprise pricing in "Description of additional charges"
- Consider 14-day free trial for paid plans

---

## 9. Best Practices to Follow Now (Before App Store)

These apply regardless of whether we list on the App Store:

### OAuth flow
- State/CSRF token: generate, store, verify (prevents CSRF attacks)
- HMAC validation: verify callback authenticity before exchanging code
- No pop-ups: redirect-only OAuth flows
- OAuth on reinstall: even returning merchants must go through OAuth again

### Merchant experience
- Merchants can disconnect without contacting support (self-serve revoke)
- Pricing plan changes (when we have them) don't require reinstall
- Clear status communication: what's connected, what's happening, last sync time
- In-app help documentation

### Privacy and data
- Privacy policy live before any public launch
- GDPR data deletion flow: if a merchant uninstalls, delete their data
- App/uninstalled webhook listener: already planned in [08 §3](./08-production-deployment.md#3-token-refresh--rotation-handling)

### Support
- Emergency developer contact in Partner Dashboard (even for direct install)
- Shopify-specific help documentation (not generic "contact us" forms)

---

## 10. Compliance Checklist by Phase

### Phase 1 — Closed Beta (Direct Install)

```
[x] GraphQL Admin API in client.ts
[x] Minimal scope set (read_orders, read_products, read_inventory, read_customers)
[x] OAuth flow designed (08 §1)
[ ] CSRF state token in OAuth flow
[ ] HMAC validation on callback
[ ] TLS/SSL certificate on onboarding web app
[ ] app/uninstalled webhook listener
[ ] Basic privacy policy (even if not public-facing yet)
[ ] Emergency developer contact in Partner Dashboard
[ ] Merchant status page (/status/:tenantId) — functional
```

### Phase 2 — App Store Submission

```
[ ] Shopify Billing API integration (AppSubscription via GraphQL)
[ ] Merchant disconnect UI (self-serve revoke)
[ ] Settings dashboard (timezone, delivery channel, thresholds)
[ ] Full privacy policy (GDPR, data retention, deletion)
[ ] Verify no deprecated API versions in use
[ ] App icon (1200×1200px, compliant)
[ ] Screenshots (3–6 at 1600×900px)
[ ] Screencast (2–3 min, English)
[ ] Demo store with app installed
[ ] Test credentials for Shopify reviewer
[ ] Privacy policy URL in listing
[ ] App Store listing text drafted (no marketing superlatives)
[ ] App name follows "Brand — Descriptor" convention
```

---

## 11. Integration with Other Research Docs

| Topic | This Doc | Related Doc |
|---|---|---|
| OAuth flow implementation | §3 (OAuth checklist) | [08 §1](./08-production-deployment.md#1-onboarding-web-app) |
| Billing via Shopify | §2 (full analysis) | [08 §1](./08-production-deployment.md) |
| HMAC validation (webhook/OAuth) | §3 (OAuth checklist) | [09 §7](./09-security-and-access.md#7-hooks-and-prompt-injection) |
| Token handling | §3 | [09 §1](./09-security-and-access.md#1-the-agents-access-to-secrets) |
| app/uninstalled webhook | §9 (best practices) | [08 §3](./08-production-deployment.md#3-token-refresh--rotation-handling) |
| App Store vs. direct install | §1, §2 | [08 — Production Deployment](./08-production-deployment.md) |
| Access scopes (minimal) | §4 | [09 §10](./09-security-and-access.md#10-shopify-api-scope-minimization) |
| Per-tenant data isolation | §6 (privacy) | [09 §6](./09-security-and-access.md#6-the-multi-tenancy-gap) |
