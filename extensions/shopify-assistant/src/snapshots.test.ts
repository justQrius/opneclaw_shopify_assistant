import { describe, expect, it } from "vitest";

import { pruneSnapshots, validateNoPII, type DailyKpiSnapshot } from "./snapshots.js";

function createDailyKpiSnapshot(dayOfMonth: number): DailyKpiSnapshot {
  const day = String(dayOfMonth).padStart(2, "0");
  const date = `2026-01-${day}`;

  return {
    date,
    revenueAmount: dayOfMonth * 10,
    currencyCode: "USD",
    orders: dayOfMonth,
    aovAmount: dayOfMonth * 2,
    updatedAt: `${date}T00:00:00.000Z`,
  };
}

describe("pruneSnapshots", () => {
  it("keeps only the most recent 30 days", () => {
    const input = Array.from({ length: 31 }, (_, i) => createDailyKpiSnapshot(i + 1)).reverse();
    const pruned = pruneSnapshots(input);

    expect(pruned).toHaveLength(30);
    expect(pruned.map((s) => s.date)).toEqual(
      Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 2).padStart(2, "0")}`),
    );
  });

  it("handles an empty array", () => {
    expect(pruneSnapshots([])).toEqual([]);
  });

  it("handles less than 30 days", () => {
    const input = [createDailyKpiSnapshot(3), createDailyKpiSnapshot(1), createDailyKpiSnapshot(2)];
    const pruned = pruneSnapshots(input);

    expect(pruned).toBe(input);
    expect(pruned).toEqual(input);
  });
});

describe("validateNoPII", () => {
  it("returns true for valid data", () => {
    const data = {
      meta: {
        lastRefreshAt: "2026-02-01T00:00:00.000Z",
        lastRefreshOk: true,
        asOf: "2026-02-01T00:00:00.000Z",
      },
      dailyKpis: [
        {
          date: "2026-02-01",
          revenueAmount: 123.45,
          currencyCode: "USD",
          orders: 7,
          aovAmount: 17.64,
          updatedAt: "2026-02-01T00:00:00.000Z",
        },
      ],
      topProducts: [
        {
          productId: "gid://shopify/Product/1",
          title: "Hat",
          unitsSold: 3,
          revenueAmount: 60,
          currencyCode: "USD",
          updatedAt: "2026-02-01T00:00:00.000Z",
        },
      ],
      inventoryWatch: [],
      notes: ["alice@example.com", "+15555555555"],
    };

    expect(validateNoPII(data)).toBe(true);
  });

  it("returns false when an email key is present", () => {
    expect(validateNoPII({ email: "alice@example.com" })).toBe(false);
  });

  it("returns false when a name key is present", () => {
    expect(validateNoPII({ name: "Alice" })).toBe(false);
  });

  it("returns false when an address key is present", () => {
    expect(validateNoPII({ address: "123 Main St" })).toBe(false);
  });

  it("returns false when a phone key is present", () => {
    expect(validateNoPII({ phone: "+15550001234" })).toBe(false);
  });

  it("recursively checks nested objects", () => {
    const nested = {
      meta: { asOf: "2026-02-01T00:00:00.000Z" },
      outer: {
        inner: {
          contact: {
            phoneNumber: "+15550001234",
          },
        },
      },
    };

    expect(validateNoPII(nested)).toBe(false);
  });
});
