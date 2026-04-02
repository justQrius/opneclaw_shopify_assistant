import { describe, expect, it } from "vitest";

import {
  parseShopifyMetricsRequest,
  parseShopifyMetricsResponse,
} from "../../shared/contracts/shopify-metrics.js";

describe("shopify-metrics contract", () => {
  it("defaults the request shape", () => {
    expect(parseShopifyMetricsRequest({})).toEqual({
      ok: true,
      value: { mode: "overview", windowDays: 7, compareDays: 7, topN: 5 },
    });
  });

  it("accepts a scoped metrics request", () => {
    expect(parseShopifyMetricsRequest({ mode: "sales", windowDays: 14, compareDays: 7, topN: 3 })).toEqual({
      ok: true,
      value: { mode: "sales", windowDays: 14, compareDays: 7, topN: 3 },
    });
  });

  it("rejects an invalid mode", () => {
    expect(parseShopifyMetricsRequest({ mode: "inventory" })).toEqual({
      ok: false,
      error: "mode must be one of: overview, sales, top_products",
    });
  });

  it("accepts a valid response payload", () => {
    const parsed = parseShopifyMetricsResponse({
      ok: true,
      text: "Metrics as of 2026-04-02T00:00:00.000Z",
      mode: "overview",
      asOf: "2026-04-02T00:00:00.000Z",
      latestDate: "2026-04-01",
      windowDays: 7,
      compareDays: 7,
      current: {
        startDate: "2026-03-26",
        endDate: "2026-04-01",
        revenueAmount: 1200,
        orders: 8,
        aovAmount: 150,
        currencyCode: "USD",
      },
      prior: {
        startDate: "2026-03-19",
        endDate: "2026-03-25",
        revenueAmount: 800,
        orders: 6,
        aovAmount: 133.33,
        currencyCode: "USD",
      },
      topProducts: [
        {
          productId: "gid://shopify/Product/1",
          title: "AgentPi Starter",
          unitsSold: 4,
          revenueAmount: 596,
          currencyCode: "USD",
        },
      ],
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.topProducts[0]?.title).toBe("AgentPi Starter");
    }
  });
});
