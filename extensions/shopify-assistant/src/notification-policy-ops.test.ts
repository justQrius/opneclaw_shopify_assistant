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
      }),
    ).toBe(false);
  });

  it("computes drift hints from report/config/cron state", () => {
    const noPrior = computeNotificationPolicyDriftHints({
      lastApply: null,
      currentPlanFingerprint: "abc",
      currentCronJobIds: {},
      cronStateMissing: true,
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
    });
    expect(withPrior).toEqual(["config_changed_since_last_apply", "cron_job_ids_changed"]);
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
});
