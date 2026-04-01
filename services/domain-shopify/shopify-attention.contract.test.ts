import { describe, expect, it } from "vitest";

import {
  parseShopifyAttentionRequest,
  parseShopifyAttentionResponse,
} from "../../shared/contracts/shopify-attention.js";

describe("shopify-attention contract", () => {
  it("defaults the request shape", () => {
    expect(parseShopifyAttentionRequest({})).toEqual({
      ok: true,
      value: { orderAgeHours: 48 },
    });
  });

  it("rejects an out-of-range order age threshold", () => {
    expect(parseShopifyAttentionRequest({ orderAgeHours: 999 })).toEqual({
      ok: false,
      error: "orderAgeHours must be between 1 and 168",
    });
  });

  it("accepts a valid response payload", () => {
    const parsed = parseShopifyAttentionResponse({
      ok: true,
      text: "Store needs attention today.\n\nAttention Now:\n- [Critical] 2 open orders are aging past 48h.",
      openingLine: "Store needs attention today.",
      recommendedActions: ["Review fulfillment on #1001 and #1002 first."],
      issues: [
        {
          kind: "unfulfilled_order_aging",
          severity: "critical",
          title: "2 open orders are aging past 48h.",
          evidence: "Oldest open orders: #1001 (3d old), #1002 (2d old).",
          recommendation: "Review fulfillment on #1001 and #1002 first.",
        },
      ],
      asOf: "2026-04-01T00:00:00.000Z",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.issues[0]?.kind).toBe("unfulfilled_order_aging");
    }
  });
});
