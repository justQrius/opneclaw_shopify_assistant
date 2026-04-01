import { describe, expect, it } from "vitest";

import type { DailyKpiSnapshot, InventoryWatchSnapshot, SnapshotMeta } from "./snapshots.js";
import {
  buildOperatorAttentionReport,
  deriveOperatorIssues,
  renderOperatorAttentionText,
  type OperatorOpenOrder,
} from "./operator.js";

const META: SnapshotMeta = {
  lastRefreshAt: "2026-04-01T10:00:00.000Z",
  lastRefreshOk: true,
  asOf: "2026-04-01T10:00:00.000Z",
};

function makeDailyKpis(): DailyKpiSnapshot[] {
  return [
    {
      date: "2026-03-31",
      revenueAmount: 120,
      currencyCode: "USD",
      orders: 2,
      aovAmount: 60,
      updatedAt: "2026-04-01T10:00:00.000Z",
    },
    {
      date: "2026-03-30",
      revenueAmount: 210,
      currencyCode: "USD",
      orders: 4,
      aovAmount: 52.5,
      updatedAt: "2026-04-01T10:00:00.000Z",
    },
    {
      date: "2026-03-24",
      revenueAmount: 320,
      currencyCode: "USD",
      orders: 6,
      aovAmount: 53.33,
      updatedAt: "2026-04-01T10:00:00.000Z",
    },
  ];
}

function makeInventoryWatch(): InventoryWatchSnapshot[] {
  return [
    {
      variantId: "gid://shopify/ProductVariant/1",
      productId: "gid://shopify/Product/1",
      productTitle: "Green Hoodie",
      variantTitle: "Small",
      onHand: 0,
      updatedAt: "2026-04-01T10:00:00.000Z",
    },
    {
      variantId: "gid://shopify/ProductVariant/2",
      productId: "gid://shopify/Product/2",
      productTitle: "Daily Greens",
      variantTitle: "Default Title",
      onHand: 3,
      updatedAt: "2026-04-01T10:00:00.000Z",
    },
  ];
}

function makeOpenOrders(): OperatorOpenOrder[] {
  return [
    {
      name: "#1042",
      createdAt: "2026-03-29T08:00:00.000Z",
      totalPriceText: "$120.00",
      customerFirstName: "Ava",
      fulfillmentStatus: "UNFULFILLED",
      lineItemCount: 2,
    },
    {
      name: "#1043",
      createdAt: "2026-04-01T05:00:00.000Z",
      totalPriceText: "$65.00",
      customerFirstName: "Ben",
      fulfillmentStatus: "UNFULFILLED",
      lineItemCount: 1,
    },
  ];
}

describe("operator attention derivation", () => {
  it("derives the first operator issues deterministically", () => {
    const issues = deriveOperatorIssues({
      dailyKpis: makeDailyKpis(),
      inventoryWatch: makeInventoryWatch(),
      openOrders: makeOpenOrders(),
      lowStockThreshold: 5,
      timezone: "America/Toronto",
      now: new Date("2026-04-01T12:00:00.000Z"),
      orderAgeHours: 48,
    });

    expect(issues.map((issue) => issue.kind)).toEqual([
      "unfulfilled_order_aging",
      "inventory_out_of_stock",
      "sales_change",
      "inventory_low_stock",
    ]);
    expect(issues[0]?.severity).toBe("critical");
    expect(issues[0]?.title).toContain("aging past 48h");
  });

  it("builds an operator report with opening line and recommendations", () => {
    const report = buildOperatorAttentionReport({
      dailyKpis: makeDailyKpis(),
      inventoryWatch: makeInventoryWatch(),
      openOrders: makeOpenOrders(),
      lowStockThreshold: 5,
      timezone: "America/Toronto",
      meta: META,
      now: new Date("2026-04-01T12:00:00.000Z"),
    });

    expect(report.openingLine).toBe("Store needs attention today.");
    expect(report.recommendedActions.length).toBeGreaterThan(0);
    expect(renderOperatorAttentionText(report)).toContain("Attention Now:");
    expect(renderOperatorAttentionText(report)).toContain("Recommended next actions:");
  });

  it("renders a stable no-issues report", () => {
    const report = buildOperatorAttentionReport({
      dailyKpis: [],
      inventoryWatch: [],
      openOrders: [],
      lowStockThreshold: 5,
      timezone: "America/Toronto",
      meta: META,
      now: new Date("2026-04-01T12:00:00.000Z"),
    });

    expect(report.openingLine).toBe("Store looks stable right now.");
    expect(report.recommendedActions).toEqual(["No urgent action needed right now. Keep monitoring the next sync."]);
    expect(renderOperatorAttentionText(report)).toContain("No immediate issues detected");
  });
});
