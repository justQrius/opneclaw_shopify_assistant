import { describe, expect, it } from "vitest";

import { buildBriefContinuityLine, buildDailyBriefText } from "./brief.js";

describe("daily brief rendering", () => {
  it("renders operator-style framing and attention content", () => {
    const text = buildDailyBriefText({
      storeDomain: "test.myshopify.com",
      revenueLine: "$120.00 (-$200.00, -62.5% vs $320.00)",
      ordersLine: "2 (-4, -66.7% vs 6)",
      aovLine: "$60.00",
      weekToDateRevenueText: "$330.00",
      topProductsLines: ["Green Hoodie — 8 units"],
      attentionText: [
        "Store needs attention today.",
        "",
        "Attention Now:",
        "- [Critical] 1 watched variant is out of stock.",
        "  Evidence: Out now: Green Hoodie — Small.",
        "",
        "Recommended next actions:",
        "- Restock Green Hoodie — Small, or pause promotion if supply is constrained.",
        "",
        "Data as of: 2026-04-01 06:00 (America/Toronto)",
      ].join("\n"),
      asOfText: "2026-04-01 06:00 (America/Toronto)",
    });

    expect(text).toContain(
      "Morning. I checked the latest store snapshot, open orders, and watched inventory for test.myshopify.com.",
    );
    expect(text).toContain("Store needs attention today.");
    expect(text).toContain("Performance snapshot:");
    expect(text).toContain("If you want me to drill in");
  });

  it("renders a continuity line when yesterday's top issue still matters", () => {
    const continuityLine = buildBriefContinuityLine({
      previous: {
        version: 1,
        generatedAt: "2026-04-01T10:00:00.000Z",
        openingLine: "Store needs attention today.",
        topIssueTitle: "8 open orders are aging past 48h.",
        issueTitles: ["8 open orders are aging past 48h."],
      },
      currentOpeningLine: "Store needs attention today.",
      currentIssueTitles: ["8 open orders are aging past 48h."],
    });

    expect(continuityLine).toBe("Yesterday I flagged the same top issue: 8 open orders are aging past 48h.");
  });
});
