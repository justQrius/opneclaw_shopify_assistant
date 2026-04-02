import { describe, expect, it } from "vitest";

import {
  parseShopifyGetRequest,
  parseShopifyGetResponse,
} from "../../shared/contracts/shopify-get.js";

describe("shopify-get contract", () => {
  it("parses a valid get request", () => {
    expect(parseShopifyGetRequest({ query: "#1001", resource: "order", first: 3 })).toEqual({
      ok: true,
      value: {
        query: "#1001",
        resource: "order",
        first: 3,
      },
    });
  });

  it("rejects an invalid get request", () => {
    expect(parseShopifyGetRequest({ query: "AgentPi", resource: "customer" })).toEqual({
      ok: false,
      error: "resource must be one of: auto, order, product, inventory",
    });
  });

  it("parses a valid get response", () => {
    expect(
      parseShopifyGetResponse({
        ok: true,
        text: "Order #1001 as of 2026-04-02T00:00:00.000Z",
        query: "#1001",
        requestedResource: "order",
        resolvedResource: "order",
        asOf: "2026-04-02T00:00:00.000Z",
      }),
    ).toEqual({
      ok: true,
      value: {
        ok: true,
        text: "Order #1001 as of 2026-04-02T00:00:00.000Z",
        query: "#1001",
        requestedResource: "order",
        resolvedResource: "order",
        asOf: "2026-04-02T00:00:00.000Z",
      },
    });
  });
});
