import { beforeEach, describe, expect, it, vi } from "vitest";

import { resolveEffectiveNotificationPolicy } from "./notification-policy.js";

const ensureStorageLayoutMock = vi.hoisted(() => vi.fn());
const readJsonFileMock = vi.hoisted(() => vi.fn());
const resolveStateDirMock = vi.hoisted(() => vi.fn(() => "/mock-state"));
const resolveStorageLayoutMock = vi.hoisted(() => vi.fn());
const withLockMock = vi.hoisted(() => vi.fn());
const writeJsonFileMock = vi.hoisted(() => vi.fn());

vi.mock("./storage.js", () => ({
  ensureStorageLayout: ensureStorageLayoutMock,
  readJsonFile: readJsonFileMock,
  resolveStateDir: resolveStateDirMock,
  resolveStorageLayout: resolveStorageLayoutMock,
  withLock: withLockMock,
  writeJsonFile: writeJsonFileMock,
}));

import {
  computeNotificationPolicyApplyChanged,
  computeNotificationPolicyDriftHints,
  createNotificationPolicyPlan,
  extractAppliedCronBindings,
  readNotificationPolicyLastApplyReport,
  resolveInstallCronArgsFromConfig,
  writeNotificationPolicyLastApplyReport,
} from "./notification-policy-ops.js";

function baseConfig(overrides: Record<string, unknown> = {}) {
  return {
    storeDomain: "test.myshopify.com",
    delivery: { to: "12345", channel: "telegram" },
    timezone: "America/New_York",
    refresh: { everyHours: 4 },
    ...overrides,
  };
}

function buildPolicy() {
  const result = resolveEffectiveNotificationPolicy(
    {
      notifications: {
        topics: {
          "brief/daily": { mode: "cron", atLocalTime: "08:30" },
          "alerts/evaluate": { mode: "cron", everyMinutes: 45 },
        },
      },
    },
    {
      defaultBriefAtLocalTime: "09:00",
      legacyAlertsEnabled: true,
    },
  );
  if (!result.ok) throw new Error(result.error);
  return result.policy;
}

function buildRoutingPolicy() {
  const result = resolveEffectiveNotificationPolicy(
    {
      timezone: "America/New_York",
      notifications: {
        topics: {
          "brief/daily": { mode: "cron", atLocalTime: "06:30" },
          "alerts/evaluate": { mode: "cron", everyMinutes: 30 },
        },
        routing: {
          profiles: [
            {
              id: "ops-day",
              channel: "telegram",
              to: "111",
              timezone: "America/New_York",
              alertsQuietMode: "defer_flush",
              quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
            },
            {
              id: "owner",
              channel: "telegram",
              to: "222",
            },
          ],
          topicRoutes: {
            "brief/daily": ["ops-day", "owner"],
            "alerts/evaluate": ["ops-day"],
          },
        },
      },
    },
    {
      defaultBriefAtLocalTime: "09:00",
      legacyAlertsEnabled: true,
    },
  );
  if (!result.ok) throw new Error(result.error);
  return result.policy;
}

describe("notification-policy-ops", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveStorageLayoutMock.mockImplementation(
      (storeKey: string, options?: { stateDir?: string }) => ({
        baseDir: `${options?.stateDir ?? "/mock-state"}/shopify-assistant/${storeKey}`,
        snapshotsDir: `${options?.stateDir ?? "/mock-state"}/shopify-assistant/${storeKey}/snapshots`,
        auditDir: `${options?.stateDir ?? "/mock-state"}/shopify-assistant/${storeKey}/audit`,
      }),
    );
    ensureStorageLayoutMock.mockImplementation(
      async (storeKey: string, options?: { stateDir?: string }) => ({
        baseDir: `${options?.stateDir ?? "/mock-state"}/shopify-assistant/${storeKey}`,
        snapshotsDir: `${options?.stateDir ?? "/mock-state"}/shopify-assistant/${storeKey}/snapshots`,
        auditDir: `${options?.stateDir ?? "/mock-state"}/shopify-assistant/${storeKey}/audit`,
      }),
    );
    readJsonFileMock.mockImplementation(async (_filePath: string, fallback: unknown) => ({
      exists: false,
      value: fallback,
    }));
    withLockMock.mockImplementation(async (_filePath: string, fn: () => Promise<unknown>) => fn());
    writeJsonFileMock.mockResolvedValue(undefined);
  });

  it("resolves install args from config and policy defaults", () => {
    const policy = buildPolicy();
    const merged = resolveInstallCronArgsFromConfig({}, baseConfig(), policy);

    expect(merged.storeKey).toBe("test.myshopify.com");
    expect(merged.chatId).toBe("12345");
    expect(merged.channel).toBe("telegram");
    expect(merged.refreshEveryHours).toBe(4);
    expect(merged.dailyBriefAtLocalTime).toBe("08:30");
    expect(merged.dailyBriefEnabled).toBe(true);
    expect(merged.alertsEnabled).toBe(true);
    expect(merged.alertsEveryMinutes).toBe(45);
  });

  it("resolves routed install args when routing is enabled", () => {
    const policy = buildRoutingPolicy();
    const merged = resolveInstallCronArgsFromConfig({}, baseConfig(), policy);

    expect(merged.routing?.profiles.map((profile) => profile.id)).toEqual(["ops-day", "owner"]);
    expect(merged.routing?.profiles.find((profile) => profile.id === "ops-day")?.dailyBriefAtLocalTime).toBe("07:00");
    expect(merged.routing?.topicRoutes).toEqual({
      briefDaily: ["ops-day", "owner"],
      alertsEvaluate: ["ops-day"],
    });
  });

  it("builds deterministic plan with existing cron job IDs", async () => {
    const policy = buildPolicy();
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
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

    const first = await createNotificationPolicyPlan({
      config: baseConfig(),
      policy,
      installArgs: { stateDir: "/tmp/a" },
    });
    const second = await createNotificationPolicyPlan({
      config: baseConfig(),
      policy,
      installArgs: { stateDir: "/tmp/a" },
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(first.plan.planFingerprint).toBe(second.plan.planFingerprint);
    expect(first.plan.planFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(first.plan.plannedCronBindings.refresh.installed).toBe(true);
    expect(first.plan.plannedCronBindings.refresh.existingJobId).toBe("r1");
    expect(first.plan.plannedCronBindings.dailyBrief.existingJobId).toBe("d1");
    expect(first.plan.plannedCronBindings.alerts.existingJobId).toBe("a1");
    expect(first.plan.currentCronJobIds).toEqual({
      refresh: "r1",
      dailyBrief: "d1",
      alerts: "a1",
    });
    expect(first.plan.cronStateMissing).toBe(false);
  });

  it("includes routing metadata and quiet-hours warnings in plan output", async () => {
    const policy = buildRoutingPolicy();
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (filePath.endsWith("cron-state.json")) {
        return {
          exists: true,
          value: {
            version: 2,
            jobs: {
              refresh: "r1",
              dailyBriefByProfile: { "ops-day": "d1", owner: "d2" },
              alertsByProfile: { "ops-day": "a1" },
              alertsFlushByProfile: { "ops-day": "f1" },
            },
          },
        };
      }
      return { exists: false, value: fallback };
    });

    const result = await createNotificationPolicyPlan({
      config: baseConfig(),
      policy,
      installArgs: { stateDir: "/tmp/a" },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.routing).toEqual(
      expect.objectContaining({
        topicRoutes: {
          briefDaily: ["ops-day", "owner"],
          alertsEvaluate: ["ops-day"],
        },
        quietHoursAdjustedProfiles: ["ops-day"],
      }),
    );
    expect(result.plan.plannedCronBindings.dailyBriefByProfile?.["ops-day"]).toEqual(
      expect.objectContaining({
        installed: true,
        existingJobId: "d1",
      }),
    );
    expect(result.plan.plannedCronBindings.alertsByProfile?.["ops-day"]).toEqual(
      expect.objectContaining({
        installed: true,
        existingJobId: "a1",
        quietMode: "defer_flush",
      }),
    );
    expect(result.plan.plannedCronBindings.alertsFlushByProfile?.["ops-day"]).toEqual(
      expect.objectContaining({
        installed: true,
        existingJobId: "f1",
        atLocalTime: "07:00",
        timezone: "America/New_York",
      }),
    );
    expect(result.plan.routing?.alertsQuietModesByProfile).toEqual({
      "ops-day": "defer_flush",
      owner: "ignore",
    });
    expect(result.plan.warnings).toEqual([
      'daily brief for profile "ops-day" adjusted from 06:30 to 07:00 due to quiet hours',
    ]);
  });

  it("fails planning on invalid alerts cadence", async () => {
    const policy = buildPolicy();
    const result = await createNotificationPolicyPlan({
      config: baseConfig(),
      policy,
      installArgs: { alertsEveryMinutes: 2 },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("alertsEveryMinutes");
  });

  it("computes changed flag deterministically", () => {
    expect(
      computeNotificationPolicyApplyChanged({
        previous: null,
        planFingerprint: "abc",
        appliedJobIds: { refresh: "1", dailyBrief: "2", alerts: "3" },
        routed: false,
      }),
    ).toBe(true);

    expect(
      computeNotificationPolicyApplyChanged({
        previous: {
          version: 1,
          appliedAt: "2026-03-05T00:00:00.000Z",
          storeKey: "test.myshopify.com",
          planFingerprint: "abc",
          bindings: {
            refresh: { enabled: true, everyHours: 6 },
            dailyBrief: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
            alerts: { enabled: true, everyMinutes: 60 },
          },
          jobIds: { refresh: "1", dailyBrief: "2", alerts: "3" },
          changed: true,
          warnings: [],
        },
        planFingerprint: "abc",
        appliedJobIds: { refresh: "1", dailyBrief: "2", alerts: "3" },
        routed: false,
      }),
    ).toBe(false);
  });

  it("marks routed apply as changed when previous report is v1", () => {
    expect(
      computeNotificationPolicyApplyChanged({
        previous: {
          version: 1,
          appliedAt: "2026-03-05T00:00:00.000Z",
          storeKey: "test.myshopify.com",
          planFingerprint: "same",
          bindings: {
            refresh: { enabled: true, everyHours: 6 },
            dailyBrief: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
            alerts: { enabled: true, everyMinutes: 60 },
          },
          jobIds: { refresh: "r1", dailyBrief: "d1", alerts: "a1" },
          changed: false,
          warnings: [],
        },
        planFingerprint: "same",
        appliedJobIds: {
          refresh: "r1",
          dailyBriefByProfile: { "ops-day": "d1" },
          alertsByProfile: { "ops-day": "a1" },
        },
        routed: true,
      }),
    ).toBe(true);
  });

  it("computes drift hints from report/config/cron state", () => {
    const noPrior = computeNotificationPolicyDriftHints({
      lastApply: null,
      currentPlanFingerprint: "abc",
      currentCronJobIds: {},
      cronStateMissing: true,
      routed: false,
    });
    expect(noPrior).toEqual(["no_prior_apply", "cron_state_missing"]);

    const withPrior = computeNotificationPolicyDriftHints({
      lastApply: {
        version: 1,
        appliedAt: "2026-03-05T00:00:00.000Z",
        storeKey: "test.myshopify.com",
        planFingerprint: "old",
        bindings: {
          refresh: { enabled: true, everyHours: 6 },
          dailyBrief: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
          alerts: { enabled: true, everyMinutes: 60 },
        },
        jobIds: { refresh: "a", dailyBrief: "b", alerts: "c" },
        changed: true,
        warnings: [],
      },
      currentPlanFingerprint: "new",
      currentCronJobIds: { refresh: "a", dailyBrief: "b", alerts: "DIFF" },
      cronStateMissing: false,
      routed: false,
    });
    expect(withPrior).toEqual(["config_changed_since_last_apply", "cron_job_ids_changed"]);
  });

  it("extracts routed cron bindings from install details using kind/profileId mapping", () => {
    const extracted = extractAppliedCronBindings({
      installDetails: {
        ok: true,
        jobs: [
          { kind: "refresh", id: "r1", name: "shopify-assistant:test.myshopify.com:refresh" },
          {
            kind: "dailyBrief",
            profileId: "ops-day",
            id: "d1",
            name: "shopify-assistant:test.myshopify.com:daily-brief:ops-day",
          },
          {
            kind: "dailyBrief",
            profileId: "owner",
            id: "d2",
            name: "shopify-assistant:test.myshopify.com:daily-brief:owner",
          },
          {
            kind: "alerts",
            profileId: "ops-day",
            id: "a1",
            name: "shopify-assistant:test.myshopify.com:alerts:ops-day",
          },
          {
            kind: "alertsFlush",
            profileId: "ops-day",
            id: "f1",
            name: "shopify-assistant:test.myshopify.com:alerts-flush:ops-day",
          },
        ],
      },
      canonicalBindings: {
        refresh: { enabled: true, everyHours: 6 },
        dailyBrief: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
        alerts: { enabled: true, everyMinutes: 60 },
        dailyBriefByProfile: {
          "ops-day": {
            enabled: true,
            atLocalTime: "07:00",
            timezone: "America/New_York",
            adjustedForQuietHours: true,
          },
          owner: {
            enabled: true,
            atLocalTime: "09:00",
            timezone: "America/New_York",
            adjustedForQuietHours: false,
          },
        },
        alertsByProfile: {
          "ops-day": {
            enabled: true,
            everyMinutes: 60,
            quietMode: "defer_flush",
            quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
          },
        },
        alertsFlushByProfile: {
          "ops-day": { enabled: true, atLocalTime: "07:00", timezone: "America/New_York" },
        },
      },
    });

    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;
    expect(extracted.appliedCronBindings.dailyBrief).toBeUndefined();
    expect(extracted.appliedCronBindings.alerts).toBeUndefined();
    expect(extracted.appliedCronBindings.dailyBriefByProfile).toEqual({
      "ops-day": {
        jobId: "d1",
        name: "shopify-assistant:test.myshopify.com:daily-brief:ops-day",
        enabled: true,
        atLocalTime: "07:00",
        timezone: "America/New_York",
      },
      owner: {
        jobId: "d2",
        name: "shopify-assistant:test.myshopify.com:daily-brief:owner",
        enabled: true,
        atLocalTime: "09:00",
        timezone: "America/New_York",
      },
    });
    expect(extracted.appliedCronBindings.alertsByProfile).toEqual({
      "ops-day": {
        jobId: "a1",
        name: "shopify-assistant:test.myshopify.com:alerts:ops-day",
        enabled: true,
        everyMinutes: 60,
        quietMode: "defer_flush",
        quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
      },
    });
    expect(extracted.appliedCronBindings.alertsFlushByProfile).toEqual({
      "ops-day": {
        jobId: "f1",
        name: "shopify-assistant:test.myshopify.com:alerts-flush:ops-day",
        enabled: true,
        atLocalTime: "07:00",
        timezone: "America/New_York",
      },
    });
    expect(extracted.jobIds).toEqual({
      refresh: "r1",
      dailyBriefByProfile: {
        "ops-day": "d1",
        owner: "d2",
      },
      alertsByProfile: { "ops-day": "a1" },
      alertsFlushByProfile: { "ops-day": "f1" },
    });
  });

  it("reads and writes last-apply report with lock-safe path", async () => {
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (filePath.endsWith("notification-policy-last-apply.json")) {
        return {
          exists: true,
          value: {
            version: 1,
            appliedAt: "2026-03-05T00:00:00.000Z",
            storeKey: "test.myshopify.com",
            planFingerprint: "abc",
            bindings: {
              refresh: { enabled: true, everyHours: 6 },
              dailyBrief: { enabled: true, atLocalTime: "09:00", timezone: "America/New_York" },
              alerts: { enabled: true, everyMinutes: 60 },
            },
            jobIds: { refresh: "r1", dailyBrief: "d1", alerts: "a1" },
            changed: true,
            warnings: ["warn"],
          },
        };
      }
      return { exists: false, value: fallback };
    });

    const read = await readNotificationPolicyLastApplyReport("test.myshopify.com", "/tmp/test");
    expect(read.exists).toBe(true);
    expect(read.report?.appliedAt).toBe("2026-03-05T00:00:00.000Z");

    await writeNotificationPolicyLastApplyReport({
      stateDir: "/tmp/test",
      report: {
        version: 1,
        appliedAt: "2026-03-05T01:00:00.000Z",
        storeKey: "test.myshopify.com",
        planFingerprint: "next",
        bindings: {
          refresh: { enabled: true, everyHours: 6 },
          dailyBrief: { enabled: false, atLocalTime: "09:00", timezone: "America/New_York" },
          alerts: { enabled: true, everyMinutes: 60 },
        },
        jobIds: { refresh: "r2", dailyBrief: "d2", alerts: "a2" },
        changed: true,
        warnings: [],
      },
    });

    expect(withLockMock).toHaveBeenCalledTimes(1);
    expect(writeJsonFileMock).toHaveBeenCalledTimes(1);
    expect(writeJsonFileMock.mock.calls[0]?.[0]).toContain("notification-policy-last-apply.json");
  });

  it("reads version 2 last-apply report payloads", async () => {
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (filePath.endsWith("notification-policy-last-apply.json")) {
        return {
          exists: true,
          value: {
            version: 2,
            appliedAt: "2026-03-05T02:00:00.000Z",
            storeKey: "test.myshopify.com",
            planFingerprint: "fp2",
            bindings: {
              refresh: { enabled: true, everyHours: 4 },
              dailyBriefByProfile: {
                "ops-day": { enabled: true, atLocalTime: "07:00", timezone: "America/New_York" },
              },
              alertsByProfile: {
                "ops-day": {
                  enabled: true,
                  everyMinutes: 30,
                  quietMode: "defer_flush",
                  quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
                },
              },
              alertsFlushByProfile: {
                "ops-day": { enabled: true, atLocalTime: "07:00", timezone: "America/New_York" },
              },
            },
            jobIds: {
              refresh: "r1",
              dailyBriefByProfile: { "ops-day": "d1" },
              alertsByProfile: { "ops-day": "a1" },
              alertsFlushByProfile: { "ops-day": "f1" },
            },
            changed: true,
            warnings: ["quiet-hours adjusted"],
          },
        };
      }
      return { exists: false, value: fallback };
    });

    const read = await readNotificationPolicyLastApplyReport("test.myshopify.com", "/tmp/test");
    expect(read.exists).toBe(true);
    expect(read.report?.version).toBe(2);
    if (!read.report || read.report.version !== 2) return;
    expect(read.report.jobIds.dailyBriefByProfile).toEqual({ "ops-day": "d1" });
    expect(read.report.bindings.alertsByProfile).toEqual({
      "ops-day": {
        enabled: true,
        everyMinutes: 30,
        quietMode: "defer_flush",
        quietHours: { startLocalTime: "22:00", endLocalTime: "07:00" },
      },
    });
    expect(read.report.bindings.alertsFlushByProfile).toEqual({
      "ops-day": { enabled: true, atLocalTime: "07:00", timezone: "America/New_York" },
    });
    expect(read.report.jobIds.alertsFlushByProfile).toEqual({ "ops-day": "f1" });
  });
});
