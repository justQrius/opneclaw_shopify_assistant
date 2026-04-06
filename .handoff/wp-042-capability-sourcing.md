# WP-042 Capability Sourcing

Date: 2026-04-06
Packet: `WP-042`

## Purpose

This note records the `M1` sourcing verdict for the finance/bookkeeping prep
slice.

The question is not:

- what is the most complete finance integration stack we could eventually build?

It is:

- what is the thinnest useful substrate for helping the owner prepare for
  bookkeeping and payout review right now?

That choice needs to stay aligned with the current doctrine:

- broad product capability first
- runtime-native and official ecosystem first
- no premature control-plane or integration-platform expansion
- no broad unsafe financial authority by default

## Finance-Prep Bar For This Packet

The packet's first proving targets are now:

1. bookkeeping and payout-review prep
2. finance-related follow-up identification

And the shaping eval prompt remains:

3. bookkeeper-review context preparation

## Local Repo Reality

The current repo already has:

- OpenClaw-first admin tools for inbox triage, email read, calendar agenda, and
  meeting prep
- Shopify read tools for:
  - `shopify.orders`
  - `shopify.metrics`
  - `shopify.get`
  - `shopify.search`
  - `shopify.attention`
  - `shopify.briefContext`

But the current Shopify surface does **not** expose a finance-prep lane yet.

Key local limitations:

- no explicit payout tool
- no explicit refunds / returns summary tool
- no disputes / chargeback tool
- no bookkeeping-prep aggregation tool
- current self-hosted app scopes remain:
  - `read_orders`
  - `read_products`
  - `read_inventory`
  - `read_customers`

That means the repo can already answer some adjacent finance questions through
orders and metrics, but not in the shaped way this packet needs.

## OpenClaw Assessment

### Runtime-native substrate

OpenClaw official docs confirm the runtime already has:

- built-in typed tool surface and plugin registration
- `web_search` / `web_fetch`
- browser
- automation primitives
- skills / ClawHub ecosystem support

For `WP-042`, that means OpenClaw is **not** blocked on runtime substrate.

But the runtime-native tools are not, by themselves, the clean first finance
lane:

- browser and web tools can investigate external finance/admin surfaces, but
  they are too loose and too auth-sensitive to be the first proving move
- the active plugin surface is still the strongest place to expose a real
  owner-facing finance-prep lane

### Official ecosystem

OpenClaw official docs support skills and ClawHub discovery/install, but I did
not find a clean first-party finance/bookkeeping integration path in the
official OpenClaw docs for this packet.

That means:

- the OpenClaw ecosystem can help later
- but it is not the obvious first proving substrate for `WP-042`

### OpenClaw verdict

For this packet, OpenClaw should remain the primary live proof runtime.

But the best first slice is not "use browser more" or "install a broad finance
skill first."

It is:

- extend the current repo-owned finance-prep surface in the active plugin
- use OpenClaw's plugin/tool surface as the main product path

## Hermes Assessment

Hermes remains a valid comparison/fallback runtime because official Hermes docs
still provide:

- Google Workspace skill coverage
- memory / context support
- broader skills and MCP surface

This means Hermes can help with:

- finance-review prep context assembly
- inbox-derived money follow-ups
- meeting or bookkeeper prep

But Hermes does not remove the core finance-signal problem either.

The missing piece is not "Hermes vs OpenClaw."
The missing piece is still the repo's finance-facing data/modeling surface.

## Official Finance Data Options

### Shopify official data

Official Shopify Admin GraphQL docs show the order and Shopify Payments surfaces
contain relevant finance signals, including:

- order financial status
- refunds
- refundable state
- returns
- Shopify Payments payouts
- balance transactions / disputes through the Shopify Payments account surface

This is the most important sourcing result for `WP-042`.

It means the first useful finance-prep lane can likely start from Shopify's own
official data model, not from a new third-party accounting integration.

### Stripe / QuickBooks / Xero

There are official finance APIs outside Shopify:

- Stripe official API
- QuickBooks Online official API
- Xero official accounting API

But for this repo today, those are still **official but custom-only** paths:

- no auth path is wired here
- no plugin surface exists for them
- they would add more integration surface than this packet needs

So they should stay in evaluation, not become the first substrate for `WP-042`.

## Classification

### Runtime-native

#### OpenClaw

- plugin tool surface
- browser
- `web_search`
- `web_fetch`
- automation / skills framework

Usefulness for `WP-042`:

- good runtime base
- not enough by itself to create a truthful finance-prep lane

#### Hermes

- built-in skills surface
- Google Workspace skill
- memory / context support
- MCP / broader skills surface

Usefulness for `WP-042`:

- good comparison/fallback path
- same core finance-data limitation remains

### Official ecosystem

- OpenClaw skills / ClawHub registry
- Hermes skills catalog
- Shopify official Admin GraphQL finance/order surfaces

Usefulness for `WP-042`:

- Shopify official data is the strongest first signal source
- runtime ecosystems help, but there is no obvious first-party bookkeeping lane
  there yet

### Thin custom-only

This is the important recommendation.

The best first `WP-042` slice is a **thin custom extension of the current
Shopify/domain/plugin surface**, not a large new external finance integration.

Specifically:

1. extend the order-financial read surface first
   - `displayFinancialStatus`
   - refund / return presence and counts
   - refundable state
   - finance-relevant order follow-up signals
2. shape a finance-prep aggregation lane in the plugin
   - bookkeeping / payout-review prep
   - finance-related follow-up identification
   - bookkeeper-context preparation
3. treat Shopify Payments payout/dispute visibility as a second-stage option
   only if scope and app-surface expansion are acceptable

## Recommended Path

### Best first `M2` substrate

OpenClaw-first, repo-owned finance-prep tooling on top of the current Shopify
surface.

Not:

- browser-only finance investigation
- direct QuickBooks/Xero integration first
- gateway-first MCP expansion

### Best first implementation shape

The first finance-prep lane should likely be:

- current Shopify read surface
- plus targeted order-financial expansion
- plus a new finance-prep aggregation/output shape
- optionally reusing the Google Workspace lane only where it helps assemble
  review context or follow-up items

### Why this is the right move

- matches the packet's narrow learning goal
- stays within the read/investigate/prepare boundary
- uses official Shopify data first
- avoids overbuilding a finance integration platform before the owner surface is
  broad enough to need it

## Risks And Caveats

1. Current Shopify scopes may be enough for order-financial enrichment, but may
   not be enough for deeper Shopify Payments payout/dispute visibility.
2. A bookkeeping-prep lane built only from current Shopify reads may still feel
   thin if the owner expects true accounting-system reconciliation.
3. External finance systems remain important later, but they are more likely a
   later packet or later-stage expansion than the first `WP-042` proving move.

## M1 Verdict

`WP-042` should stay OpenClaw-first.

But the best first finance/bookkeeping prep slice is:

- **not** a big new external finance integration
- **not** browser-led finance exploration
- **not** a gateway-first MCP move

It is:

- **a thin custom finance-prep extension of the current Shopify/plugin surface,
  using official Shopify data first**

If that slice proves too thin, the next escalation path should be:

1. Shopify Payments payout/dispute surface if scopes allow
2. later external finance/accounting integration

## Sources

### Internal

- `.handoff/CURRENT.md`
- `.handoff/archive/WP-041-done.md`
- `.handoff/wp-039-eval-prompts.md`
- `research/46-daily-admin-load-and-agentic-admin-opportunities.md`
- `research/49-admin-integration-substrate-strategy-for-wp-041.md`
- `extensions/shopify-assistant/SKILL.md`
- `extensions/shopify-assistant/index.ts`
- `extensions/shopify-assistant/src/admin-tools.ts`
- `services/domain-shopify/http-server.ts`
- `shared/contracts/shopify-orders.ts`

### External

- OpenClaw tools and plugins:
  - https://docs.openclaw.ai/tools
- OpenClaw web fetch:
  - https://docs.openclaw.ai/web-fetch
- OpenClaw skills:
  - https://docs.openclaw.ai/tools/skills
- OpenClaw ClawHub:
  - https://docs.openclaw.ai/tools/clawhub
- Hermes Skills Hub / built-in `google-workspace`:
  - https://hermes-agent.nousresearch.com/docs/skills
- Hermes Honcho memory:
  - https://hermes-agent.nousresearch.com/docs/user-guide/features/honcho/
- Shopify Order object:
  - https://shopify.dev/docs/api/admin-graphql/latest/objects/Order
- Shopify Payments payout object:
  - https://shopify.dev/docs/api/admin-graphql/latest/objects/ShopifyPaymentsPayout
- Stripe API docs:
  - https://docs.stripe.com/api-v2-overview
