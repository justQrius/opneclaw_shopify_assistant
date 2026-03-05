import { createHash } from "node:crypto";
import path from "node:path";

import type { InstallCronArgs } from "./cron.js";
import {
  DEFAULT_ALERTS_EVERY_MINUTES,
  MAX_ALERTS_EVERY_MINUTES,
  MIN_ALERTS_EVERY_MINUTES,
  type EffectiveNotificationPolicy,
} from "./notification-policy.js";
import {
  ensureStorageLayout,
  readJsonFile,
  resolveStateDir,
  resolveStorageLayout,
  withLock,
  writeJsonFile,
} from "./storage.js";
import { isValidTimezone, parseLocalTimeHHMM } from "./utils.js";

const DEFAULT_REFRESH_EVERY_HOURS = 6;
const DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME = "09:00";
const DEFAULT_TIMEZONE = "UTC";
const CRON_STATE_FILENAMES = ["cron-state.json", "cron-jobs.json"] as const;
export const NOTIFICATION_POLICY_LAST_APPLY_FILENAME = "notification-policy-last-apply.json";

export type NotificationPolicyMode = "off" | "cron" | "track";

export type NotificationPolicyCanonicalBindings = {
  refresh: { enabled: true; everyHours: number };
  dailyBrief: { enabled: boolean; atLocalTime: string; timezone: string };
  alerts: { enabled: boolean; everyMinutes: number };
};

export type NotificationPolicyPlannedCronBindings = {
  refresh: {
    enabled: true;
    everyHours: number;
    installed: boolean;
    existingJobId?: string;
  };
  dailyBrief: {
    enabled: boolean;
    atLocalTime: string;
    timezone: string;
    installed: boolean;
    existingJobId?: string;
  };
  alerts: {
    enabled: boolean;
    everyMinutes: number;
    installed: boolean;
    existingJobId?: string;
  };
};

export type NotificationPolicyAppliedCronBindings = {
  refresh: { jobId: string; name: string; enabled: true; everyHours: number };
  dailyBrief: {
    jobId: string;
    name: string;
    enabled: boolean;
    atLocalTime: string;
    timezone: string;
  };
  alerts: { jobId: string; name: string; enabled: boolean; everyMinutes: number };
};

export type NotificationPolicyJobIds = {
  refresh?: string;
  dailyBrief?: string;
  alerts?: string;
};

export type NotificationPolicyDriftHint =
  | "no_prior_apply"
  | "config_changed_since_last_apply"
  | "cron_state_missing"
  | "cron_job_ids_changed";

export type NotificationPolicyLastApplyReport = {
  version: 1;
  appliedAt: string;
  storeKey: string;
  planFingerprint: string;
  bindings: NotificationPolicyCanonicalBindings;
  jobIds: NotificationPolicyJobIds;
  changed: boolean;
  warnings: string[];
};

export type NotificationPolicyPlan = {
  dispatchPrimitive: "cron-announce";
  effectivePolicy: Record<string, NotificationPolicyMode>;
  resolvedTarget: {
    storeKey: string;
    chatId: string;
    channel?: string;
    timezone: string;
  };
  plannedCronBindings: NotificationPolicyPlannedCronBindings;
  canonicalBindings: NotificationPolicyCanonicalBindings;
  planFingerprint: string;
  stateDir: string;
  layoutBaseDir: string;
  installArgs: InstallCronArgs;
  currentCronJobIds: NotificationPolicyJobIds;
  cronStateMissing: boolean;
};

export type NotificationPolicyConfigInput = {
  storeDomain: string;
  delivery: { to: string; channel?: string };
  timezone: string;
  refresh?: { everyHours?: number };
};

type CronInstallStateLike = {
  version?: unknown;
  jobs?: {
    refresh?: unknown;
    dailyBrief?: unknown;
    alerts?: unknown;
  };
};

export function resolveInstallCronArgsFromConfig(
  rawArgs: InstallCronArgs,
  config: NotificationPolicyConfigInput,
  policy: EffectiveNotificationPolicy,
): InstallCronArgs {
  const args = rawArgs && typeof rawArgs === "object" ? rawArgs : ({} as InstallCronArgs);
  const resolvedStoreKey =
    typeof args.storeKey === "string" && args.storeKey.trim()
      ? args.storeKey.trim().toLowerCase()
      : config.storeDomain.toLowerCase();
  const resolvedChatId =
    typeof args.chatId === "string" && args.chatId.trim()
      ? args.chatId.trim()
      : config.delivery.to.trim();
  const resolvedChannel =
    typeof args.channel === "string" && args.channel.trim()
      ? args.channel.trim()
      : typeof config.delivery.channel === "string" && config.delivery.channel.trim()
        ? config.delivery.channel.trim()
        : undefined;

  return {
    ...args,
    storeKey: resolvedStoreKey,
    chatId: resolvedChatId,
    channel: resolvedChannel,
    refreshEveryHours:
      typeof args.refreshEveryHours === "number"
        ? args.refreshEveryHours
        : config.refresh?.everyHours,
    dailyBriefAtLocalTime:
      typeof args.dailyBriefAtLocalTime === "string" && args.dailyBriefAtLocalTime.trim()
        ? args.dailyBriefAtLocalTime.trim()
        : policy.briefDaily.atLocalTime,
    timezone:
      typeof args.timezone === "string" && args.timezone.trim()
        ? args.timezone.trim()
        : config.timezone,
    dailyBriefEnabled:
      typeof args.dailyBriefEnabled === "boolean"
        ? args.dailyBriefEnabled
        : policy.briefDaily.mode === "cron",
    alertsEnabled:
      typeof args.alertsEnabled === "boolean"
        ? args.alertsEnabled
        : policy.alertsEvaluate.mode === "cron",
    alertsEveryMinutes:
      typeof args.alertsEveryMinutes === "number"
        ? args.alertsEveryMinutes
        : policy.alertsEvaluate.everyMinutes,
  };
}

type NormalizePlanArgsResult =
  | {
      ok: true;
      storeKey: string;
      chatId: string;
      channel?: string;
      timezone: string;
      bindings: NotificationPolicyCanonicalBindings;
    }
  | { ok: false; error: string };

function normalizePlanArgs(args: InstallCronArgs): NormalizePlanArgsResult {
  const storeKey = typeof args.storeKey === "string" ? args.storeKey.trim().toLowerCase() : "";
  if (!storeKey) {
    return { ok: false, error: "storeKey is required" };
  }
  const chatId = typeof args.chatId === "string" ? args.chatId.trim() : "";
  if (!chatId) {
    return { ok: false, error: "chatId is required" };
  }
  const channel =
    typeof args.channel === "string" && args.channel.trim() ? args.channel.trim() : undefined;

  const refreshEveryHours =
    typeof args.refreshEveryHours === "number" && Number.isFinite(args.refreshEveryHours)
      ? Math.min(24, Math.max(1, Math.floor(args.refreshEveryHours)))
      : DEFAULT_REFRESH_EVERY_HOURS;

  const timezone =
    typeof args.timezone === "string" && args.timezone.trim()
      ? args.timezone.trim()
      : DEFAULT_TIMEZONE;
  if (!isValidTimezone(timezone)) {
    return { ok: false, error: `Invalid IANA timezone: ${timezone}` };
  }

  const dailyBriefAtLocalTimeRaw =
    typeof args.dailyBriefAtLocalTime === "string" && args.dailyBriefAtLocalTime.trim()
      ? args.dailyBriefAtLocalTime.trim()
      : DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME;
  if (!parseLocalTimeHHMM(dailyBriefAtLocalTimeRaw)) {
    return { ok: false, error: "dailyBriefAtLocalTime must be in HH:MM format" };
  }

  const dailyBriefEnabled =
    typeof args.dailyBriefEnabled === "boolean" ? args.dailyBriefEnabled : true;
  const alertsEnabled = typeof args.alertsEnabled === "boolean" ? args.alertsEnabled : true;
  const alertsEveryMinutes = (() => {
    if (args.alertsEveryMinutes === undefined) return DEFAULT_ALERTS_EVERY_MINUTES;
    if (
      typeof args.alertsEveryMinutes !== "number" ||
      !Number.isFinite(args.alertsEveryMinutes) ||
      Math.floor(args.alertsEveryMinutes) !== args.alertsEveryMinutes
    ) {
      return null;
    }
    if (
      args.alertsEveryMinutes < MIN_ALERTS_EVERY_MINUTES ||
      args.alertsEveryMinutes > MAX_ALERTS_EVERY_MINUTES
    ) {
      return null;
    }
    return args.alertsEveryMinutes;
  })();
  if (alertsEveryMinutes === null) {
    return {
      ok: false,
      error: `alertsEveryMinutes must be an integer between ${MIN_ALERTS_EVERY_MINUTES} and ${MAX_ALERTS_EVERY_MINUTES}`,
    };
  }

  return {
    ok: true,
    storeKey,
    chatId,
    channel,
    timezone,
    bindings: {
      refresh: { enabled: true, everyHours: refreshEveryHours },
      dailyBrief: {
        enabled: dailyBriefEnabled,
        atLocalTime: dailyBriefAtLocalTimeRaw,
        timezone,
      },
      alerts: { enabled: alertsEnabled, everyMinutes: alertsEveryMinutes },
    },
  };
}

function stableSerialize(value: unknown): string {
  const normalize = (input: unknown): unknown => {
    if (Array.isArray(input)) {
      return input.map((entry) => normalize(entry));
    }
    if (input && typeof input === "object") {
      const entries = Object.entries(input as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, normalize(child)] as const);
      return Object.fromEntries(entries);
    }
    return input;
  };
  return JSON.stringify(normalize(value));
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeEffectivePolicy(
  raw: Record<string, "off" | "cron" | "track">,
): Record<string, NotificationPolicyMode> {
  const keys = Object.keys(raw).sort();
  const normalized: Record<string, NotificationPolicyMode> = {};
  for (const key of keys) {
    normalized[key] = raw[key];
  }
  return normalized;
}

async function readCurrentCronState(layoutBaseDir: string): Promise<{
  missing: boolean;
  jobIds: NotificationPolicyJobIds;
}> {
  for (const filename of CRON_STATE_FILENAMES) {
    const filePath = path.join(layoutBaseDir, filename);
    const read = await readJsonFile<CronInstallStateLike | null>(filePath, null).catch(() => ({
      value: null as CronInstallStateLike | null,
      exists: false,
    }));
    if (!read.exists) continue;

    const value = read.value;
    if (!value || typeof value !== "object") {
      return { missing: true, jobIds: {} };
    }
    const jobs = value.jobs;
    if (!jobs || typeof jobs !== "object") {
      return { missing: true, jobIds: {} };
    }
    const normalizeId = (jobId: unknown): string | undefined => {
      return typeof jobId === "string" && jobId.trim() ? jobId : undefined;
    };
    return {
      missing: false,
      jobIds: {
        refresh: normalizeId(jobs.refresh),
        dailyBrief: normalizeId(jobs.dailyBrief),
        alerts: normalizeId(jobs.alerts),
      },
    };
  }
  return { missing: true, jobIds: {} };
}

export async function createNotificationPolicyPlan(params: {
  config: NotificationPolicyConfigInput;
  policy: EffectiveNotificationPolicy;
  installArgs?: InstallCronArgs;
}): Promise<{ ok: true; plan: NotificationPolicyPlan } | { ok: false; error: string }> {
  const resolvedArgs = resolveInstallCronArgsFromConfig(
    params.installArgs ?? {},
    params.config,
    params.policy,
  );
  const normalized = normalizePlanArgs(resolvedArgs);
  if (!normalized.ok) {
    return { ok: false, error: normalized.error };
  }

  const stateDir =
    typeof resolvedArgs.stateDir === "string" && resolvedArgs.stateDir.trim()
      ? path.resolve(resolvedArgs.stateDir.trim())
      : resolveStateDir(process.env);
  const layout = resolveStorageLayout(normalized.storeKey, { stateDir });
  const cronState = await readCurrentCronState(layout.baseDir);

  const plannedCronBindings: NotificationPolicyPlannedCronBindings = {
    refresh: {
      ...normalized.bindings.refresh,
      installed: typeof cronState.jobIds.refresh === "string",
      existingJobId: cronState.jobIds.refresh,
    },
    dailyBrief: {
      ...normalized.bindings.dailyBrief,
      installed: typeof cronState.jobIds.dailyBrief === "string",
      existingJobId: cronState.jobIds.dailyBrief,
    },
    alerts: {
      ...normalized.bindings.alerts,
      installed: typeof cronState.jobIds.alerts === "string",
      existingJobId: cronState.jobIds.alerts,
    },
  };

  const effectivePolicy = normalizeEffectivePolicy(
    params.policy.effectivePolicy as Record<string, "off" | "cron" | "track">,
  );

  const planFingerprint = sha256Hex(
    stableSerialize({
      effectivePolicy,
      resolvedTarget: {
        storeKey: normalized.storeKey,
        chatId: normalized.chatId,
        channel: normalized.channel,
        timezone: normalized.timezone,
      },
      plannedBindings: normalized.bindings,
    }),
  );

  return {
    ok: true,
    plan: {
      dispatchPrimitive: "cron-announce",
      effectivePolicy,
      resolvedTarget: {
        storeKey: normalized.storeKey,
        chatId: normalized.chatId,
        channel: normalized.channel,
        timezone: normalized.timezone,
      },
      plannedCronBindings,
      canonicalBindings: normalized.bindings,
      planFingerprint,
      stateDir,
      layoutBaseDir: layout.baseDir,
      installArgs: {
        ...resolvedArgs,
        storeKey: normalized.storeKey,
        chatId: normalized.chatId,
        channel: normalized.channel,
        timezone: normalized.timezone,
      },
      currentCronJobIds: cronState.jobIds,
      cronStateMissing: cronState.missing,
    },
  };
}

function normalizeReport(input: unknown): NotificationPolicyLastApplyReport | null {
  if (!input || typeof input !== "object") return null;
  const report = input as Record<string, unknown>;
  if (report.version !== 1) return null;
  if (typeof report.appliedAt !== "string" || !report.appliedAt.trim()) return null;
  if (typeof report.storeKey !== "string" || !report.storeKey.trim()) return null;
  if (typeof report.planFingerprint !== "string" || !report.planFingerprint.trim()) return null;
  if (typeof report.changed !== "boolean") return null;
  if (!Array.isArray(report.warnings)) return null;

  const bindings = report.bindings;
  if (!bindings || typeof bindings !== "object") return null;
  const b = bindings as Record<string, unknown>;
  const refresh = b.refresh as Record<string, unknown> | undefined;
  const dailyBrief = b.dailyBrief as Record<string, unknown> | undefined;
  const alerts = b.alerts as Record<string, unknown> | undefined;
  if (!refresh || !dailyBrief || !alerts) return null;
  if (refresh.enabled !== true || typeof refresh.everyHours !== "number") return null;
  if (
    typeof dailyBrief.enabled !== "boolean" ||
    typeof dailyBrief.atLocalTime !== "string" ||
    typeof dailyBrief.timezone !== "string"
  ) {
    return null;
  }
  if (typeof alerts.enabled !== "boolean" || typeof alerts.everyMinutes !== "number") return null;

  const jobIds = report.jobIds;
  if (!jobIds || typeof jobIds !== "object") return null;
  const j = jobIds as Record<string, unknown>;
  const parseId = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() ? value : undefined;

  return {
    version: 1,
    appliedAt: report.appliedAt,
    storeKey: report.storeKey,
    planFingerprint: report.planFingerprint,
    bindings: {
      refresh: { enabled: true, everyHours: Number(refresh.everyHours) },
      dailyBrief: {
        enabled: Boolean(dailyBrief.enabled),
        atLocalTime: String(dailyBrief.atLocalTime),
        timezone: String(dailyBrief.timezone),
      },
      alerts: {
        enabled: Boolean(alerts.enabled),
        everyMinutes: Number(alerts.everyMinutes),
      },
    },
    jobIds: {
      refresh: parseId(j.refresh),
      dailyBrief: parseId(j.dailyBrief),
      alerts: parseId(j.alerts),
    },
    changed: report.changed,
    warnings: report.warnings.filter((value): value is string => typeof value === "string"),
  };
}

export async function readNotificationPolicyLastApplyReport(
  storeKey: string,
  stateDir: string,
): Promise<{
  path: string;
  exists: boolean;
  report: NotificationPolicyLastApplyReport | null;
}> {
  const layout = resolveStorageLayout(storeKey, { stateDir });
  const reportPath = path.join(layout.baseDir, NOTIFICATION_POLICY_LAST_APPLY_FILENAME);
  const read = await readJsonFile<unknown>(reportPath, null).catch(() => ({
    value: null as unknown,
    exists: false,
  }));
  if (!read.exists) {
    return { path: reportPath, exists: false, report: null };
  }
  return {
    path: reportPath,
    exists: true,
    report: normalizeReport(read.value),
  };
}

export async function writeNotificationPolicyLastApplyReport(params: {
  stateDir: string;
  report: NotificationPolicyLastApplyReport;
}): Promise<{ path: string }> {
  const layout = await ensureStorageLayout(params.report.storeKey, { stateDir: params.stateDir });
  const reportPath = path.join(layout.baseDir, NOTIFICATION_POLICY_LAST_APPLY_FILENAME);
  await withLock(reportPath, async () => {
    await writeJsonFile(reportPath, params.report);
  });
  return { path: reportPath };
}

function sameJobIds(a: NotificationPolicyJobIds, b: NotificationPolicyJobIds): boolean {
  return (
    (a.refresh ?? "") === (b.refresh ?? "") &&
    (a.dailyBrief ?? "") === (b.dailyBrief ?? "") &&
    (a.alerts ?? "") === (b.alerts ?? "")
  );
}

export function computeNotificationPolicyApplyChanged(params: {
  previous: NotificationPolicyLastApplyReport | null;
  planFingerprint: string;
  appliedJobIds: NotificationPolicyJobIds;
}): boolean {
  if (!params.previous) return true;
  if (params.previous.planFingerprint !== params.planFingerprint) return true;
  if (!sameJobIds(params.previous.jobIds, params.appliedJobIds)) return true;
  return false;
}

export function computeNotificationPolicyDriftHints(params: {
  lastApply: NotificationPolicyLastApplyReport | null;
  currentPlanFingerprint: string;
  currentCronJobIds: NotificationPolicyJobIds;
  cronStateMissing: boolean;
}): NotificationPolicyDriftHint[] {
  const hints: NotificationPolicyDriftHint[] = [];
  if (!params.lastApply) {
    hints.push("no_prior_apply");
  }
  if (
    params.lastApply &&
    params.currentPlanFingerprint !== params.lastApply.planFingerprint
  ) {
    hints.push("config_changed_since_last_apply");
  }
  if (params.cronStateMissing) {
    hints.push("cron_state_missing");
  }
  if (
    params.lastApply &&
    !params.cronStateMissing &&
    !sameJobIds(params.lastApply.jobIds, params.currentCronJobIds)
  ) {
    hints.push("cron_job_ids_changed");
  }
  return hints;
}

export function extractAppliedCronBindings(params: {
  installDetails: unknown;
  canonicalBindings: NotificationPolicyCanonicalBindings;
}):
  | {
      ok: true;
      appliedCronBindings: NotificationPolicyAppliedCronBindings;
      jobIds: NotificationPolicyJobIds;
    }
  | { ok: false; error: string } {
  const details =
    params.installDetails && typeof params.installDetails === "object"
      ? (params.installDetails as Record<string, unknown>)
      : null;
  const jobs = Array.isArray(details?.jobs) ? details.jobs : null;
  if (!jobs) {
    return { ok: false, error: "Install cron response is missing jobs details" };
  }

  const byKind = new Map<string, { id: string; name: string }>();
  for (const job of jobs) {
    if (!job || typeof job !== "object") continue;
    const entry = job as Record<string, unknown>;
    const kind = typeof entry.kind === "string" ? entry.kind : "";
    const id = typeof entry.id === "string" ? entry.id : "";
    const name = typeof entry.name === "string" ? entry.name : "";
    if (!kind || !id || !name) continue;
    byKind.set(kind, { id, name });
  }

  const refresh = byKind.get("refresh");
  const dailyBrief = byKind.get("dailyBrief");
  const alerts = byKind.get("alerts");
  if (!refresh || !dailyBrief || !alerts) {
    return { ok: false, error: "Install cron response did not include refresh/dailyBrief/alerts jobs" };
  }

  return {
    ok: true,
    appliedCronBindings: {
      refresh: {
        jobId: refresh.id,
        name: refresh.name,
        enabled: true,
        everyHours: params.canonicalBindings.refresh.everyHours,
      },
      dailyBrief: {
        jobId: dailyBrief.id,
        name: dailyBrief.name,
        enabled: params.canonicalBindings.dailyBrief.enabled,
        atLocalTime: params.canonicalBindings.dailyBrief.atLocalTime,
        timezone: params.canonicalBindings.dailyBrief.timezone,
      },
      alerts: {
        jobId: alerts.id,
        name: alerts.name,
        enabled: params.canonicalBindings.alerts.enabled,
        everyMinutes: params.canonicalBindings.alerts.everyMinutes,
      },
    },
    jobIds: {
      refresh: refresh.id,
      dailyBrief: dailyBrief.id,
      alerts: alerts.id,
    },
  };
}
