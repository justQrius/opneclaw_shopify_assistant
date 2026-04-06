import { describe, expect, it, vi } from "vitest";

import {
  buildFinancePrepReport,
  financeFollowups,
  financePrep,
} from "./finance-tools.js";

const pluginConfig = {
  storeDomain: "test.myshopify.com",
  adminApiToken: { source: "env", id: "SHOPIFY_ADMIN_TOKEN" },
  timezone: "America/Toronto",
};

describe("finance tools", () => {
  it("builds a finance prep report with follow-ups and explicit unknowns", () => {
    const report = buildFinancePrepReport({
      dailyKpis: [
        {
          date: "2026-04-04",
          revenueAmount: 120,
          currencyCode: "USD",
          orders: 2,
          aovAmount: 60,
          updatedAt: "2026-04-05T10:00:00.000Z",
        },
        {
          date: "2026-04-05",
          revenueAmount: 180,
          currencyCode: "USD",
          orders: 3,
          aovAmount: 60,
          updatedAt: "2026-04-06T10:00:00.000Z",
        },
      ],
      orders: [
        {
          name: "#1001",
          createdAt: "2026-04-05T12:00:00.000Z",
          financialStatus: "PENDING",
          fulfillmentStatus: "UNFULFILLED",
          totalAmount: 80,
          currencyCode: "USD",
          totalPriceText: "$80.00",
          refunds: [],
        },
        {
          name: "#1002",
          createdAt: "2026-04-04T12:00:00.000Z",
          financialStatus: "PARTIALLY_REFUNDED",
          fulfillmentStatus: "FULFILLED",
          totalAmount: 140,
          currencyCode: "USD",
          totalPriceText: "$140.00",
          refunds: [{ createdAt: "2026-04-05T12:00:00.000Z", amount: 25, amountText: "$25.00" }],
        },
      ],
      meta: {
        lastRefreshAt: "2026-04-06T10:00:00.000Z",
        lastRefreshOk: true,
        asOf: "2026-04-06T10:00:00.000Z",
      },
      timezone: "America/Toronto",
    });

    expect(report.openingLine).toContain("Finance review");
    expect(report.paymentFollowups.length).toBeGreaterThan(0);
    expect(report.refundLine).toContain("refund");
    expect(report.unknowns.join(" ")).toContain("payout");
  });

  it("runs financePrep through a mocked Shopify client and snapshot loader", async () => {
    const clientFactory = vi.fn().mockReturnValue({
      request: vi.fn().mockResolvedValue({
        data: {
          orders: {
            nodes: [
              {
                name: "#1003",
                createdAt: "2026-04-05T12:00:00.000Z",
                displayFinancialStatus: "AUTHORIZED",
                displayFulfillmentStatus: "UNFULFILLED",
                currentTotalPriceSet: { shopMoney: { amount: "95.00", currencyCode: "USD" } },
                refunds: { nodes: [] },
              },
            ],
          },
        },
      }),
      getThrottleStatus: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    });
    const snapshotLoader = vi.fn().mockResolvedValue({
      container: {
        dailyKpis: [
          {
            date: "2026-04-05",
            revenueAmount: 95,
            currencyCode: "USD",
            orders: 1,
            aovAmount: 95,
            updatedAt: "2026-04-06T10:00:00.000Z",
          },
        ],
        topProducts: [],
        inventoryWatch: [],
        meta: {
          lastRefreshAt: "2026-04-06T10:00:00.000Z",
          lastRefreshOk: true,
          asOf: "2026-04-06T10:00:00.000Z",
        },
      },
      exists: true,
    });

    const result = await financePrep(
      { days: 7, maxOrders: 10 },
      { pluginConfig },
      {
        now: new Date("2026-04-06T12:00:00.000Z"),
        clientFactory,
        tokenResolver: vi.fn().mockResolvedValue({ value: "token" }) as never,
        snapshotLoader: snapshotLoader as never,
      },
    );

    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.financePrep",
    });
    expect(result.content[0]?.text).toContain("Finance follow-ups:");
    expect(clientFactory).toHaveBeenCalled();
  });

  it("returns finance follow-ups from the prep report", async () => {
    const clientFactory = vi.fn().mockReturnValue({
      request: vi.fn().mockResolvedValue({
        data: {
          orders: {
            nodes: [
              {
                name: "#1004",
                createdAt: "2026-04-05T12:00:00.000Z",
                displayFinancialStatus: "PENDING",
                displayFulfillmentStatus: "UNFULFILLED",
                currentTotalPriceSet: { shopMoney: { amount: "45.00", currencyCode: "USD" } },
                refunds: { nodes: [] },
              },
            ],
          },
        },
      }),
      getThrottleStatus: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    });

    const result = await financeFollowups(
      { maxItems: 3 },
      { pluginConfig },
      {
        now: new Date("2026-04-06T12:00:00.000Z"),
        clientFactory,
        tokenResolver: vi.fn().mockResolvedValue({ value: "token" }) as never,
        snapshotLoader: vi.fn().mockResolvedValue({ container: null, exists: false }) as never,
      },
    );

    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.financeFollowups",
    });
    expect(result.content[0]?.text).toContain("Operator Finance Follow-ups");
    expect(result.content[0]?.text).toContain("#1004");
  });

  it("uses safe fallbacks when snapshots and sampled orders are empty", async () => {
    const clientFactory = vi.fn().mockReturnValue({
      request: vi.fn().mockResolvedValue({
        data: {
          orders: {
            nodes: [],
          },
        },
      }),
      close: vi.fn().mockResolvedValue(undefined),
    });

    const result = await financePrep(
      { days: 999, maxOrders: 999 },
      { pluginConfig },
      {
        now: new Date("2026-04-06T12:00:00.000Z"),
        clientFactory,
        tokenResolver: vi.fn().mockResolvedValue({ value: "token" }) as never,
        snapshotLoader: vi.fn().mockResolvedValue({ container: null, exists: false }) as never,
      },
    );

    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.financePrep",
    });
    expect(result.content[0]?.text).toContain("Recent sales snapshot is unavailable");
    expect(result.content[0]?.text).toContain("No specific payment or refund follow-ups");
    expect(clientFactory.mock.results[0]?.value.request).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ first: 25 }),
    );
  });

  it("falls back to the default follow-up limit when maxItems is out of range", async () => {
    const clientFactory = vi.fn().mockReturnValue({
      request: vi.fn().mockResolvedValue({
        data: {
          orders: {
            nodes: Array.from({ length: 7 }, (_, index) => ({
              name: `#20${index + 1}`,
              createdAt: "2026-04-05T12:00:00.000Z",
              displayFinancialStatus: "PENDING",
              displayFulfillmentStatus: "UNFULFILLED",
              currentTotalPriceSet: { shopMoney: { amount: "45.00", currencyCode: "USD" } },
              refunds: [],
            })),
          },
        },
      }),
      close: vi.fn().mockResolvedValue(undefined),
    });

    const result = await financeFollowups(
      { maxItems: 999 },
      { pluginConfig },
      {
        now: new Date("2026-04-06T12:00:00.000Z"),
        clientFactory,
        tokenResolver: vi.fn().mockResolvedValue({ value: "token" }) as never,
        snapshotLoader: vi.fn().mockResolvedValue({ container: null, exists: false }) as never,
      },
    );

    expect(result.details.ok).toBe(true);
    if (!result.details.ok) {
      throw new Error("expected finance followups success");
    }
    expect(result.details.followups).toHaveLength(5);
  });

  it("returns a safe tool error when Shopify access fails", async () => {
    const result = await financePrep(
      {},
      { pluginConfig },
      {
        now: new Date("2026-04-06T12:00:00.000Z"),
        clientFactory: vi.fn().mockReturnValue({
          request: vi.fn().mockRejectedValue(new Error("shop down")),
          close: vi.fn().mockResolvedValue(undefined),
        }),
        tokenResolver: vi.fn().mockResolvedValue({ value: "token" }) as never,
        snapshotLoader: vi.fn().mockResolvedValue({ container: null, exists: false }) as never,
      },
    );

    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.financePrep",
    });
    expect(result.content[0]?.text).toContain("Operator Finance Prep");
    expect(result.content[0]?.text).toContain("shop down");
  });
});
