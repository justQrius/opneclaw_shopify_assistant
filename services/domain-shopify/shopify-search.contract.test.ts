import { describe, expect, it } from "vitest";

import {
  parseShopifySearchRequest,
  parseShopifySearchResponse,
} from "../../shared/contracts/shopify-search.js";

describe("shopify-search contract", () => {
  it("requires a query and defaults the request shape", () => {
    expect(parseShopifySearchRequest({ query: "AgentPi" })).toEqual({
      ok: true,
      value: { query: "AgentPi", first: 3 },
    });
  });

  it("accepts scoped resources", () => {
    expect(parseShopifySearchRequest({ query: "AgentPi", resources: ["products", "inventory"], first: 5 })).toEqual({
      ok: true,
      value: { query: "AgentPi", resources: ["products", "inventory"], first: 5 },
    });
  });

  it("rejects an invalid resource family", () => {
    expect(parseShopifySearchRequest({ query: "AgentPi", resources: ["customers"] })).toEqual({
      ok: false,
      error: "resources entries must be one of: products, orders, inventory",
    });
  });

  it("accepts a valid response payload", () => {
    const parsed = parseShopifySearchResponse({
      ok: true,
      text: 'Store search for "AgentPi" as of 2026-04-01T00:00:00.000Z',
      query: "AgentPi",
      searched: ["products", "orders", "inventory"],
      products: [{ title: "AgentPi Max", status: "ACTIVE", priceText: "$349.00" }],
      orders: [
        {
          name: "#1002",
          createdAt: "2026-04-01T00:00:00.000Z",
          totalPriceText: "$349.00",
          fulfillmentStatus: "UNFULFILLED",
          customerFirstName: "John",
        },
      ],
      inventory: [{ productTitle: "AgentPi Max", onHand: 98, state: "in_stock" }],
      asOf: "2026-04-01T00:00:00.000Z",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.orders[0]?.name).toBe("#1002");
    }
  });
});
