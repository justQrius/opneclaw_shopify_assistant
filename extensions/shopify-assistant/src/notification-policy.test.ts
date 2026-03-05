import { describe, expect, it } from "vitest";

import {
  mapShopifyTopicToPolicyTopic,
  resolveEffectiveNotificationPolicy,
  webhookModeForTopic,
} from "./notification-policy.js";

describe("notification policy", () => {
  it("returns defaults when notifications config is absent", () => {
    const result = resolveEffectiveNotificationPolicy(
      {},
      { defaultBriefAtLocalTime: "09:15", legacyAlertsEnabled: true },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.policy.briefDaily.mode).toBe("cron");
    expect(result.policy.briefDaily.atLocalTime).toBe("09:15");
    expect(result.policy.alertsEvaluate.mode).toBe("cron");
    expect(result.policy.alertsEvaluate.everyMinutes).toBe(60);
    expect(result.policy.webhook.topics["orders/create"]).toBe("track");
  });

  it("applies notifications overrides and per-topic webhook modes", () => {
    const result = resolveEffectiveNotificationPolicy(
      {
        notifications: {
          topics: {
            "brief/daily": { mode: "off", atLocalTime: "07:30" },
            "alerts/evaluate": { mode: "cron", everyMinutes: 45 },
            webhook: {
              defaultMode: "off",
              topics: {
                "orders/create": "track",
                unknown: "track",
              },
            },
          },
        },
      },
      { defaultBriefAtLocalTime: "09:00", legacyAlertsEnabled: true },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.policy.briefDaily.mode).toBe("off");
    expect(result.policy.briefDaily.atLocalTime).toBe("07:30");
    expect(result.policy.alertsEvaluate.everyMinutes).toBe(45);
    expect(result.policy.webhook.topics["orders/create"]).toBe("track");
    expect(result.policy.webhook.topics["orders/updated"]).toBe("off");
    expect(webhookModeForTopic(result.policy, "webhook/orders/create")).toBe("track");
    expect(webhookModeForTopic(result.policy, "webhook/orders/updated")).toBe("off");
  });

  it("forces alerts off when legacy alerts.enabled is false", () => {
    const result = resolveEffectiveNotificationPolicy(
      {
        notifications: {
          topics: {
            "alerts/evaluate": { mode: "cron", everyMinutes: 30 },
          },
        },
      },
      { legacyAlertsEnabled: false },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.policy.alertsEvaluate.mode).toBe("off");
  });

  it("rejects invalid everyMinutes bounds", () => {
    const result = resolveEffectiveNotificationPolicy({
      notifications: {
        topics: {
          "alerts/evaluate": { everyMinutes: 3 },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("everyMinutes");
  });

  it("maps Shopify topics to normalized policy topics", () => {
    expect(mapShopifyTopicToPolicyTopic("orders/create")).toBe("webhook/orders/create");
    expect(mapShopifyTopicToPolicyTopic(" ORDERS/UPDATED ")).toBe(
      "webhook/orders/updated",
    );
    expect(mapShopifyTopicToPolicyTopic("products/update")).toBe(
      "webhook/products/update",
    );
    expect(mapShopifyTopicToPolicyTopic("app/uninstalled")).toBe(
      "webhook/app/uninstalled",
    );
    expect(mapShopifyTopicToPolicyTopic("something/new")).toBe("webhook/unknown");
  });
});
