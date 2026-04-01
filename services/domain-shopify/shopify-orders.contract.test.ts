import { describe, expect, it } from "vitest";

import {
  parseShopifyOrdersRequest,
  parseShopifyOrdersResponse,
} from "../../shared/contracts/shopify-orders.js";

describe("shopify-orders contract", () => {
  it("defaults the request shape", () => {
    expect(parseShopifyOrdersRequest({})).toEqual({
      ok: true,
      value: { first: 10, status: "any" },
    });
  });

  it("accepts an order query filter", () => {
    expect(parseShopifyOrdersRequest({ query: "name:#1001" })).toEqual({
      ok: true,
      value: { first: 10, status: "any", query: "name:#1001" },
    });
  });

  it("rejects an invalid status", () => {
    expect(parseShopifyOrdersRequest({ status: "paid" })).toEqual({
      ok: false,
      error: "status must be open, closed, or any",
    });
  });

  it("accepts a valid response payload", () => {
    const parsed = parseShopifyOrdersResponse({
      ok: true,
      text: "Orders as of 2026-04-01T00:00:00.000Z",
      orders: [
        {
          name: "#1001",
          createdAt: "2026-04-01T00:00:00.000Z",
          totalPriceText: "$45.00",
          customerFirstName: "Ava",
          fulfillmentStatus: "UNFULFILLED",
          lineItemCount: 2,
          lineItems: ["Green Hoodie (Small) x1", "Daily Greens x1"],
        },
      ],
      hasMore: false,
      asOf: "2026-04-01T00:00:00.000Z",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.orders[0]?.name).toBe("#1001");
    }
  });
});
