# Current Work Packet

## Header

- Packet ID: `WP-034`
- Title: Brokered Shopify Read Expansion — Products And Orders
- Status: done
- Gate: Phase C — composite runtime capability expansion; requires WP-033 brokered tools and proof host services running
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: optional `OpenCode`
- Support scope: Shopify GraphQL API investigation, contract edge cases, or Hermes tool testing
- Research/design support: `D014` (Hermes primary runtime), `R030` (next-packet items), `R032`/`R033` (WP-033 approval)
- Created: `2026-03-31T21:15:00Z`
- Updated: `2026-04-01T14:17:23Z`

## Problem

The owner currently has two Shopify tools — `shopify_status` (health/config
summary) and `shopify_sync` (trigger refresh-and-brief workflow). When the
owner asks "what products do I have?", "show me recent orders", or "who are
my customers?", the assistant explicitly replies that the capability is not
wired yet (SOUL template line 17). This is the most visible product gap:
the assistant knows about the store but cannot answer the most basic
questions a store owner would ask.

The existing sync logic (`sync.ts`) fetches 14-day order data and computes
aggregated KPIs (daily revenue, top products by units sold, inventory watch),
but it discards individual order/product details. The `query.ts` intent
router works exclusively from these aggregated snapshots. There is no
domain service endpoint, typed contract, or broker operation for listing
products or orders.

## User / Job To Be Done

The store owner wants to ask natural-language questions about their product
catalog and recent orders during a Telegram conversation:

- "What products do I have?" → paginated product list with title, status, price
- "Show me recent orders" → last N orders with number, date, total, line items
- "Tell me about product X" → details for a specific product

These are the most basic Shopify store owner questions. Not having them makes
the assistant feel like a dashboard, not an operator.

## Vision Link

This packet directly extends the composite architecture proven in WP-032/033
with capability breadth at the product surface. It validates the doctrine
principle that adding new read capabilities should be a bounded, mechanical
exercise once the brokered architecture is in place — new contract, new
domain endpoint, new broker operation, new Hermes tool handler, done.

## Hypothesis

If we add `shopify.products` and `shopify.orders` as new brokered read
operations following the exact same architecture as `shopify.status`, then
the owner will have an assistant that can answer the most common store
questions without leaving Telegram, and the marginal cost of adding each
subsequent read operation will be proven to be low.

## User Outcome / UX Constraint

- "What products do I have?" → assistant lists products with title, status,
  price, and variant count (paginated if catalog is large)
- "Show me recent orders" → assistant lists the last 10 orders with order
  number, date, customer name (first name only), total, and fulfillment status
- Responses must be human-readable text, not raw JSON
- Results must include an "as of" freshness indicator (these are live queries,
  not snapshot reads)
- The assistant must not expose Shopify GraphQL IDs, internal field names, or
  infrastructure details

## Root Constraint / Invariant

- **Policy broker mediation is mandatory.** All new operations route through
  the broker on `:8788`. No direct Shopify API calls from Hermes/Python.
- **Zero business logic in Python.** Hermes tool handlers call
  `execute_policy_operation()` exactly as WP-033 established. Formatting and
  query logic stays in TypeScript.
- **No customer PII in responses beyond first name.** The existing snapshots
  model (`snapshots.ts:5`) already documents this rule. New endpoints must
  follow the same principle: no email, phone, or address in tool responses.
- **Read-only scopes only.** These operations use the existing `shpat_` token
  which has read-only commerce scopes. No write operations.
- **Rollback path preserved.** The rollback to OpenClaw (D015) must remain
  viable.

## Assumptions To Test

1. The existing `shpat_` admin API token has `read_products` and `read_orders`
   scopes (likely — the sync already reads orders successfully).
2. A single GraphQL query can return a useful product listing within the
   Shopify API's cost budget (products are typically under 250 for an SMB
   store).
3. Live Shopify API queries can return within acceptable Telegram response
   latency (~5–8 seconds for the full broker → domain → Shopify → render chain).
4. The existing `ShopifyClient` in `client.ts` with throttle-aware retry is
   sufficient for these queries (no new client infrastructure needed).

## Smallest Learning Slice

Add one new operation (`shopify.products`) end to end: contract → domain
endpoint → broker wiring → Hermes tool → live Telegram proof. If this works,
`shopify.orders` follows the identical pattern.

## Thin-Slice Scope

### M0 — Products contract and domain endpoint

- Define `shared/contracts/shopify-products.ts`:
  - `ShopifyProductsRequest` — optional filters: `first` (limit, default 10,
    max 50), `query` (optional Shopify search string)
  - `ShopifyProductsResponse` — `{ ok, text, products, totalCount, hasMore }`
  - Product shape: `{ title, status, productType, vendor, totalVariants,
    priceRange, updatedAt }`
  - `ParseSuccess<T> | ParseFailure` validators
- Add GraphQL query and endpoint to `services/domain-shopify/http-server.ts`:
  - `POST /v1/shopify/products` — uses existing `ShopifyClient` from `client.ts`
  - Query: `products(first: $first, query: $query)` with `title`, `status`,
    `productType`, `vendor`, `totalVariants`, `priceRangeV2`, `updatedAt`
  - Render a human-readable text summary (not raw JSON)
- Prove: `curl` to `:8787/v1/shopify/products` returns formatted product list

### M1 — Products broker operation and Hermes tool

- Add `shopify.products` to `policy-broker.config.json` as an `allow` operation
  with the same `allowedChannels`/`allowedSubjects` as `shopify.status`
- Wire `callShopifyProducts()` in `services/policy-broker/http-server.ts`
  following the `callShopifyStatus()` pattern
- Add `shopify_products` tool registration in
  `runtime/hermes/plugins/shopify_broker/broker_tools.py`:
  - Schema: `{ query: string (optional), limit: integer (optional, default 10) }`
  - Handler: calls `execute_policy_operation("shopify.products", ...)`
  - Render function: extracts `result.text` from broker response
- Update `plugin.yaml` to list `shopify_products` in `provides_tools`
- Prove: owner asks "what products do I have?" in Telegram → tool fires →
  product list appears in conversation

### M2 — Orders contract, domain endpoint, broker, and Hermes tool

- Define `shared/contracts/shopify-orders.ts`:
  - `ShopifyOrdersRequest` — optional: `first` (default 10, max 50),
    `status` (optional: `open`, `closed`, `any`)
  - `ShopifyOrdersResponse` — `{ ok, text, orders, totalCount, hasMore }`
  - Order shape: `{ name (order number), createdAt, totalPrice, currencyCode,
    customerFirstName, fulfillmentStatus, lineItemCount }`
  - `ParseSuccess<T> | ParseFailure` validators
- Add `POST /v1/shopify/orders` to domain service
- Wire `shopify.orders` in broker config and `callShopifyOrders()` in broker
- Add `shopify_orders` tool in Hermes plugin
- Prove: owner asks "show me recent orders" in Telegram → order list appears

### M3 — SOUL update and integration polish

- Update `SOUL.owner-template.md`:
  - Replace the "capability not wired yet" line with instructions to use the
    new tools
  - Add guidance: "when the owner asks about products, use `shopify_products`"
  - Add guidance: "when the owner asks about orders, use `shopify_orders`"
- Verify error paths:
  - Broker deny → graceful message
  - Empty results → "No products found" / "No orders found"
  - API errors → human-readable fallback, not stack trace
- Verify audit: all new operations appear in broker JSONL audit trail
- Prove: full conversation flow with products, orders, status, sync all
  working together naturally

## Out Of Scope

- `shopify.customers` — deferred to a follow-up packet; requires careful PII
  scoping
- `shopify.query` (NL query router) integration — the existing 10-intent
  router works from snapshots; expanding it to use live queries is a separate
  architectural question
- Product search / filtering beyond Shopify's native `query` parameter
- Order mutations (refunds, fulfillment, cancellation)
- Inventory management / write operations
- New snapshot types or sync changes
- Temporal workflow changes (the existing `refresh-and-brief` is unchanged)

## Affected Areas

- Files:
  - `shared/contracts/shopify-products.ts` (new)
  - `shared/contracts/shopify-orders.ts` (new)
  - `services/domain-shopify/http-server.ts` (modified — two new endpoints)
  - `services/policy-broker/http-server.ts` (modified — two new operation handlers)
  - `runtime/hermes/plugins/shopify_broker/broker_tools.py` (modified — two new tools)
  - `runtime/hermes/plugins/shopify_broker/plugin.yaml` (modified — lists new tools)
  - `runtime/hermes/SOUL.owner-template.md` (modified — tool guidance)
- Systems:
  - Domain service on `:8787` (restart required for new endpoints)
  - Policy broker on `:8788` (restart required for new operation handlers)
  - Hermes gateway (restart required for new tool registration)
- Trust boundaries:
  - No new trust boundaries. All calls go through existing broker on `:8788`
  - New operations added to `policy-broker.config.json` as `allow` rules

## References

### Internal

- `services/domain-shopify/http-server.ts` — existing domain service with
  `/v1/shopify/status` pattern to follow
- `services/policy-broker/http-server.ts` — broker with `callShopifyStatus()`
  as the reference pattern for new operation wiring
- `shared/contracts/shopify-status.ts` — existing contract with
  `ParseSuccess<T> | ParseFailure` pattern
- `shared/contracts/policy-broker.ts` — policy contract with
  `parsePolicyBrokerShopifyStatusInput/Result` pattern to extend
- `runtime/hermes/plugins/shopify_broker/broker_tools.py` — existing Hermes
  tool registration with `shopify_status_handler` as the pattern
- `extensions/shopify-assistant/src/client.ts` — `ShopifyClient` with
  throttle-aware GraphQL, reused by domain service
- `extensions/shopify-assistant/src/sync.ts` — existing GraphQL queries
  (`QUERY_ORDERS_14D`, `QUERY_PRODUCTS_BY_ID`) as reference for field selection
- `extensions/shopify-assistant/src/snapshots.ts:5` — "must NOT contain
  customer PII" rule

### External

- Official docs:
  - Shopify Admin GraphQL API — Products: https://shopify.dev/docs/api/admin-graphql/2026-01/queries/products
  - Shopify Admin GraphQL API — Orders: https://shopify.dev/docs/api/admin-graphql/2026-01/queries/orders
- Reference implementations / repos / examples:
  - WP-033 archived packet (`.handoff/archive/WP-033-done.md`) — proven
    brokered tool registration pattern
- Other supporting sources:
  - Shopify API versioning and scope requirements for `read_products`,
    `read_orders`

## Acceptance Criteria

- [x] `shared/contracts/shopify-products.ts` exists with typed request/response and parse/validate functions
- [x] `POST /v1/shopify/products` on domain service returns a human-readable product list from live Shopify API
- [x] `shopify.products` operation is wired in the policy broker with allow decision and actor scope checks
- [x] `shopify_products` Hermes tool is registered and callable by the LLM during conversation
- [x] Owner asks "what products do I have?" in Telegram → product list appears in conversation
- [x] `shared/contracts/shopify-orders.ts` exists with typed request/response and parse/validate functions
- [x] `POST /v1/shopify/orders` on domain service returns a human-readable order list from live Shopify API
- [x] `shopify.orders` operation is wired in the policy broker with allow decision and actor scope checks
- [x] `shopify_orders` Hermes tool is registered and callable by the LLM during conversation
- [x] Owner asks "show me recent orders" in Telegram → order list appears in conversation
- [x] No customer PII beyond first name appears in any tool response
- [x] All new operations appear in broker JSONL audit trail
- [x] SOUL template updated to guide LLM toward using the new tools
- [x] Policy deny path produces a graceful user-facing message for both new tools
- [x] Rollback to OpenClaw remains viable (no changes to frozen baseline)

## Tests And Evals

- Tests to add or update:
  - Contract parse/validate unit tests for products and orders request/response types
  - Domain service endpoint tests with mocked Shopify GraphQL responses
  - Policy broker integration test verifying new operation routing
- Evals or scenarios to add or run:
  - Telegram conversation: "what products do I have?" → tool called → product list returned
  - Telegram conversation: "show me recent orders" → tool called → order list returned
  - Telegram conversation: "tell me about [product name]" → tool called with query filter
  - Error scenario: invalid API token → graceful error message
  - Empty catalog: "what products do I have?" → "No products found"
- Integration or boundary checks:
  - Full chain: Hermes tool → broker → domain service → Shopify GraphQL → render → Telegram
  - Verify throttle-aware client handles Shopify rate limits for both queries
- Manual smoke checks:
  - `curl` to domain service `/v1/shopify/products` and `/v1/shopify/orders`
  - Live Telegram conversation with all four tools (status, sync, products, orders)
  - Service restart → tools still registered

## Deployment Impact

- Runtime or infrastructure impact:
  - Domain service on `:8787` gains two new endpoints (restart required)
  - Policy broker on `:8788` gains two new operation handlers (restart required)
  - Hermes plugin gains two new tool registrations (gateway restart required)
  - No new services, ports, or infrastructure dependencies
- Config or secret impact:
  - `policy-broker.config.json` on proof host needs two new operation entries
  - No new secrets — uses existing `shpat_` token via existing config
- Observability impact:
  - New operations appear in broker audit JSONL (existing mechanism)
  - Shopify API cost budget consumption increases slightly (additional GraphQL queries)

## Rollback Plan

1. Remove new tool registrations from `broker_tools.py` → Hermes restarts
   without products/orders tools → assistant reverts to "capability not wired"
   behavior
2. Remove new endpoints from domain service → restart → broker calls to
   products/orders return 404 → broker reports deny
3. Remove new operations from `policy-broker.config.json` → broker denies
   unknown operations by default
4. Full rollback to OpenClaw: stop Hermes host services, restart hardened
   host (D015 — unchanged)

## Notes / Discussion

- `[Claude Code] 2026-03-31T21:15:00Z` Drafted packet. Key architectural
  note: unlike `shopify.status` which reads from local snapshots + a live
  connection probe, the new products and orders tools will be **live Shopify
  API queries** on every call. This is the right approach because: (a) the
  product catalog and recent orders change frequently, (b) snapshot-based
  approaches would require expanding the sync to fetch and store full catalog
  data which is a bigger change, and (c) live queries give the freshest
  answers. The tradeoff is Shopify API cost budget consumption and response
  latency (~2-5 seconds per query). The existing `ShopifyClient` in
  `client.ts` handles throttle/retry, so this should be safe for an
  owner-only use case.

- `[Claude Code] 2026-03-31T21:15:00Z` PII constraint note: the orders
  response should include customer first name only (no last name, email,
  phone, or address). This matches the existing `snapshots.ts` no-PII rule
  and avoids any data sensitivity concerns in Telegram delivery. Codex
  should enforce this at the GraphQL query level (only request
  `customer { firstName }`) rather than filtering after the fact.

- `[Claude Code] 2026-03-31T21:15:00Z` Scope question for Codex: the sync
  already has `QUERY_PRODUCTS_BY_ID` in `sync.ts` which fetches product
  details by ID. The new products endpoint needs a different query —
  `products(first: $first, query: $query)` for listing. Should this query
  live in the domain service directly, or should it be factored into
  `client.ts` or a shared query module? My recommendation: keep it in the
  domain service for now. The domain service is the only consumer, and
  premature extraction adds indirection without value.

- `[Claude Code] 2026-03-31T21:15:00Z` The `shopify.customers` tool is
  intentionally deferred. It requires careful PII scoping (what fields are
  safe to return?), may need a separate privacy policy review, and is lower
  priority than products and orders. If the owner asks about customers, the
  SOUL template should continue to say the capability is not yet wired.
- `[Codex] 2026-04-01T00:36:47Z` Feasibility pass: the packet is implementable and is the right next capability packet after WP-033. The existing extension points are exactly where they should be for this work: `services/domain-shopify/http-server.ts` already hosts the local owner-only HTTP seam, `services/policy-broker/http-server.ts` already owns operation routing and audit, `shared/contracts/` already defines the parser pattern, and `runtime/hermes/plugins/shopify_broker/broker_tools.py` is already the repo-owned Hermes adapter. No new architectural layer is needed. This should stay a straight repetition of the proven five-layer pattern: contract -> domain endpoint -> broker operation -> Hermes tool -> SOUL guidance.`
- `[Codex] 2026-04-01T00:36:47Z` Scope tightening: for M0/M2, avoid a second count query. The first slice should return `items`, `hasMore`, and an `asOf` timestamp, not a guaranteed `totalCount`, unless the chosen Shopify query surface provides that cheaply in the same call. Also treat "tell me about product X" as the same `shopify_products` tool with the optional Shopify `query` filter, not as a separate product-detail promise in this packet. That keeps the slice reversible and avoids accidental expansion into a richer catalog-search product.`
- `[Codex] 2026-04-01T00:36:47Z` Implementation notes for safer execution: cap returned item counts tightly for Telegram readability (`default 10`, `max 25` is safer than `max 50`), keep the GraphQL documents inside the domain service for now as Claude suggested, request only `customer { firstName }` for orders, and prefer Shopify display/user-facing fields where available (for example a user-facing fulfillment-status string) so the rendered text does not leak internal enum shapes. The packet is sharp enough for owner approval once those constraints are accepted.`
- `[Owner] 2026-04-01T01:26:36Z` Approved. Begin implementation.`
- `[Codex] 2026-04-01T01:26:36Z` Starting WP-034 with M0 only: products contract plus the domain-service endpoint and tests. Broker and Hermes wiring stay untouched until the local owner-only `/v1/shopify/products` path is proven with mocked Shopify responses and human-readable rendering.`
- `[Codex] 2026-04-01T02:05:58Z` M0-M1 are closed. Added `shared/contracts/shopify-products.ts`, `/v1/shopify/products` in `services/domain-shopify/http-server.ts`, broker routing for `shopify.products`, and the Hermes `shopify_products` tool. Repo-local tests passed for the contract, domain server, broker, and Hermes plugin. Live proof on `142.93.157.121` succeeded at all three layers: direct domain-service POST returned the live product list, broker POST returned `decision=allow` with the same rendered text, and non-interactive Hermes CLI chat invoked `shopify_products` successfully.`
- `[Codex] 2026-04-01T02:05:58Z` M2 is closed. Added `shared/contracts/shopify-orders.ts`, `/v1/shopify/orders` in `services/domain-shopify/http-server.ts`, broker routing for `shopify.orders`, and the Hermes `shopify_orders` tool. The orders GraphQL query was schema-validated first against the latest Shopify Admin API and requests only `customer.firstName` for PII safety. Live proof on `142.93.157.121` succeeded for both the direct domain-service POST and the broker-mediated POST, returning recent orders with amount, fulfillment status, line-item count, and first-name-only customer data.`
- `[Codex] 2026-04-01T02:05:58Z` M3 is closed. `runtime/hermes/SOUL.owner-template.md` now directs the assistant to use `shopify_products` and `shopify_orders`, and the Telegram surface has already been proven to be using those tools. Gateway logs on the proof host show owner-chat tool invocations at `2026-04-01T02:03:45Z` (`shopify_products`) and `2026-04-01T02:04:09Z` (`shopify_orders`) after the owner chatted with `Ownerbot`, which closes the real conversation proof for AC5 and AC10. Validation for review: `npx vitest run services/domain-shopify/shopify-products.contract.test.ts services/domain-shopify/shopify-orders.contract.test.ts services/domain-shopify/http-server.test.ts services/policy-broker/http-server.test.ts`, `python -m unittest discover -s runtime/hermes/tests -p "test_*.py"`, `python scripts/audit_repo.py .`, and `python scripts/check_packet_scope.py .` all passed. Packet is ready for Claude review.`
- `[Claude Code] 2026-04-01T02:20:00Z` Review complete. R034 entered. Packet approved for close-out pending owner acceptance.`
- `[Owner] 2026-04-01T14:17:23Z` Close-out approved. WP-034 accepted for archive after R034 confirmed the brokered Hermes products/orders read path and the remaining gap shifted to broader read capability expansion rather than architecture proof.`
