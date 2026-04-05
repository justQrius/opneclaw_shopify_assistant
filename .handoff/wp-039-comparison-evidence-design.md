# WP-039 Comparison-Ready Store Evidence Design

Date: 2026-04-04
Packet: `WP-039`

## Purpose

Define the smallest truthful store-side evidence shape for broad
store-versus-external comparisons.

This is the design input for `WP-039 M3.5`.

## What We Verified

Current domain query in
[services/domain-shopify/http-server.ts](../services/domain-shopify/http-server.ts)
only fetches:

- `title`
- `status`
- `productType`
- `vendor`
- `updatedAt`
- `variantsCount`
- `priceRangeV2`

Current contract in
[shared/contracts/shopify-products.ts](../shared/contracts/shopify-products.ts)
only preserves:

- `title`
- `status`
- `productType`
- `vendor`
- `variantCount`
- `priceText`
- `updatedAt`

Current formatted output is a flat human-readable list, which is good for direct
reading but too thin for truthful mixed-source synthesis.

## Official Shopify Product Fields Worth Considering

From Shopify Admin GraphQL official docs, the `products` query can return
product metadata including:

- title
- description / `descriptionHtml`
- vendor
- product type
- SEO metadata
- product category / taxonomy
- tags
- media
- product availability and publishing statuses

Useful Product object fields confirmed in current official docs:

- `category`
- `seo`
- `tags`
- `vendor`
- `status`
- `availablePublicationsCount`
- `handle`
- `featuredMedia`
- `hasOnlyDefaultVariant`
- `hasOutOfStockVariants`
- `tracksInventory`
- `totalInventory`

## Recommended Minimal Comparison-Ready Shape

Do not add inferred semantics like "builder market", "hardware kit", or "entry
level" unless Shopify explicitly exposes supporting evidence.

Add a comparison-ready block that is strictly divided into:

### 1. Known From Current Read

- product count
- titles
- vendor names
- product types
- price ladder
- variant counts
- updated timestamps
- category name / full taxonomy name when present
- tags when present
- SEO title / SEO description when present
- publication/availability indicators when present

### 2. Explicit Derived Facts

Derived facts are allowed only when mechanically true from the current data:

- lowest price
- highest price
- price spread
- sorted product ladder
- single-vendor vs multi-vendor
- single-product vs multi-product catalog
- categories observed in current read

### 3. Explicit Unknowns

Unknowns should be first-class output fields, not implicit gaps:

- description not fetched / unavailable
- images/media not fetched / unavailable
- trust signals not fetched
- policy/returns/shipping claims not fetched
- testimonials/reviews not fetched
- target buyer unknown
- use case unknown
- competitive relationship unknown

## Proposed Response Shape

This should be part of the domain response and then optionally rendered into
human-readable text:

```json
{
  "ok": true,
  "text": "...existing human-readable list...",
  "products": [...],
  "comparisonReady": {
    "catalogCount": 5,
    "vendorSummary": {
      "mode": "single_vendor",
      "vendors": ["cleveruseful"]
    },
    "priceLadder": [
      { "title": "AgentPi Accessories Kit", "priceText": "$49.00", "position": 1 },
      { "title": "AgentPi Setup Service", "priceText": "$79.00", "position": 2 }
    ],
    "knownDimensions": {
      "productTypes": [],
      "categories": [],
      "seo": "unknown",
      "tags": "unknown"
    },
    "unknowns": [
      "target buyer",
      "competitive relationship",
      "trust signals not fetched",
      "policy/returns/shipping details not fetched",
      "testimonials/reviews not fetched"
    ]
  }
}
```

## Implementation Guidance

### Phase 1: Safe Enrichment

Add fields only if they can be fetched in the current product query without
turning the packet into a broader refactor:

- `category { name fullName }`
- `tags`
- `seo { title description }`
- `handle`
- `availablePublicationsCount { count }` if practical

### Phase 2: Contract Update

Extend `shared/contracts/shopify-products.ts` to preserve:

- optional category summary
- optional SEO summary
- optional tag list
- `comparisonReady`

### Phase 3: Rendering

Keep the current direct human-readable product list.
Add a machine-useful comparison-ready section in the domain payload.

The Hermes layer can still render text for users, but the internal protocol
should stop depending on text alone for broad comparison behavior.

## What Not To Do

- Do not infer buyer segment from names or prices alone
- Do not infer hardware/software/components/bundles from names alone
- Do not say a field is absent when it was simply not fetched
- Do not move hallucination into the tool layer by adding guessed semantics

## Decision

If these richer Shopify fields are easy to add in the current `products` query,
the next implementation should happen in the domain/plugin surface first.

Only if that still leaves comparisons too unconstrained should we add a bounded
synthesis/helper layer.

## Sources

- Shopify `products` query:
  https://shopify.dev/docs/api/admin-graphql/latest/queries/products
- Shopify `Product` object:
  https://shopify.dev/docs/api/admin-graphql/latest/objects/Product
