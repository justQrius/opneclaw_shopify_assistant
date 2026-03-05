import { createHash } from "node:crypto";
import path from "node:path";

import type { InstallCronArgs, InstallCronRoutingConfig } from "./cron.js";
import {
  DEFAULT_ALERTS_EVERY_MINUTES,
  MAX_ALERTS_EVERY_MINUTES,
  MAX_ROUTING_PROFILES,
  MIN_ALERTS_EVERY_MINUTES,
  type EffectiveNotificationPolicy,
  type ResolvedRoutingPolicy,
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
  dailyBriefByProfile?: Record<
    string,
    { enabled: boolean; atLocalTime: string; timezone: string; adjustedForQuietHours: boolean }
  >;
  alertsByProfile?: Record<
    string,
    {
      enabled: boolean;
      everyMinutes: number;
      quietMode: "ignore" | "suppress" | "defer_flush";
      quietHours?: { startLocalTime: string; endLocalTime: string };
    }
  >;
  alertsFlushByProfile?: Record<
    string,
    { enabled: boolean; atLocalTime: string; timezone: string }
  >;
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
  dailyBriefByProfile?: Record<
    string,
    {
      enabled: boolean;
      atLocalTime: string;
      timezone: string;
      adjustedForQuietHours: boolean;
      installed: boolean;
      existingJobId?: string;
    }
  >;
  alertsByProfile?: Record<
    string,
    {
      enabled: boolean;
      everyMinutes: number;
      quietMode: "ignore" | "suppress" | "defer_flush";
      quietHours?: { startLocalTime: string; endLocalTime: string };
      installed: boolean;
      existingJobId?: string;
    }
  >;
  alertsFlushByProfile?: Record<
    string,
    {
      enabled: boolean;
      atLocalTime: string;
      timezone: string;
      installed: boolean;
      existingJobId?: string;
    }
  >;
};

export type NotificationPolicyAppliedCronBindings = {
  refresh: { jobId: string; name: string; enabled: true; everyHours: number };
  dailyBrief?: {
    jobId: string;
    name: string;
    enabled: boolean;
    atLocalTime: string;
    timezone: string;
  };
  alerts?: { jobId: string; name: string; enabled: boolean; everyMinutes: number };
  dailyBriefByProfile?: Record<
    string,
    { jobId: string; name: string; enabled: boolean; atLocalTime: string; timezone: string }
  >;
  alertsByProfile?: Record<
    string,
    {
      jobId: string;
      name: string;
      enabled: boolean;
      everyMinutes: number;
      quietMode: "ignore" | "suppress" | "defer_flush";
      quietHours?: { startLocalTime: string; endLocalTime: string };
    }
  >;
  alertsFlushByProfile?: Record<
    string,
    { jobId: string; name: string; enabled: boolean; atLocalTime: string; timezone: string }
  >;
};

export type NotificationPolicyJobIds = {
  refresh?: string;
  dailyBrief?: string;
  alerts?: string;
  dailyBriefByProfile?: Record<string, string>;
  alertsByProfile?: Record<string, string>;
  alertsFlushByProfile?: Record<string, string>;
};

export type NotificationPolicyDriftHint =
  | "no_prior_apply"
  | "config_changed_since_last_apply"
  | "cron_state_missing"
  | "cron_job_ids_changed";

export type NotificationPolicyLastApplyReportV1 = {
  version: 1;
  appliedAt: string;
  storeKey: string;
  planFingerprint: string;
  bindings: {
    refresh: { enabled: true; everyHours: number };
    dailyBrief: { enabled: boolean; atLocalTime: string; timezone: string };
    alerts: { enabled: boolean; everyMinutes: number };
  };
  jobIds: {
    refresh?: string;
    dailyBrief?: string;
    alerts?: string;
  };
  changed: boolean;
  warnings: string[];
};

export type NotificationPolicyLastApplyReportV2 = {
  version: 2;
  appliedAt: string;
  storeKey: string;
  planFingerprint: string;
  bindings: {
    refresh: { enabled: true; everyHours: number };
    dailyBriefByProfile: Record<
      string,
      { enabled: boolean; atLocalTime: string; timezone: string }
    >;
    alertsByProfile: Record<
      string,
      {
        enabled: boolean;
        everyMinutes: number;
        quietMode: "ignore" | "suppress" | "defer_flush";
        quietHours?: { startLocalTime: string; endLocalTime: string };
      }
    >;
    alertsFlushByProfile?: Record<
      string,
      { enabled: boolean; atLocalTime: string; timezone: string }
    >;
  };
  jobIds: {
    refresh?: string;
    dailyBriefByProfile: Record<string, string>;
    alertsByProfile: Record<string, string>;
    alertsFlushByProfile?: Record<string, string>;
  };
  changed: boolean;
  warnings: string[];
};

export type NotificationPolicyLastApplyReport =
  | NotificationPolicyLastApplyReportV1
  | NotificationPolicyLastApplyReportV2;

export type NotificationPolicyPlan = {
  dispatchPrimitive: "cron-announce";
  effectivePolicy: Record<string, NotificationPolicyMode>;
  resolvedTarget: {
    storeKey: string;
    chatId: string;
    channel?: string;
    timezone: string;
  };
  routing?: {
    profiles: ResolvedRoutingPolicy["profiles"];
    topicRoutes: { briefDaily: string[]; alertsEvaluate: string[] };
    quietHoursAdjustedProfiles: string[];
    alertsQuietModesByProfile: Record<string, "ignore" | "suppress" | "defer_flush">;
  };
  plannedCronBindings: NotificationPolicyPlannedCronBindings;
  canonicalBindings: NotificationPolicyCanonicalBindings;
  planFingerprint: string;
  stateDir: string;
  layoutBaseDir: string;
  installArgs: InstallCronArgs;
  currentCronJobIds: NotificationPolicyJobIds;
  cronStateMissing: boolean;
  warnings: string[];
};

export type NotificationPolicyConfigInput = {
  storeDomain: string;
  delivery: { to: string; channel?: string };
  timezone: string;
  refresh?: { everyHours?: number };
};

type CronInstallStateV1Like = {
  version: 1;
  jobs: {
    refresh?: unknown;
    dailyBrief?: unknown;
    alerts?: unknown;
  };
};

type CronInstallStateV2Like = {
  version: 2;
  jobs: {
    refresh?: unknown;
    dailyBriefByProfile?: unknown;
    alertsByProfile?: unknown;
    alertsFlushByProfile?: unknown;
  };
};

function sortedRecord(input: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(input).sort(([a], [b]) => a.localeCompare(b)));
}

function normalizeStringRecord(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "string" && value.trim()) {
      out[key] = value;
    }
  }
  return sortedRecord(out);
}

function cloneJobIds(jobIds: NotificationPolicyJobIds): NotificationPolicyJobIds {
  return {
    refresh: jobIds.refresh,
    dailyBrief: jobIds.dailyBrief,
    alerts: jobIds.alerts,
    dailyBriefByProfile: jobIds.dailyBriefByProfile
      ? sortedRecord(jobIds.dailyBriefByProfile)
      : undefined,
    alertsByProfile: jobIds.alertsByProfile
      ? sortedRecord(jobIds.alertsByProfile)
      : undefined,
    alertsFlushByProfile: jobIds.alertsFlushByProfile
      ? sortedRecord(jobIds.alertsFlushByProfile)
      : undefined,
  };
}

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

  const merged: InstallCronArgs = {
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

  if (policy.routing) {
    const routingProfiles = policy.routing.profiles.map((profile) => {
      const timing = policy.routing?.dailyBriefTimingByProfile[profile.id];
      return {
        id: profile.id,
        channel: profile.channel,
        to: profile.to,
        timezone: profile.timezone,
        dailyBriefAtLocalTime: timing?.effectiveAtLocalTime ?? policy.briefDaily.atLocalTime,
        dailyBriefEnabled: policy.briefDaily.mode === "cron",
        alertsEnabled: policy.alertsEvaluate.mode === "cron",
        alertsEveryMinutes: policy.alertsEvaluate.everyMinutes,
        alertsQuietMode: profile.alertsQuietMode,
        quietHours: profile.quietHours
          ? {
              startLocalTime: profile.quietHours.startLocalTime,
              endLocalTime: profile.quietHours.endLocalTime,
            }
          : undefined,
        quietHoursAdjusted: timing?.adjustedForQuietHours ?? false,
      };
    });

    merged.routing = {
      profiles: routingProfiles,
      topicRoutes: {
        briefDaily: [...policy.routing.topicRoutes["brief/daily"]],
        alertsEvaluate: [...policy.routing.topicRoutes["alerts/evaluate"]],
      },
    };
  } else {
    merged.routing = undefined;
  }

  return merged;
}

type NormalizePlanArgsResult =
  | {
      ok: true;
      storeKey: string;
      chatId: string;
      channel?: string;
      timezone: string;
      bindings: NotificationPolicyCanonicalBindings;
      routing?: InstallCronRoutingConfig;
    }
  | { ok: false; error: string };

function normalizeRoutingFromArgs(
  routing: InstallCronArgs["routing"],
): { ok: true; value: InstallCronRoutingConfig } | { ok: false; error: string } {
  if (!routing) {
    return { ok: false, error: "routing not configured" };
  }
  if (!Array.isArray(routing.profiles) || routing.profiles.length === 0) {
    return { ok: false, error: "routing.profiles must be a non-empty array" };
  }
  if (routing.profiles.length > MAX_ROUTING_PROFILES) {
    return {
      ok: false,
      error: `routing.profiles cannot exceed ${MAX_ROUTING_PROFILES} entries`,
    };
  }
  const topicRoutes = routing.topicRoutes;
  if (!topicRoutes || !Array.isArray(topicRoutes.briefDaily) || !Array.isArray(topicRoutes.alertsEvaluate)) {
    return { ok: false, error: "routing.topicRoutes.briefDaily and routing.topicRoutes.alertsEvaluate are required" };
  }

  const profileIds = new Set<string>();
  const profiles = [...routing.profiles].sort((a, b) => a.id.localeCompare(b.id));
  for (const profile of profiles) {
    if (!profile.id || !profile.id.trim()) {
      return { ok: false, error: "routing profile id is required" };
    }
    if (profileIds.has(profile.id)) {
      return { ok: false, error: `routing duplicate profile id: ${profile.id}` };
    }
    profileIds.add(profile.id);
    if (!profile.to || !profile.to.trim()) {
      return { ok: false, error: `routing profile ${profile.id} requires non-empty to` };
    }
    if (!isValidTimezone(profile.timezone)) {
      return { ok: false, error: `routing profile ${profile.id} has invalid timezone` };
    }
    if (!parseLocalTimeHHMM(profile.dailyBriefAtLocalTime)) {
      return { ok: false, error: `routing profile ${profile.id} has invalid dailyBriefAtLocalTime` };
    }
    if (
      !Number.isFinite(profile.alertsEveryMinutes) ||
      Math.floor(profile.alertsEveryMinutes) !== profile.alertsEveryMinutes ||
      profile.alertsEveryMinutes < MIN_ALERTS_EVERY_MINUTES ||
      profile.alertsEveryMinutes > MAX_ALERTS_EVERY_MINUTES
    ) {
      return {
        ok: false,
        error: `routing profile ${profile.id} alertsEveryMinutes must be ${MIN_ALERTS_EVERY_MINUTES}-${MAX_ALERTS_EVERY_MINUTES}`,
      };
    }
    const quietMode =
      profile.alertsQuietMode === undefined ? "ignore" : profile.alertsQuietMode;
    if (quietMode !== "ignore" && quietMode !== "suppress" && quietMode !== "defer_flush") {
      return {
        ok: false,
        error: `routing profile ${profile.id} alertsQuietMode must be ignore|suppress|defer_flush`,
      };
    }
    if (profile.quietHours !== undefined) {
      const start = typeof profile.quietHours.startLocalTime === "string"
        ? profile.quietHours.startLocalTime
        : "";
      const end = typeof profile.quietHours.endLocalTime === "string"
        ? profile.quietHours.endLocalTime
        : "";
      if (!parseLocalTimeHHMM(start) || !parseLocalTimeHHMM(end) || start === end) {
        return {
          ok: false,
          error: `routing profile ${profile.id} has invalid quietHours`,
        };
      }
    }
    if ((quietMode === "suppress" || quietMode === "defer_flush") && !profile.quietHours) {
      return {
        ok: false,
        error: `routing profile ${profile.id} requires quietHours when alertsQuietMode=${quietMode}`,
      };
    }
  }

  for (const profileId of topicRoutes.briefDaily) {
    if (!profileIds.has(profileId)) {
      return { ok: false, error: `routing.topicRoutes.briefDaily references unknown profile: ${profileId}` };
    }
  }
  if (new Set(topicRoutes.briefDaily).size !== topicRoutes.briefDaily.length) {
    return { ok: false, error: "routing.topicRoutes.briefDaily cannot contain duplicate profile ids" };
  }
  for (const profileId of topicRoutes.alertsEvaluate) {
    if (!profileIds.has(profileId)) {
      return {
        ok: false,
        error: `routing.topicRoutes.alertsEvaluate references unknown profile: ${profileId}`,
      };
    }
  }
  if (new Set(topicRoutes.alertsEvaluate).size !== topicRoutes.alertsEvaluate.length) {
    return { ok: false, error: "routing.topicRoutes.alertsEvaluate cannot contain duplicate profile ids" };
  }

  return {
    ok: true,
    value: {
      profiles,
      topicRoutes: {
        briefDaily: [...topicRoutes.briefDaily],
        alertsEvaluate: [...topicRoutes.alertsEvaluate],
      },
    },
  };
}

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

  const routing = normalizeRoutingFromArgs(args.routing);

  const bindings: NotificationPolicyCanonicalBindings = {
    refresh: { enabled: true, everyHours: refreshEveryHours },
    dailyBrief: {
      enabled: dailyBriefEnabled,
      atLocalTime: dailyBriefAtLocalTimeRaw,
      timezone,
    },
    alerts: { enabled: alertsEnabled, everyMinutes: alertsEveryMinutes },
  };

  if (routing.ok) {
    const briefByProfile: Record<
      string,
      { enabled: boolean; atLocalTime: string; timezone: string; adjustedForQuietHours: boolean }
    > = {};
    const alertsByProfile: Record<
      string,
      {
        enabled: boolean;
        everyMinutes: number;
        quietMode: "ignore" | "suppress" | "defer_flush";
        quietHours?: { startLocalTime: string; endLocalTime: string };
      }
    > = {};
    const alertsFlushByProfile: Record<
      string,
      { enabled: boolean; atLocalTime: string; timezone: string }
    > = {};
    const profileById = new Map(
      routing.value.profiles.map((profile) => [profile.id, profile] as const),
    );
    for (const profileId of routing.value.topicRoutes.briefDaily) {
      const profile = profileById.get(profileId) as InstallCronRoutingProfile;
      briefByProfile[profile.id] = {
        enabled: profile.dailyBriefEnabled,
        atLocalTime: profile.dailyBriefAtLocalTime,
        timezone: profile.timezone,
        adjustedForQuietHours: profile.quietHoursAdjusted === true,
      };
    }
    for (const profileId of routing.value.topicRoutes.alertsEvaluate) {
      const profile = profileById.get(profileId) as InstallCronRoutingProfile;
      const quietMode = profile.alertsQuietMode ?? "ignore";
      alertsByProfile[profile.id] = {
        enabled: profile.alertsEnabled,
        everyMinutes: profile.alertsEveryMinutes,
        quietMode,
        quietHours: profile.quietHours
          ? {
              startLocalTime: profile.quietHours.startLocalTime,
              endLocalTime: profile.quietHours.endLocalTime,
            }
          : undefined,
      };
      if (quietMode === "defer_flush" && profile.quietHours) {
        alertsFlushByProfile[profile.id] = {
          enabled: profile.alertsEnabled,
          atLocalTime: profile.quietHours.endLocalTime,
          timezone: profile.timezone,
        };
      };
    }
    bindings.dailyBriefByProfile = briefByProfile;
    bindings.alertsByProfile = alertsByProfile;
    if (Object.keys(alertsFlushByProfile).length > 0) {
      bindings.alertsFlushByProfile = alertsFlushByProfile;
    }
  }

  return {
    ok: true,
    storeKey,
    chatId,
    channel,
    timezone,
    bindings,
    routing: routing.ok ? routing.value : undefined,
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

function parseCronState(value: unknown):
  | {
      missing: false;
      version: 1 | 2;
      jobIds: NotificationPolicyJobIds;
    }
  | { missing: true; version: null; jobIds: NotificationPolicyJobIds } {
  if (!value || typeof value !== "object") {
    return { missing: true, version: null, jobIds: {} };
  }
  const raw = value as Record<string, unknown>;
  if (raw.version === 1) {
    const state = raw as unknown as CronInstallStateV1Like;
    return {
      missing: false,
      version: 1,
      jobIds: {
        refresh: typeof state.jobs.refresh === "string" ? state.jobs.refresh : undefined,
        dailyBrief: typeof state.jobs.dailyBrief === "string" ? state.jobs.dailyBrief : undefined,
        alerts: typeof state.jobs.alerts === "string" ? state.jobs.alerts : undefined,
      },
    };
  }
  if (raw.version === 2) {
    const state = raw as unknown as CronInstallStateV2Like;
    return {
      missing: false,
      version: 2,
      jobIds: {
        refresh: typeof state.jobs.refresh === "string" ? state.jobs.refresh : undefined,
        dailyBriefByProfile: normalizeStringRecord(state.jobs.dailyBriefByProfile),
        alertsByProfile: normalizeStringRecord(state.jobs.alertsByProfile),
        alertsFlushByProfile: normalizeStringRecord(state.jobs.alertsFlushByProfile),
      },
    };
  }
  return { missing: true, version: null, jobIds: {} };
}

async function readCurrentCronState(layoutBaseDir: string): Promise<{
  missing: boolean;
  version: 1 | 2 | null;
  jobIds: NotificationPolicyJobIds;
}> {
  for (const filename of CRON_STATE_FILENAMES) {
    const filePath = path.join(layoutBaseDir, filename);
    const read = await readJsonFile<unknown>(filePath, null).catch(() => ({
      value: null as unknown,
      exists: false,
    }));
    if (!read.exists) continue;
    return parseCronState(read.value);
  }
  return { missing: true, version: null, jobIds: {} };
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

  if (normalized.bindings.dailyBriefByProfile) {
    plannedCronBindings.dailyBriefByProfile = {};
    for (const [profileId, binding] of Object.entries(normalized.bindings.dailyBriefByProfile)) {
      plannedCronBindings.dailyBriefByProfile[profileId] = {
        ...binding,
        installed:
          typeof cronState.jobIds.dailyBriefByProfile?.[profileId] === "string",
        existingJobId: cronState.jobIds.dailyBriefByProfile?.[profileId],
      };
    }
  }

  if (normalized.bindings.alertsByProfile) {
    plannedCronBindings.alertsByProfile = {};
    for (const [profileId, binding] of Object.entries(normalized.bindings.alertsByProfile)) {
      plannedCronBindings.alertsByProfile[profileId] = {
        ...binding,
        installed:
          typeof cronState.jobIds.alertsByProfile?.[profileId] === "string",
        existingJobId: cronState.jobIds.alertsByProfile?.[profileId],
      };
    }
  }

  if (normalized.bindings.alertsFlushByProfile) {
    plannedCronBindings.alertsFlushByProfile = {};
    for (const [profileId, binding] of Object.entries(normalized.bindings.alertsFlushByProfile)) {
      plannedCronBindings.alertsFlushByProfile[profileId] = {
        ...binding,
        installed:
          typeof cronState.jobIds.alertsFlushByProfile?.[profileId] === "string",
        existingJobId: cronState.jobIds.alertsFlushByProfile?.[profileId],
      };
    }
  }

  const effectivePolicy = normalizeEffectivePolicy(
    params.policy.effectivePolicy as Record<string, "off" | "cron" | "track">,
  );

  const routingFingerprintInput = params.policy.routing
    ? {
        profiles: params.policy.routing.profiles.map((profile) => ({
          id: profile.id,
          channel: profile.channel,
          to: profile.to,
          timezone: profile.timezone,
          alertsQuietMode: profile.alertsQuietMode,
          quietHours: profile.quietHours
            ? {
                startLocalTime: profile.quietHours.startLocalTime,
                endLocalTime: profile.quietHours.endLocalTime,
              }
            : undefined,
        })),
        topicRoutes: {
          briefDaily: [...params.policy.routing.topicRoutes["brief/daily"]],
          alertsEvaluate: [...params.policy.routing.topicRoutes["alerts/evaluate"]],
        },
        dailyBriefTimingByProfile: Object.fromEntries(
          Object.entries(params.policy.routing.dailyBriefTimingByProfile)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([profileId, timing]) => [
              profileId,
              {
                baseAtLocalTime: timing.baseAtLocalTime,
                effectiveAtLocalTime: timing.effectiveAtLocalTime,
                adjustedForQuietHours: timing.adjustedForQuietHours,
              },
            ]),
        ),
        alertsCadenceByProfile: Object.fromEntries(
          Object.entries(normalized.bindings.alertsByProfile ?? {})
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([profileId, binding]) => [profileId, binding.everyMinutes]),
        ),
        alertsFlushByProfile: Object.fromEntries(
          Object.entries(normalized.bindings.alertsFlushByProfile ?? {})
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([profileId, binding]) => [
              profileId,
              {
                enabled: binding.enabled,
                atLocalTime: binding.atLocalTime,
                timezone: binding.timezone,
              },
            ]),
        ),
      }
    : undefined;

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
      routing: routingFingerprintInput,
    }),
  );

  const installArgs: InstallCronArgs = {
    ...resolvedArgs,
    storeKey: normalized.storeKey,
    chatId: normalized.chatId,
    channel: normalized.channel,
    timezone: normalized.timezone,
    routing: normalized.routing,
  };

  const warnings = params.policy.routing
    ? params.policy.routing.quietHoursAdjustedProfiles
        .map((profileId) => {
          const timing = params.policy.routing?.dailyBriefTimingByProfile[profileId];
          return timing
            ? `daily brief for profile "${profileId}" adjusted from ${timing.baseAtLocalTime} to ${timing.effectiveAtLocalTime} due to quiet hours`
            : "";
        })
        .filter((line): line is string => Boolean(line))
    : [];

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
      routing: params.policy.routing
        ? {
            profiles: params.policy.routing.profiles,
            topicRoutes: {
              briefDaily: [...params.policy.routing.topicRoutes["brief/daily"]],
              alertsEvaluate: [...params.policy.routing.topicRoutes["alerts/evaluate"]],
            },
            quietHoursAdjustedProfiles: [...params.policy.routing.quietHoursAdjustedProfiles],
            alertsQuietModesByProfile: Object.fromEntries(
              [...params.policy.routing.profiles]
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((profile) => [profile.id, profile.alertsQuietMode]),
            ),
          }
        : undefined,
      plannedCronBindings,
      canonicalBindings: normalized.bindings,
      planFingerprint,
      stateDir,
      layoutBaseDir: layout.baseDir,
      installArgs,
      currentCronJobIds: cloneJobIds(cronState.jobIds),
      cronStateMissing: cronState.missing,
      warnings,
    },
  };
}

function normalizeReport(input: unknown): NotificationPolicyLastApplyReport | null {
  if (!input || typeof input !== "object") return null;
  const report = input as Record<string, unknown>;
  if (report.version === 1) {
    const bindings = report.bindings as Record<string, unknown> | undefined;
    const jobIds = report.jobIds as Record<string, unknown> | undefined;
    if (!bindings || !jobIds) return null;
    const refresh = bindings.refresh as Record<string, unknown> | undefined;
    const dailyBrief = bindings.dailyBrief as Record<string, unknown> | undefined;
    const alerts = bindings.alerts as Record<string, unknown> | undefined;
    if (!refresh || !dailyBrief || !alerts) return null;

    return {
      version: 1,
      appliedAt: String(report.appliedAt ?? ""),
      storeKey: String(report.storeKey ?? ""),
      planFingerprint: String(report.planFingerprint ?? ""),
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
        refresh: typeof jobIds.refresh === "string" ? jobIds.refresh : undefined,
        dailyBrief: typeof jobIds.dailyBrief === "string" ? jobIds.dailyBrief : undefined,
        alerts: typeof jobIds.alerts === "string" ? jobIds.alerts : undefined,
      },
      changed: report.changed === true,
      warnings: Array.isArray(report.warnings)
        ? report.warnings.filter((w): w is string => typeof w === "string")
        : [],
    };
  }

  if (report.version === 2) {
    const bindings = report.bindings as Record<string, unknown> | undefined;
    const jobIds = report.jobIds as Record<string, unknown> | undefined;
    if (!bindings || !jobIds) return null;
    const refresh = bindings.refresh as Record<string, unknown> | undefined;
    if (!refresh) return null;

    return {
      version: 2,
      appliedAt: String(report.appliedAt ?? ""),
      storeKey: String(report.storeKey ?? ""),
      planFingerprint: String(report.planFingerprint ?? ""),
      bindings: {
        refresh: { enabled: true, everyHours: Number(refresh.everyHours) },
        dailyBriefByProfile: Object.fromEntries(
          Object.entries(
            (bindings.dailyBriefByProfile as Record<string, unknown>) ?? {},
          )
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([profileId, raw]) => {
              const value = (raw ?? {}) as Record<string, unknown>;
              return [
                profileId,
                {
                  enabled: Boolean(value.enabled),
                  atLocalTime: String(value.atLocalTime ?? ""),
                  timezone: String(value.timezone ?? ""),
                },
              ];
            }),
        ),
        alertsByProfile: Object.fromEntries(
          Object.entries((bindings.alertsByProfile as Record<string, unknown>) ?? {})
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([profileId, raw]) => {
              const value = (raw ?? {}) as Record<string, unknown>;
              const quietMode =
                value.quietMode === "suppress" || value.quietMode === "defer_flush"
                  ? value.quietMode
                  : "ignore";
              const quietHoursRaw =
                value.quietHours && typeof value.quietHours === "object"
                  ? (value.quietHours as Record<string, unknown>)
                  : undefined;
              const quietHours =
                quietHoursRaw &&
                typeof quietHoursRaw.startLocalTime === "string" &&
                typeof quietHoursRaw.endLocalTime === "string"
                  ? {
                      startLocalTime: quietHoursRaw.startLocalTime,
                      endLocalTime: quietHoursRaw.endLocalTime,
                    }
                  : undefined;
              return [
                profileId,
                {
                  enabled: Boolean(value.enabled),
                  everyMinutes: Number(value.everyMinutes),
                  quietMode,
                  quietHours,
                },
              ];
            }),
        ),
        alertsFlushByProfile: Object.fromEntries(
          Object.entries((bindings.alertsFlushByProfile as Record<string, unknown>) ?? {})
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([profileId, raw]) => {
              const value = (raw ?? {}) as Record<string, unknown>;
              return [
                profileId,
                {
                  enabled: Boolean(value.enabled),
                  atLocalTime: String(value.atLocalTime ?? ""),
                  timezone: String(value.timezone ?? ""),
                },
              ];
            }),
        ),
      },
      jobIds: {
        refresh: typeof jobIds.refresh === "string" ? jobIds.refresh : undefined,
        dailyBriefByProfile: normalizeStringRecord(jobIds.dailyBriefByProfile),
        alertsByProfile: normalizeStringRecord(jobIds.alertsByProfile),
        alertsFlushByProfile: normalizeStringRecord(jobIds.alertsFlushByProfile),
      },
      changed: report.changed === true,
      warnings: Array.isArray(report.warnings)
        ? report.warnings.filter((w): w is string => typeof w === "string")
        : [],
    };
  }

  return null;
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

function sameStringRecord(a: Record<string, string> | undefined, b: Record<string, string> | undefined): boolean {
  const left = sortedRecord(a ?? {});
  const right = sortedRecord(b ?? {});
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  for (const key of leftKeys) {
    if (left[key] !== right[key]) return false;
  }
  return true;
}

function sameJobIds(a: NotificationPolicyJobIds, b: NotificationPolicyJobIds): boolean {
  return (
    (a.refresh ?? "") === (b.refresh ?? "") &&
    (a.dailyBrief ?? "") === (b.dailyBrief ?? "") &&
    (a.alerts ?? "") === (b.alerts ?? "") &&
    sameStringRecord(a.dailyBriefByProfile, b.dailyBriefByProfile) &&
    sameStringRecord(a.alertsByProfile, b.alertsByProfile) &&
    sameStringRecord(a.alertsFlushByProfile, b.alertsFlushByProfile)
  );
}

function sameRoutedJobIds(a: NotificationPolicyJobIds, b: NotificationPolicyJobIds): boolean {
  return (
    (a.refresh ?? "") === (b.refresh ?? "") &&
    sameStringRecord(a.dailyBriefByProfile, b.dailyBriefByProfile) &&
    sameStringRecord(a.alertsByProfile, b.alertsByProfile) &&
    sameStringRecord(a.alertsFlushByProfile, b.alertsFlushByProfile)
  );
}

function reportJobIds(report: NotificationPolicyLastApplyReport): NotificationPolicyJobIds {
  if (report.version === 2) {
    return {
      refresh: report.jobIds.refresh,
      dailyBriefByProfile: sortedRecord(report.jobIds.dailyBriefByProfile),
      alertsByProfile: sortedRecord(report.jobIds.alertsByProfile),
      alertsFlushByProfile: sortedRecord(report.jobIds.alertsFlushByProfile ?? {}),
    };
  }
  return {
    refresh: report.jobIds.refresh,
    dailyBrief: report.jobIds.dailyBrief,
    alerts: report.jobIds.alerts,
  };
}

export function computeNotificationPolicyApplyChanged(params: {
  previous: NotificationPolicyLastApplyReport | null;
  planFingerprint: string;
  appliedJobIds: NotificationPolicyJobIds;
  routed: boolean;
}): boolean {
  if (!params.previous) return true;
  if (params.previous.planFingerprint !== params.planFingerprint) return true;
  if (params.routed && params.previous.version !== 2) return true;
  if (
    params.routed
      ? !sameRoutedJobIds(reportJobIds(params.previous), params.appliedJobIds)
      : !sameJobIds(reportJobIds(params.previous), params.appliedJobIds)
  ) {
    return true;
  }
  return false;
}

export function computeNotificationPolicyDriftHints(params: {
  lastApply: NotificationPolicyLastApplyReport | null;
  currentPlanFingerprint: string;
  currentCronJobIds: NotificationPolicyJobIds;
  cronStateMissing: boolean;
  routed: boolean;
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
    (params.routed
      ? !sameRoutedJobIds(reportJobIds(params.lastApply), params.currentCronJobIds)
      : !sameJobIds(reportJobIds(params.lastApply), params.currentCronJobIds))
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

  let refresh: { id: string; name: string } | undefined;
  let legacyDailyBrief: { id: string; name: string } | undefined;
  let legacyAlerts: { id: string; name: string } | undefined;
  const dailyBriefByProfile: Record<string, { id: string; name: string }> = {};
  const alertsByProfile: Record<string, { id: string; name: string }> = {};
  const alertsFlushByProfile: Record<string, { id: string; name: string }> = {};

  for (const job of jobs) {
    if (!job || typeof job !== "object") continue;
    const entry = job as Record<string, unknown>;
    const kind = typeof entry.kind === "string" ? entry.kind : "";
    const id = typeof entry.id === "string" ? entry.id : "";
    const name = typeof entry.name === "string" ? entry.name : "";
    const profileId = typeof entry.profileId === "string" ? entry.profileId : undefined;
    if (!kind || !id || !name) continue;

    if (kind === "refresh") {
      refresh = { id, name };
      continue;
    }
    if (kind === "dailyBrief") {
      if (profileId) {
        dailyBriefByProfile[profileId] = { id, name };
      } else {
        legacyDailyBrief = { id, name };
      }
      continue;
    }
    if (kind === "alerts") {
      if (profileId) {
        alertsByProfile[profileId] = { id, name };
      } else {
        legacyAlerts = { id, name };
      }
      continue;
    }
    if (kind === "alertsFlush") {
      if (profileId) {
        alertsFlushByProfile[profileId] = { id, name };
      }
    }
  }

  if (!refresh) {
    return { ok: false, error: "Install cron response did not include refresh job" };
  }

  const routedDailyExpected = params.canonicalBindings.dailyBriefByProfile
    ? Object.keys(params.canonicalBindings.dailyBriefByProfile).sort()
    : [];
  const routedAlertsExpected = params.canonicalBindings.alertsByProfile
    ? Object.keys(params.canonicalBindings.alertsByProfile).sort()
    : [];
  const routedAlertsFlushExpected = params.canonicalBindings.alertsFlushByProfile
    ? Object.keys(params.canonicalBindings.alertsFlushByProfile).sort()
    : [];
  const routedMode =
    routedDailyExpected.length > 0 ||
    routedAlertsExpected.length > 0 ||
    routedAlertsFlushExpected.length > 0;

  const applied: NotificationPolicyAppliedCronBindings = {
    refresh: {
      jobId: refresh.id,
      name: refresh.name,
      enabled: true,
      everyHours: params.canonicalBindings.refresh.everyHours,
    },
  };

  const jobIds: NotificationPolicyJobIds = {
    refresh: refresh.id,
  };

  if (routedMode) {
    for (const profileId of routedDailyExpected) {
      if (!dailyBriefByProfile[profileId]) {
        return {
          ok: false,
          error: `Install cron response missing routed dailyBrief job for profile ${profileId}`,
        };
      }
    }
    for (const profileId of routedAlertsExpected) {
      if (!alertsByProfile[profileId]) {
        return {
          ok: false,
          error: `Install cron response missing routed alerts job for profile ${profileId}`,
        };
      }
    }
    for (const profileId of routedAlertsFlushExpected) {
      if (!alertsFlushByProfile[profileId]) {
        return {
          ok: false,
          error: `Install cron response missing routed alerts flush job for profile ${profileId}`,
        };
      }
    }

    applied.dailyBriefByProfile = {};
    for (const profileId of routedDailyExpected) {
      const binding = params.canonicalBindings.dailyBriefByProfile?.[profileId] as {
        enabled: boolean;
        atLocalTime: string;
        timezone: string;
      };
      const job = dailyBriefByProfile[profileId] as { id: string; name: string };
      applied.dailyBriefByProfile[profileId] = {
        jobId: job.id,
        name: job.name,
        enabled: binding.enabled,
        atLocalTime: binding.atLocalTime,
        timezone: binding.timezone,
      };
    }
    jobIds.dailyBriefByProfile = sortedRecord(
      Object.fromEntries(
        routedDailyExpected.map((profileId) => [profileId, dailyBriefByProfile[profileId]!.id]),
      ),
    );

    applied.alertsByProfile = {};
    for (const profileId of routedAlertsExpected) {
      const binding = params.canonicalBindings.alertsByProfile?.[profileId] as {
        enabled: boolean;
        everyMinutes: number;
      };
      const job = alertsByProfile[profileId] as { id: string; name: string };
      applied.alertsByProfile[profileId] = {
        jobId: job.id,
        name: job.name,
        enabled: binding.enabled,
        everyMinutes: binding.everyMinutes,
        quietMode: binding.quietMode,
        quietHours: binding.quietHours,
      };
    }
    jobIds.alertsByProfile = sortedRecord(
      Object.fromEntries(
        routedAlertsExpected.map((profileId) => [profileId, alertsByProfile[profileId]!.id]),
      ),
    );

    if (routedAlertsFlushExpected.length > 0) {
      applied.alertsFlushByProfile = {};
      for (const profileId of routedAlertsFlushExpected) {
        const binding = params.canonicalBindings.alertsFlushByProfile?.[profileId] as {
          enabled: boolean;
          atLocalTime: string;
          timezone: string;
        };
        const job = alertsFlushByProfile[profileId] as { id: string; name: string };
        applied.alertsFlushByProfile[profileId] = {
          jobId: job.id,
          name: job.name,
          enabled: binding.enabled,
          atLocalTime: binding.atLocalTime,
          timezone: binding.timezone,
        };
      }
      jobIds.alertsFlushByProfile = sortedRecord(
        Object.fromEntries(
          routedAlertsFlushExpected.map((profileId) => [profileId, alertsFlushByProfile[profileId]!.id]),
        ),
      );
    }
  } else {
    if (!legacyDailyBrief || !legacyAlerts) {
      return { ok: false, error: "Install cron response did not include required dailyBrief/alerts jobs" };
    }
    applied.dailyBrief = {
      jobId: legacyDailyBrief.id,
      name: legacyDailyBrief.name,
      enabled: params.canonicalBindings.dailyBrief.enabled,
      atLocalTime: params.canonicalBindings.dailyBrief.atLocalTime,
      timezone: params.canonicalBindings.dailyBrief.timezone,
    };
    applied.alerts = {
      jobId: legacyAlerts.id,
      name: legacyAlerts.name,
      enabled: params.canonicalBindings.alerts.enabled,
      everyMinutes: params.canonicalBindings.alerts.everyMinutes,
    };
    jobIds.dailyBrief = legacyDailyBrief.id;
    jobIds.alerts = legacyAlerts.id;
  }

  return {
    ok: true,
    appliedCronBindings: applied,
    jobIds,
  };
}
