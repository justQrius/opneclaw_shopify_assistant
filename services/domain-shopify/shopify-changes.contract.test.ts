import { describe, expect, it } from "vitest";

import { parseShopifyChangesRequest, parseShopifyChangesResponse } from "../../shared/contracts/shopify-changes.js";

describe("shopify changes contract", () => {
  it("accepts a valid request", () => {
    const parsed = parseShopifyChangesRequest({ focus: "inventory" });
    expect(parsed).toEqual({ ok: true, value: { focus: "inventory" } });
  });

  it("rejects an invalid focus", () => {
    const parsed = parseShopifyChangesRequest({ focus: "orders" });
    expect(parsed).toEqual({
      ok: false,
      error: "focus must be one of: overview, sales, inventory, issues",
    });
  });

  it("accepts a valid response", () => {
    const parsed = parseShopifyChangesResponse({
      ok: true,
      text: "Changes as of 2026-04-02T00:00:00.000Z",
      focus: "overview",
      asOf: "2026-04-02T00:00:00.000Z",
      currentDate: "2026-04-02",
      previousDate: "2026-04-01",
      revenueDeltaAmount: 50,
      ordersDelta: 1,
      lowStockDelta: -1,
      outOfStockDelta: 0,
      newIssueTitles: ["1 watched variant is out of stock."],
      resolvedIssueTitles: [],
      warnings: ["Prior brief context is not available yet."],
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.focus).toBe("overview");
      expect(parsed.value.newIssueTitles[0]).toContain("out of stock");
    }
  });
});
