import { describe, expect, it } from "vitest";

import {
  parseShopifyProductsRequest,
  parseShopifyProductsResponse,
} from "../../shared/contracts/shopify-products.js";

describe("shopify-products contract", () => {
  it("defaults the request limit", () => {
    expect(parseShopifyProductsRequest({})).toEqual({
      ok: true,
      value: { first: 10 },
    });
  });

  it("rejects an out-of-range limit", () => {
    expect(parseShopifyProductsRequest({ first: 26 })).toEqual({
      ok: false,
      error: "first must be between 1 and 25",
    });
  });

  it("accepts a valid response payload", () => {
    const parsed = parseShopifyProductsResponse({
      ok: true,
      text: "Products as of 2026-04-01T00:00:00.000Z",
      products: [
        {
          title: "Green Hoodie",
          status: "ACTIVE",
          productType: "Apparel",
          vendor: "Snowdevil",
          handle: "green-hoodie",
          category: "Apparel & Accessories > Clothing",
          tags: ["hoodie", "green"],
          seoTitle: "Green Hoodie | Snowdevil",
          seoDescription: "Lightweight green hoodie for everyday wear.",
          onlineStoreUrl: "https://test.myshopify.com/products/green-hoodie",
          publishedAt: "2026-04-01T00:00:00.000Z",
          variantCount: 2,
          priceText: "$45.00",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
      ],
      comparisonReady: {
        catalogProductCount: 1,
        singleVendorCatalog: true,
        knownDimensions: {
          vendors: { status: "fetched", values: ["Snowdevil"] },
          productTypes: { status: "fetched", values: ["Apparel"] },
          categories: { status: "fetched", values: ["Apparel & Accessories > Clothing"] },
          tags: { status: "fetched", values: ["hoodie", "green"] },
          handles: { status: "fetched", values: ["green-hoodie"] },
          seoTitles: { status: "fetched", values: ["Green Hoodie | Snowdevil"] },
          seoDescriptions: { status: "fetched", values: ["Lightweight green hoodie for everyday wear."] },
          onlineStoreUrls: { status: "fetched", values: ["https://test.myshopify.com/products/green-hoodie"] },
          publishedAt: { status: "fetched", values: ["2026-04-01T00:00:00.000Z"] },
        },
        priceLadder: [{ title: "Green Hoodie", priceText: "$45.00", relativePosition: "only" }],
        unknowns: [
          "Detailed product features and specs are not exposed by this store read.",
          "Target buyer segment is not exposed by this store read.",
          "Customer reviews are not exposed by this store read.",
          "Competitive positioning is not exposed by this store read.",
        ],
      },
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.products[0]?.title).toBe("Green Hoodie");
      expect(parsed.value.comparisonReady.knownDimensions.handles.values).toEqual(["green-hoodie"]);
    }
  });
});
