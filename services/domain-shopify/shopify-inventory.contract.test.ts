import { describe, expect, it } from "vitest";

import {
  parseShopifyInventoryRequest,
  parseShopifyInventoryResponse,
} from "../../shared/contracts/shopify-inventory.js";

describe("shopify-inventory contract", () => {
  it("defaults the request shape", () => {
    expect(parseShopifyInventoryRequest({})).toEqual({
      ok: true,
      value: { first: 10 },
    });
  });

  it("accepts an inventory query filter", () => {
    expect(parseShopifyInventoryRequest({ query: "title:hoodie" })).toEqual({
      ok: true,
      value: { first: 10, query: "title:hoodie" },
    });
  });

  it("accepts a valid response payload", () => {
    const parsed = parseShopifyInventoryResponse({
      ok: true,
      text: "Inventory watch as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Small — Low stock — 3 on hand",
      items: [
        {
          productTitle: "Green Hoodie",
          variantTitle: "Small",
          onHand: 3,
          state: "low_stock",
          updatedAt: "2026-04-01T00:00:00.000Z",
        },
      ],
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
      mode: "watch",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.items[0]?.state).toBe("low_stock");
    }
  });
});
