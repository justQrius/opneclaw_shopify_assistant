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
          variantCount: 2,
          priceText: "$45.00",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
      ],
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.products[0]?.title).toBe("Green Hoodie");
    }
  });
});
