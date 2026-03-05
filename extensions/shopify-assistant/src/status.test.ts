import { beforeEach, describe, expect, it, vi } from "vitest";

const ensureStorageLayoutMock = vi.hoisted(() => vi.fn());
const readJsonFileMock = vi.hoisted(() => vi.fn());
const resolveStateDirMock = vi.hoisted(() => vi.fn(() => "/mock-state"));
const resolveSecretRefMock = vi.hoisted(() => vi.fn());
const createShopifyClientMock = vi.hoisted(() => vi.fn());
const readAuditEventsMock = vi.hoisted(() => vi.fn());
const readNotificationPolicyLastApplyReportMock = vi.hoisted(() => vi.fn());

vi.mock("./storage.js", () => ({
  ensureStorageLayout: ensureStorageLayoutMock,
  readJsonFile: readJsonFileMock,
  resolveStateDir: resolveStateDirMock,
}));

vi.mock("./secrets.js", () => ({
  resolveSecretRef: resolveSecretRefMock,
}));

vi.mock("./client.js", () => ({
  createShopifyClient: createShopifyClientMock,
  ShopifyClientError: class ShopifyClientError extends Error {},
}));

vi.mock("./audit.js", () => ({
  readAuditEvents: readAuditEventsMock,
}));

vi.mock("./notification-policy-ops.js", () => ({
  readNotificationPolicyLastApplyReport: readNotificationPolicyLastApplyReportMock,
}));

import { status } from "./status.js";

function baseConfig(overrides: Record<string, unknown> = {}) {
  return {
    storeDomain: "test.myshopify.com",
    adminApiToken: { source: "env", id: "SHOPIFY_ADMIN_TOKEN" },
    delivery: { to: "123", channel: "telegram" },
    timezone: "America/New_York",
    ...overrides,
  };
}

describe("status notifications contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    ensureStorageLayoutMock.mockResolvedValue({
      baseDir: "/mock-state/shopify-assistant/test.myshopify.com",
      snapshotsDir: "/mock-state/shopify-assistant/test.myshopify.com/snapshots",
      auditDir: "/mock-state/shopify-assistant/test.myshopify.com/audit",
    });

    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (filePath.endsWith("meta.json")) {
        return {
          exists: true,
          value: {
            lastRefreshAt: "2026-03-04T00:00:00.000Z",
            asOf: "2026-03-04T00:00:00.000Z",
          },
        };
      }
      if (filePath.endsWith("latest.json")) {
        return {
          exists: true,
          value: {
            inventoryWatch: [{ onHand: 2 }, { onHand: 12 }],
          },
        };
      }
      if (filePath.endsWith("cron-jobs.json")) {
        return { exists: false, value: fallback };
      }
      if (filePath.endsWith("cron-state.json")) {
        return {
          exists: true,
          value: {
            version: 1,
            jobs: { refresh: "r1", dailyBrief: "d1", alerts: "a1" },
          },
        };
      }
      return { exists: false, value: fallback };
    });

    resolveSecretRefMock.mockResolvedValue({ value: "token" });
    createShopifyClientMock.mockReturnValue({
      request: vi.fn().mockResolvedValue({ data: { shop: { id: "gid://shopify/Shop/1" } } }),
      close: vi.fn().mockResolvedValue(undefined),
    });
    readNotificationPolicyLastApplyReportMock.mockResolvedValue({
      path: "/mock-state/shopify-assistant/test.myshopify.com/notification-policy-last-apply.json",
      exists: false,
      report: null,
    });
  });

  it("includes notification policy, cron bindings, and webhook signal aggregates", async () => {
    readAuditEventsMock.mockResolvedValue([
      {
        ts: "2026-03-04T12:00:00.000Z",
        kind: "webhook",
        ok: true,
        data: { topic: "orders/create", policyTopic: "webhook/orders/create", processed: true },
      },
      {
        ts: "2026-03-04T12:05:00.000Z",
        kind: "webhook",
        ok: true,
        data: { topic: "orders/create", policyTopic: "webhook/orders/create", processed: false },
      },
      {
        ts: "2026-03-04T12:10:00.000Z",
        kind: "webhook",
        ok: true,
        data: { topic: "mystery/topic", policyTopic: "webhook/unknown", processed: true },
      },
    ]);

    const response = await status(
      { stateDir: "/tmp/test-state" },
      {
        pluginConfig: baseConfig({
          notifications: {
            topics: {
              webhook: {
                defaultMode: "track",
                topics: { unknown: "off" },
              },
            },
          },
        }),
      },
    );
    const details = response.details as {
      notifications?: {
        effectivePolicy: Record<string, string>;
        cronBindings: {
          refresh: { installed: boolean };
          dailyBrief: { installed: boolean };
          alerts: { installed: boolean };
        };
        webhookSignals24h: Record<string, number>;
        webhookLastSeenAt: Record<string, string>;
        webhookSignalsTruncated?: boolean;
        lastPolicyApplyAt?: string;
        lastPolicyApplyChanged?: boolean;
        alertsQuietModesByProfile?: Record<string, string>;
        alertsQuietQueue?: { queuedProfiles: string[]; totalSuppressed: number; oldestQueuedAt?: string };
      };
    };

    expect(details.notifications?.effectivePolicy["brief/daily"]).toBe("cron");
    expect(details.notifications?.cronBindings.refresh.installed).toBe(true);
    expect(details.notifications?.cronBindings.dailyBrief.installed).toBe(true);
    expect(details.notifications?.cronBindings.alerts.installed).toBe(true);
    expect(details.notifications?.webhookSignals24h["webhook/orders/create"]).toBe(1);
    expect(details.notifications?.webhookSignals24h["webhook/unknown"]).toBeUndefined();
    expect(details.notifications?.webhookLastSeenAt["webhook/orders/create"]).toBe(
      "2026-03-04T12:05:00.000Z",
    );
    expect(details.notifications?.webhookSignalsTruncated).toBeUndefined();
    expect(details.notifications?.lastPolicyApplyAt).toBeUndefined();
    expect(details.notifications?.lastPolicyApplyChanged).toBeUndefined();
    expect(details.notifications?.alertsQuietModesByProfile).toBeUndefined();
    expect(details.notifications?.alertsQuietQueue).toBeUndefined();
  });

  it("marks webhook signals as truncated when audit query hits limit", async () => {
    readAuditEventsMock.mockResolvedValue(
      Array.from({ length: 5000 }, (_, i) => ({
        ts: `2026-03-04T12:${String(i % 60).padStart(2, "0")}:00.000Z`,
        kind: "webhook",
        ok: true,
        data: { topic: "orders/create", policyTopic: "webhook/orders/create", processed: true },
      })),
    );

    const response = await status(
      { stateDir: "/tmp/test-state" },
      { pluginConfig: baseConfig() },
    );
    const details = response.details as {
      notifications?: { webhookSignalsTruncated?: boolean; webhookSignals24h: Record<string, number> };
    };

    expect(details.notifications?.webhookSignalsTruncated).toBe(true);
    expect(details.notifications?.webhookSignals24h["webhook/orders/create"]).toBe(5000);
  });

  it("re-normalizes arbitrary policyTopic values to canonical keys", async () => {
    readAuditEventsMock.mockResolvedValue([
      {
        ts: "2026-03-04T12:00:00.000Z",
        kind: "webhook",
        ok: true,
        data: { topic: "products/update", policyTopic: "webhook/Products/Update", processed: true },
      },
      {
        ts: "2026-03-04T12:01:00.000Z",
        kind: "webhook",
        ok: true,
        data: { topic: "random/topic", policyTopic: "webhook/orders/paid", processed: true },
      },
    ]);

    const response = await status(
      { stateDir: "/tmp/test-state" },
      { pluginConfig: baseConfig() },
    );
    const details = response.details as {
      notifications?: { webhookSignals24h: Record<string, number>; webhookLastSeenAt: Record<string, string> };
    };

    expect(details.notifications?.webhookSignals24h["webhook/products/update"]).toBe(1);
    expect(details.notifications?.webhookSignals24h["webhook/orders/paid"]).toBeUndefined();
    expect(details.notifications?.webhookSignals24h["webhook/unknown"]).toBe(1);
    expect(details.notifications?.webhookLastSeenAt["webhook/unknown"]).toBe(
      "2026-03-04T12:01:00.000Z",
    );
  });

  it("includes routing summary fields when notifications.routing is configured", async () => {
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (filePath.endsWith("meta.json")) {
        return {
          exists: true,
          value: {
            lastRefreshAt: "2026-03-04T00:00:00.000Z",
            asOf: "2026-03-04T00:00:00.000Z",
          },
        };
      }
      if (filePath.endsWith("latest.json")) {
        return { exists: true, value: { inventoryWatch: [] } };
      }
      if (filePath.endsWith("cron-state.json")) {
        return {
          exists: true,
          value: {
            version: 2,
            jobs: {
              refresh: "r1",
              dailyBriefByProfile: { "ops-day": "d1", owner: "d2" },
              alertsByProfile: { "ops-day": "a1" },
            },
          },
        };
      }
      return { exists: false, value: fallback };
    });
    readAuditEventsMock.mockResolvedValue([]);
    readNotificationPolicyLastApplyReportMock.mockResolvedValue({
      path: "/mock-state/shopify-assistant/test.myshopify.com/notification-policy-last-apply.json",
      exists: true,
      report: {
        version: 2,
        appliedAt: "2026-03-05T01:23:45.000Z",
        storeKey: "test.myshopify.com",
        planFingerprint: "abc",
        bindings: {
          refresh: { enabled: true, everyHours: 6 },
          dailyBriefByProfile: {
            "ops-day": { enabled: true, atLocalTime: "07:00", timezone: "America/New_York" },
            owner: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
          },
          alertsByProfile: { "ops-day": { enabled: true, everyMinutes: 60 } },
        },
        jobIds: {
          refresh: "r1",
          dailyBriefByProfile: { "ops-day": "d1", owner: "d2" },
          alertsByProfile: { "ops-day": "a1" },
        },
        changed: true,
        warnings: [],
      },
    });

    const response = await status(
      { stateDir: "/tmp/test-state" },
      {
        pluginConfig: baseConfig({
          notifications: {
            topics: {
              "brief/daily": { mode: "cron", atLocalTime: "06:30" },
              "alerts/evaluate": { mode: "cron", everyMinutes: 60 },
            },
            routing: {
              profiles: [
                {
                  id: "ops-day",
                  channel: "telegram",
                  to: "123",
                  timezone: "America/New_York",
                  quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
                },
                { id: "owner", channel: "telegram", to: "456" },
              ],
              topicRoutes: {
                "brief/daily": ["ops-day", "owner"],
                "alerts/evaluate": ["ops-day"],
              },
            },
          },
        }),
      },
    );
    const details = response.details as {
      notifications?: {
        cronBindings: { dailyBrief: { installed: boolean }; alerts: { installed: boolean } };
        routingProfiles?: string[];
        topicRoutes?: { briefDaily: string[]; alertsEvaluate: string[] };
        quietHoursAdjustedProfiles?: string[];
        alertsQuietModesByProfile?: Record<string, string>;
        alertsQuietQueue?: { queuedProfiles: string[]; totalSuppressed: number; oldestQueuedAt?: string };
      };
    };

    expect(details.notifications?.cronBindings.dailyBrief.installed).toBe(true);
    expect(details.notifications?.cronBindings.alerts.installed).toBe(true);
    expect(details.notifications?.routingProfiles).toEqual(["ops-day", "owner"]);
    expect(details.notifications?.topicRoutes).toEqual({
      briefDaily: ["ops-day", "owner"],
      alertsEvaluate: ["ops-day"],
    });
    expect(details.notifications?.quietHoursAdjustedProfiles).toEqual(["ops-day"]);
    expect(details.notifications?.alertsQuietModesByProfile).toEqual({
      "ops-day": "ignore",
      owner: "ignore",
    });
    expect(details.notifications?.alertsQuietQueue).toEqual({
      queuedProfiles: [],
      totalSuppressed: 0,
    });
  });

  it("includes quiet queue summary when queued entries exist", async () => {
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (filePath.endsWith("meta.json")) {
        return {
          exists: true,
          value: {
            lastRefreshAt: "2026-03-04T00:00:00.000Z",
            asOf: "2026-03-04T00:00:00.000Z",
          },
        };
      }
      if (filePath.endsWith("latest.json")) {
        return { exists: true, value: { inventoryWatch: [] } };
      }
      if (filePath.endsWith("cron-state.json")) {
        return {
          exists: true,
          value: {
            version: 2,
            jobs: {
              refresh: "r1",
              dailyBriefByProfile: { "ops-day": "d1" },
              alertsByProfile: { "ops-day": "a1" },
              alertsFlushByProfile: { "ops-day": "f1" },
            },
          },
        };
      }
      if (filePath.endsWith("alerts-quiet-queue.json")) {
        return {
          exists: true,
          value: {
            version: 1,
            profiles: {
              "ops-day": {
                firstQueuedAt: "2026-03-04T08:00:00.000Z",
                lastQueuedAt: "2026-03-04T08:15:00.000Z",
                suppressedCount: 3,
                rules: ["low_stock"],
                sampleMessages: ["Low stock"],
              },
              owner: {
                firstQueuedAt: "2026-03-04T09:00:00.000Z",
                lastQueuedAt: "2026-03-04T09:05:00.000Z",
                suppressedCount: 2,
                rules: ["sales_drop"],
                sampleMessages: ["Sales drop"],
              },
            },
          },
        };
      }
      return { exists: false, value: fallback };
    });
    readAuditEventsMock.mockResolvedValue([]);

    const response = await status(
      { stateDir: "/tmp/test-state" },
      {
        pluginConfig: baseConfig({
          notifications: {
            routing: {
              profiles: [
                {
                  id: "ops-day",
                  channel: "telegram",
                  to: "123",
                  alertsQuietMode: "defer_flush",
                  quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
                },
                { id: "owner", channel: "telegram", to: "456", alertsQuietMode: "suppress", quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" } },
              ],
              topicRoutes: {
                "brief/daily": ["ops-day"],
                "alerts/evaluate": ["ops-day", "owner"],
              },
            },
          },
        }),
      },
    );

    const details = response.details as {
      notifications?: {
        alertsQuietModesByProfile?: Record<string, string>;
        alertsQuietQueue?: { queuedProfiles: string[]; totalSuppressed: number; oldestQueuedAt?: string };
      };
    };

    expect(details.notifications?.alertsQuietModesByProfile).toEqual({
      "ops-day": "defer_flush",
      owner: "suppress",
    });
    expect(details.notifications?.alertsQuietQueue).toEqual({
      queuedProfiles: ["ops-day", "owner"],
      oldestQueuedAt: "2026-03-04T08:00:00.000Z",
      totalSuppressed: 5,
    });
  });

  it("includes last policy apply metadata when report exists", async () => {
    readAuditEventsMock.mockResolvedValue([]);
    readNotificationPolicyLastApplyReportMock.mockResolvedValue({
      path: "/mock-state/shopify-assistant/test.myshopify.com/notification-policy-last-apply.json",
      exists: true,
      report: {
        version: 1,
        appliedAt: "2026-03-05T01:23:45.000Z",
        storeKey: "test.myshopify.com",
        planFingerprint: "abc",
        bindings: {
          refresh: { enabled: true, everyHours: 6 },
          dailyBrief: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
          alerts: { enabled: true, everyMinutes: 60 },
        },
        jobIds: { refresh: "r1", dailyBrief: "d1", alerts: "a1" },
        changed: false,
        warnings: [],
      },
    });

    const response = await status(
      { stateDir: "/tmp/test-state" },
      { pluginConfig: baseConfig() },
    );
    const details = response.details as {
      notifications?: { lastPolicyApplyAt?: string; lastPolicyApplyChanged?: boolean };
    };

    expect(details.notifications?.lastPolicyApplyAt).toBe("2026-03-05T01:23:45.000Z");
    expect(details.notifications?.lastPolicyApplyChanged).toBe(false);
  });
});
