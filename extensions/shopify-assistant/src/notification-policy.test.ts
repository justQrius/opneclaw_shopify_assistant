import { describe, expect, it } from "vitest";

import {
  adjustDailyBriefForQuietHours,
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

  it("resolves routing profiles and route maps with deterministic ordering", () => {
    const result = resolveEffectiveNotificationPolicy(
      {
        timezone: "America/New_York",
        notifications: {
          topics: {
            "brief/daily": { atLocalTime: "06:30" },
          },
          routing: {
            profiles: [
              { id: "ops-b", to: "200", timezone: "America/Los_Angeles" },
              {
                id: "ops-a",
                to: "100",
                quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
              },
            ],
            topicRoutes: {
              "brief/daily": ["ops-b", "ops-a"],
              "alerts/evaluate": ["ops-a"],
            },
          },
        },
      },
      { legacyAlertsEnabled: true },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.policy.routing?.profiles.map((p) => p.id)).toEqual(["ops-a", "ops-b"]);
    expect(result.policy.routing?.topicRoutes["brief/daily"]).toEqual(["ops-b", "ops-a"]);
    expect(result.policy.routing?.dailyBriefTimingByProfile["ops-a"]).toMatchObject({
      baseAtLocalTime: "06:30",
      effectiveAtLocalTime: "07:00",
      adjustedForQuietHours: true,
    });
    expect(result.policy.routing?.quietHoursAdjustedProfiles).toEqual(["ops-a"]);
  });

  it("rejects routing config when topicRoutes keys are missing", () => {
    const result = resolveEffectiveNotificationPolicy({
      timezone: "America/New_York",
      notifications: {
        routing: {
          profiles: [{ id: "ops", to: "100" }],
          topicRoutes: { "brief/daily": ["ops"] },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("notifications.routing.topicRoutes.alerts/evaluate is required");
  });

  it("rejects duplicate ids in a route list", () => {
    const result = resolveEffectiveNotificationPolicy({
      timezone: "America/New_York",
      notifications: {
        routing: {
          profiles: [{ id: "ops", to: "100" }],
          topicRoutes: {
            "brief/daily": ["ops", "ops"],
            "alerts/evaluate": ["ops"],
          },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("contains duplicate profile id");
  });

  it("defaults alertsQuietMode to ignore and accepts quiet mode with quietHours", () => {
    const result = resolveEffectiveNotificationPolicy({
      timezone: "America/New_York",
      notifications: {
        routing: {
          profiles: [
            { id: "ops-a", to: "100" },
            {
              id: "ops-b",
              to: "200",
              alertsQuietMode: "defer_flush",
              quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
            },
          ],
          topicRoutes: {
            "brief/daily": ["ops-a"],
            "alerts/evaluate": ["ops-a", "ops-b"],
          },
        },
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const profiles = result.policy.routing?.profiles ?? [];
    expect(profiles.find((profile) => profile.id === "ops-a")?.alertsQuietMode).toBe("ignore");
    expect(profiles.find((profile) => profile.id === "ops-b")?.alertsQuietMode).toBe("defer_flush");
  });

  it("rejects suppress/defer quiet mode without quietHours", () => {
    const result = resolveEffectiveNotificationPolicy({
      timezone: "America/New_York",
      notifications: {
        routing: {
          profiles: [
            { id: "ops-a", to: "100", alertsQuietMode: "suppress" },
          ],
          topicRoutes: {
            "brief/daily": ["ops-a"],
            "alerts/evaluate": ["ops-a"],
          },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("quietHours is required");
  });

  it("adjusts quiet-hour schedules only when inside the quiet window", () => {
    expect(
      adjustDailyBriefForQuietHours({
        baseAtLocalTime: "06:00",
        quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
      }),
    ).toEqual({ effectiveAtLocalTime: "07:00", adjustedForQuietHours: true });

    expect(
      adjustDailyBriefForQuietHours({
        baseAtLocalTime: "10:00",
        quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
      }),
    ).toEqual({ effectiveAtLocalTime: "10:00", adjustedForQuietHours: false });
  });
});
