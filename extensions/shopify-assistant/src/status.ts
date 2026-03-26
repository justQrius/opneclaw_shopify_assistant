import * as path from "node:path";

import type { SecretRef } from "openclaw/plugin-sdk";

import {
  isMetaStale,
  isValidTimezone,
  parseLocalTimeHHMM,
  safeArray,
  toSafeErrorMessage,
} from "./utils.js";
import { createShopifyClient, ShopifyClientError } from "./client.js";
import { resolveSecretRef } from "./secrets.js";
import { readAuditEvents } from "./audit.js";
import {
  mapShopifyTopicToPolicyTopic,
  normalizePolicyTopic,
  resolveEffectiveNotificationPolicy,
  webhookModeForTopic,
  type EffectiveNotificationPolicy,
  type NotificationsConfig,
} from "./notification-policy.js";
import { readNotificationPolicyLastApplyReport } from "./notification-policy-ops.js";
import type { InventoryWatchSnapshot, SnapshotMeta, SnapshotsContainer } from "./snapshots.js";
import { ensureStorageLayout, readJsonFile, resolveStateDir } from "./storage.js";
import { formatWatchlistEntry, readWatchlist } from "./watchlist.js";

type ToolContext = {
  pluginConfig?: unknown;
};

export type StatusArgs = {
  /** Optional override for OPENCLAW_STATE_DIR / ~/.openclaw. */
  stateDir?: string;
};

type ShopifyAssistantConfig = {
  storeDomain: string;
  adminApiVersion?: string;
  adminApiToken: SecretRef;
  delivery?: { channel?: string; to?: string };
  timezone: string;
  refresh?: { everyHours?: number };
  brief?: { atLocalTime?: string };
  alerts?: { enabled?: boolean; lowStockThreshold?: number };
  notifications?: NotificationsConfig;
};

type CronInstallStateV1 = {
  version: 1;
  jobs: {
    refresh?: string;
    dailyBrief?: string;
    alerts?: string;
  };
  updatedAt?: string;
};

type CronInstallStateV2 = {
  version: 2;
  jobs: {
    refresh?: string;
    dailyBriefByProfile?: Record<string, string>;
    alertsByProfile?: Record<string, string>;
    alertsFlushByProfile?: Record<string, string>;
  };
  updatedAt?: string;
};

type CronInstallState = CronInstallStateV1 | CronInstallStateV2;

type StatusDetails = {
  ok: boolean;
  storeDomain?: string;
  connectionOk?: boolean;
  connectionError?: string;
  lastSyncAt?: string;
  nextScheduledAt?: string;
  dataAsOf?: string;
  dataAgeMs?: number;
  stale?: boolean;
  refreshEveryHours?: number;
  snapshotsAvailable?: boolean;
  cronJobsInstalled?: Array<"refresh" | "daily-brief" | "alerts">;
  alertsEnabled?: boolean;
  lowStockThreshold?: number;
  activeLowStockCount?: number;
  timezone?: string;
  briefAtLocalTime?: string;
  deliveryChannel?: string;
  deliveryTo?: string;
  notifications?: {
    dispatchPrimitive: "cron-announce";
    deliverySource: "config.delivery";
    effectivePolicy: Record<string, "off" | "cron" | "track">;
    cronBindings: {
      refresh: { installed: boolean; active: true; everyHours: number };
      dailyBrief: { installed: boolean; active: boolean; atLocalTime: string };
      alerts: { installed: boolean; active: boolean; everyMinutes: number };
    };
    webhookSignals24h: Record<string, number>;
    webhookLastSeenAt: Record<string, string>;
    webhookSignalsTruncated?: boolean;
    lastPolicyApplyAt?: string;
    lastPolicyApplyChanged?: boolean;
    routingProfiles?: string[];
    topicRoutes?: { briefDaily: string[]; alertsEvaluate: string[] };
    quietHoursAdjustedProfiles?: string[];
    alertsQuietModesByProfile?: Record<string, "ignore" | "suppress" | "defer_flush">;
    alertsQuietQueue?: {
      queuedProfiles: string[];
      oldestQueuedAt?: string;
      totalSuppressed: number;
    };
  };
  watchlist?: {
    count: number;
    preview: string[];
  };
  error?: string;
};

const DEFAULT_ADMIN_API_VERSION = "2026-01";
const DEFAULT_REFRESH_EVERY_HOURS = 6;
const DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME = "09:00";
const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const WEBHOOK_SIGNALS_LIMIT = 5_000;

const META_FILENAME = "meta.json";
const SNAPSHOT_LATEST_FILENAME = "latest.json";
const ALERTS_QUIET_QUEUE_FILENAME = "alerts-quiet-queue.json";

const CRON_STATE_FILENAMES = ["cron-jobs.json", "cron-state.json"] as const;

function parseConfig(raw: unknown):
  | {
      ok: true;
      storeDomain: string;
      adminApiVersion: string;
      adminApiToken: SecretRef;
      timezone: string;
      refreshEveryHours: number;
      briefAtLocalTime: string;
      deliveryChannel?: string;
      deliveryTo: string;
      alertsEnabled: boolean;
      policy: EffectiveNotificationPolicy;
      lowStockThreshold: number;
    }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Config must be an object" };
  }

  const c = raw as Partial<ShopifyAssistantConfig>;
  if (!c.storeDomain || typeof c.storeDomain !== "string") {
    return { ok: false, error: "storeDomain is required" };
  }
  if (!c.storeDomain.endsWith(".myshopify.com")) {
    return { ok: false, error: "storeDomain must end with .myshopify.com" };
  }
  if (!c.timezone || typeof c.timezone !== "string") {
    return { ok: false, error: "timezone is required" };
  }
  if (!isValidTimezone(c.timezone)) {
    return { ok: false, error: `Invalid IANA timezone: ${c.timezone}` };
  }
  if (!c.adminApiToken || typeof c.adminApiToken !== "object") {
    return { ok: false, error: "adminApiToken is required" };
  }

  const adminApiVersion =
    typeof c.adminApiVersion === "string" && c.adminApiVersion.trim()
      ? c.adminApiVersion.trim()
      : DEFAULT_ADMIN_API_VERSION;

  const refreshEveryHours = (() => {
    const v = c.refresh?.everyHours;
    if (typeof v !== "number" || !Number.isFinite(v)) return DEFAULT_REFRESH_EVERY_HOURS;
    if (v < 1 || v > 24) return DEFAULT_REFRESH_EVERY_HOURS;
    return Math.floor(v);
  })();

  const briefAtLocalTimeRaw =
    typeof c.brief?.atLocalTime === "string" && c.brief.atLocalTime.trim()
      ? c.brief.atLocalTime.trim()
      : DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME;
  const briefAtLocalTime = parseLocalTimeHHMM(briefAtLocalTimeRaw) ? briefAtLocalTimeRaw : DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME;

  const deliveryChannel =
    typeof c.delivery?.channel === "string" && c.delivery.channel.trim()
      ? c.delivery.channel.trim()
      : undefined;
  const deliveryTo = typeof c.delivery?.to === "string" ? c.delivery.to.trim() : "";
  if (!deliveryTo) {
    return { ok: false, error: "delivery.to is required" };
  }

  const legacyAlertsEnabled = (() => {
    const v = c.alerts?.enabled;
    return typeof v === "boolean" ? v : true;
  })();

  const policyResult = resolveEffectiveNotificationPolicy(c, {
    defaultBriefAtLocalTime: briefAtLocalTime,
    legacyAlertsEnabled,
  });
  if (!policyResult.ok) {
    return { ok: false, error: policyResult.error };
  }
  const policy = policyResult.policy;

  const lowStockThreshold = (() => {
    const v = c.alerts?.lowStockThreshold;
    if (typeof v !== "number" || !Number.isFinite(v)) return DEFAULT_LOW_STOCK_THRESHOLD;
    if (v < 0) return DEFAULT_LOW_STOCK_THRESHOLD;
    return Math.floor(v);
  })();

  return {
    ok: true,
    storeDomain: c.storeDomain,
    adminApiVersion,
    adminApiToken: c.adminApiToken,
    timezone: c.timezone,
    refreshEveryHours,
    briefAtLocalTime,
    deliveryChannel,
    deliveryTo,
    alertsEnabled: policy.alertsEvaluate.mode === "cron",
    policy,
    lowStockThreshold,
  };
}

function formatUtcTimestamp(iso: string | undefined): string {
  if (typeof iso !== "string" || !iso.trim()) return "n/a";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function formatAge(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return "n/a";
  const totalMinutes = Math.floor(ms / 60_000);
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  if (days >= 2) return `${days} days`;
  if (totalHours >= 2) return `${totalHours} hours`;
  if (totalMinutes >= 2) return `${totalMinutes} minutes`;
  const seconds = Math.floor(ms / 1000);
  if (seconds >= 2) return `${seconds} seconds`;
  return "just now";
}

function formatRelative(targetMs: number | null, nowMs: number): string {
  if (targetMs === null || !Number.isFinite(targetMs)) return "";
  const delta = targetMs - nowMs;
  const abs = Math.abs(delta);
  const age = formatAge(abs);
  if (age === "n/a") return "";
  if (age === "just now") return delta >= 0 ? "(soon)" : "(just now)";
  return delta >= 0 ? `(in ${age})` : `(${age} ago)`;
}

function nextScheduledFromInterval(lastMs: number | null, everyHours: number, nowMs: number): number | null {
  if (lastMs === null || !Number.isFinite(lastMs)) return null;
  const intervalMs = Math.max(1, Math.floor(everyHours)) * 60 * 60 * 1000;
  if (intervalMs <= 0) return null;
  if (lastMs >= nowMs) return lastMs + intervalMs;
  const elapsed = nowMs - lastMs;
  const steps = Math.floor(elapsed / intervalMs) + 1;
  return lastMs + steps * intervalMs;
}

function countLowStock(inventoryWatch: InventoryWatchSnapshot[], threshold: number): number {
  return inventoryWatch.filter((v) => typeof v?.onHand === "number" && Number.isFinite(v.onHand) && v.onHand <= threshold)
    .length;
}

const QUERY_TEST_CONNECTION = `
query ShopifyAssistant_TestConnection {
  shop { id name myshopifyDomain }
}
`;

async function readCronInstallState(layoutBaseDir: string): Promise<{ state: CronInstallState | null; exists: boolean }> {
  for (const filename of CRON_STATE_FILENAMES) {
    const p = path.join(layoutBaseDir, filename);
    const read = await readJsonFile<CronInstallState | null>(p, null).catch(() => ({
      value: null as CronInstallState | null,
      exists: false,
    }));
    if (read.exists) {
      const s = read.value;
      if (s && typeof s === "object" && s.jobs && typeof s.jobs === "object") {
        if (s.version === 1) {
          return {
            state: {
              version: 1,
              jobs: {
                refresh: typeof s.jobs.refresh === "string" ? s.jobs.refresh : undefined,
                dailyBrief: typeof s.jobs.dailyBrief === "string" ? s.jobs.dailyBrief : undefined,
                alerts: typeof s.jobs.alerts === "string" ? s.jobs.alerts : undefined,
              },
              updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : undefined,
            },
            exists: true,
          };
        }
        if (s.version === 2) {
          const jobs = s.jobs as Record<string, unknown>;
          const dailyBriefByProfileRaw =
            jobs.dailyBriefByProfile && typeof jobs.dailyBriefByProfile === "object"
              ? (jobs.dailyBriefByProfile as Record<string, unknown>)
              : {};
          const alertsByProfileRaw =
            jobs.alertsByProfile && typeof jobs.alertsByProfile === "object"
              ? (jobs.alertsByProfile as Record<string, unknown>)
              : {};
          const alertsFlushByProfileRaw =
            jobs.alertsFlushByProfile && typeof jobs.alertsFlushByProfile === "object"
              ? (jobs.alertsFlushByProfile as Record<string, unknown>)
              : {};
          const dailyBriefByProfile: Record<string, string> = {};
          const alertsByProfile: Record<string, string> = {};
          const alertsFlushByProfile: Record<string, string> = {};
          for (const [profileId, jobId] of Object.entries(dailyBriefByProfileRaw)) {
            if (typeof jobId === "string" && jobId.trim()) {
              dailyBriefByProfile[profileId] = jobId;
            }
          }
          for (const [profileId, jobId] of Object.entries(alertsByProfileRaw)) {
            if (typeof jobId === "string" && jobId.trim()) {
              alertsByProfile[profileId] = jobId;
            }
          }
          for (const [profileId, jobId] of Object.entries(alertsFlushByProfileRaw)) {
            if (typeof jobId === "string" && jobId.trim()) {
              alertsFlushByProfile[profileId] = jobId;
            }
          }
          return {
            state: {
              version: 2,
              jobs: {
                refresh: typeof jobs.refresh === "string" ? jobs.refresh : undefined,
                dailyBriefByProfile,
                alertsByProfile,
                alertsFlushByProfile,
              },
              updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : undefined,
            },
            exists: true,
          };
        }
      }
      return { state: null, exists: true };
    }
  }
  return { state: null, exists: false };
}

async function readAlertsQuietQueueSummary(layoutBaseDir: string): Promise<{
  queuedProfiles: string[];
  oldestQueuedAt?: string;
  totalSuppressed: number;
}> {
  const queuePath = path.join(layoutBaseDir, ALERTS_QUIET_QUEUE_FILENAME);
  const read = await readJsonFile<unknown>(queuePath, { version: 1, profiles: {} }).catch(() => ({
    value: { version: 1, profiles: {} } as unknown,
    exists: false,
  }));
  if (!read.exists) {
    return { queuedProfiles: [], totalSuppressed: 0 };
  }

  const raw = read.value && typeof read.value === "object" ? (read.value as Record<string, unknown>) : {};
  const profilesRaw =
    raw.profiles && typeof raw.profiles === "object"
      ? (raw.profiles as Record<string, unknown>)
      : {};

  const profileEntries: Array<{ profileId: string; firstQueuedAt?: string; suppressedCount: number }> = [];
  for (const [profileId, entryRaw] of Object.entries(profilesRaw)) {
    if (!entryRaw || typeof entryRaw !== "object") continue;
    const entry = entryRaw as Record<string, unknown>;
    const suppressedCount = Number(entry.suppressedCount);
    if (!Number.isFinite(suppressedCount) || suppressedCount <= 0) continue;
    const firstQueuedAt = typeof entry.firstQueuedAt === "string" ? entry.firstQueuedAt : undefined;
    profileEntries.push({
      profileId,
      firstQueuedAt,
      suppressedCount: Math.floor(suppressedCount),
    });
  }

  profileEntries.sort((a, b) => a.profileId.localeCompare(b.profileId));
  const queuedProfiles = profileEntries.map((entry) => entry.profileId);
  const totalSuppressed = profileEntries.reduce((sum, entry) => sum + entry.suppressedCount, 0);
  const oldestQueuedAt = profileEntries
    .map((entry) => entry.firstQueuedAt)
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .sort()[0];

  return {
    queuedProfiles,
    oldestQueuedAt,
    totalSuppressed,
  };
}

export async function status(args: StatusArgs = {}, context?: ToolContext) {
  const parsed = parseConfig(context?.pluginConfig);
  if (!parsed.ok) {
    const details: StatusDetails = { ok: false, error: parsed.error };
    return { content: [{ type: "text" as const, text: `Config error: ${parsed.error}` }], details };
  }

  const nowMs = Date.now();
  const storeKey = parsed.storeDomain.toLowerCase();
  const stateDir =
    typeof args.stateDir === "string" && args.stateDir.trim() ? path.resolve(args.stateDir.trim()) : resolveStateDir(process.env);
  const layout = await ensureStorageLayout(storeKey, { stateDir });

  const metaPath = path.join(layout.baseDir, META_FILENAME);
  const snapshotLatestPath = path.join(layout.snapshotsDir, SNAPSHOT_LATEST_FILENAME);

  const metaRead = await readJsonFile<SnapshotMeta | null>(metaPath, null).catch(() => ({
    value: null as SnapshotMeta | null,
    exists: false,
  }));

  const snapshotsRead = await readJsonFile<SnapshotsContainer | null>(snapshotLatestPath, null).catch(() => ({
    value: null as SnapshotsContainer | null,
    exists: false,
  }));
  const snapshotsAvailable = Boolean(snapshotsRead.exists && snapshotsRead.value);

  const cronRead = await readCronInstallState(layout.baseDir);
  const cronJobsInstalled: Array<"refresh" | "daily-brief" | "alerts"> = [];
  if (cronRead.exists && cronRead.state) {
    if (typeof cronRead.state.jobs.refresh === "string" && cronRead.state.jobs.refresh.trim()) {
      cronJobsInstalled.push("refresh");
    }
    if (cronRead.state.version === 1) {
      if (typeof cronRead.state.jobs.dailyBrief === "string" && cronRead.state.jobs.dailyBrief.trim()) {
        cronJobsInstalled.push("daily-brief");
      }
      if (typeof cronRead.state.jobs.alerts === "string" && cronRead.state.jobs.alerts.trim()) {
        cronJobsInstalled.push("alerts");
      }
    } else {
      if (Object.keys(cronRead.state.jobs.dailyBriefByProfile ?? {}).length > 0) {
        cronJobsInstalled.push("daily-brief");
      }
      if (Object.keys(cronRead.state.jobs.alertsByProfile ?? {}).length > 0) {
        cronJobsInstalled.push("alerts");
      }
    }
  }
  const refreshInstalled = cronJobsInstalled.includes("refresh");
  const dailyBriefInstalled = cronJobsInstalled.includes("daily-brief");
  const alertsInstalled = cronJobsInstalled.includes("alerts");

  const meta = metaRead.value;
  const lastSyncIso = meta?.lastRefreshAt;
  const lastSyncMs = typeof lastSyncIso === "string" ? Date.parse(lastSyncIso) : NaN;
  const lastSyncMsSafe = Number.isFinite(lastSyncMs) ? lastSyncMs : null;

  const asOfIso = meta?.asOf;
  const asOfMs = typeof asOfIso === "string" ? Date.parse(asOfIso) : NaN;
  const asOfMsSafe = Number.isFinite(asOfMs) ? asOfMs : null;
  const dataAgeMs = asOfMsSafe === null ? null : Math.max(0, nowMs - asOfMsSafe);

  const stale = isMetaStale(meta ?? null, parsed.refreshEveryHours, nowMs);

  const nextScheduledMs = nextScheduledFromInterval(lastSyncMsSafe, parsed.refreshEveryHours, nowMs);

  let connectionOk = false;
  let connectionError: string | undefined;
  try {
    const { value: token } = await resolveSecretRef(parsed.adminApiToken);
    const client = createShopifyClient({
      storeDomain: parsed.storeDomain,
      adminApiVersion: parsed.adminApiVersion,
      token,
    });
    try {
      const test = await client.request<unknown>(QUERY_TEST_CONNECTION);
      if (test.errors && test.errors.length > 0) {
        throw new ShopifyClientError(`GraphQL errors: ${test.errors.map((e) => e.message).join(", ")}`);
      }
      connectionOk = true;
    } finally {
      await client.close().catch(() => undefined);
    }
  } catch (err) {
    connectionOk = false;
    connectionError = toSafeErrorMessage(err);
  }

  const inventoryWatch = safeArray<InventoryWatchSnapshot>(snapshotsRead.value?.inventoryWatch);
  const activeLowStockCount =
    parsed.alertsEnabled && snapshotsAvailable ? countLowStock(inventoryWatch, parsed.lowStockThreshold) : 0;
  const watchlist = await readWatchlist(parsed.storeDomain);
  const watchlistPreview = watchlist.items.slice(0, 3).map((entry) => formatWatchlistEntry(entry));

  const policy = parsed.policy;
  const auditWindowEnd = new Date(nowMs);
  const auditWindowStart = new Date(nowMs - 24 * 60 * 60 * 1000);
  const webhookEvents = await readAuditEvents(layout, {
    kind: "webhook",
    startDate: auditWindowStart,
    endDate: auditWindowEnd,
    limit: WEBHOOK_SIGNALS_LIMIT,
  }).catch(() => [] as Array<{ ts: string; ok: boolean; data: Record<string, unknown> }>);

  const webhookSignals24h: Record<string, number> = {};
  const webhookLastSeenAt: Record<string, string> = {};
  for (const event of webhookEvents) {
    if (!event || event.ok !== true || typeof event.ts !== "string") {
      continue;
    }
    const eventData =
      event.data && typeof event.data === "object"
        ? (event.data as Record<string, unknown>)
        : ({} as Record<string, unknown>);
    const policyTopic =
      typeof eventData.policyTopic === "string" && eventData.policyTopic.trim()
        ? normalizePolicyTopic(eventData.policyTopic)
        : mapShopifyTopicToPolicyTopic(
            typeof eventData.topic === "string" ? eventData.topic : "",
          );

    if (webhookModeForTopic(policy, policyTopic) !== "track") {
      continue;
    }

    const priorLastSeen = webhookLastSeenAt[policyTopic];
    if (!priorLastSeen || Date.parse(event.ts) > Date.parse(priorLastSeen)) {
      webhookLastSeenAt[policyTopic] = event.ts;
    }

    if (eventData.processed === true) {
      webhookSignals24h[policyTopic] = (webhookSignals24h[policyTopic] ?? 0) + 1;
    }
  }
  const webhookSignalsTruncated = webhookEvents.length >= WEBHOOK_SIGNALS_LIMIT;
  const lastPolicyRead = await readNotificationPolicyLastApplyReport(storeKey, stateDir).catch(() => ({
    path: "",
    exists: false,
    report: null,
  }));
  const lastPolicyApplyAt = lastPolicyRead.report?.appliedAt;
  const lastPolicyApplyChanged = lastPolicyRead.report?.changed;

  const header = `Shopify Assistant Status — ${parsed.storeDomain}`;

  const connectionLine = connectionOk
    ? "Connection: ✅ OK"
    : `Connection: ❌ FAILED${connectionError ? ` (${connectionError})` : ""}`;

  const lastSyncText = formatUtcTimestamp(lastSyncIso);
  const lastSyncRel = formatRelative(lastSyncMsSafe, nowMs);
  const nextScheduledText = nextScheduledMs === null ? "n/a" : formatUtcTimestamp(new Date(nextScheduledMs).toISOString());
  const nextScheduledRel = formatRelative(nextScheduledMs, nowMs);

  const dataAgeText = formatAge(dataAgeMs);
  const refreshText = `${dataAgeText} (refresh every ${parsed.refreshEveryHours}h)${stale ? " (stale)" : ""}`;

  const snapshotsLine = snapshotsAvailable ? "Snapshots: ✅ Available" : "Snapshots: ❌ Missing";

  const alertsLine = (() => {
    if (!parsed.alertsEnabled) return "Alerts: disabled";
    if (!snapshotsAvailable) return "Alerts: unknown (no snapshots)";
    return `Alerts: ${activeLowStockCount} active low-stock item(s)`;
  })();

  const cronLine =
    cronJobsInstalled.length > 0
      ? `Cron Jobs: ${cronJobsInstalled.length} installed (${cronJobsInstalled.join(", ")})`
      : "Cron Jobs: none installed";

  const dailyBriefTime = `${policy.briefDaily.atLocalTime} ${parsed.timezone}`;
  const deliveryChannelText = parsed.deliveryChannel ?? "(default route)";
  const deliveryToText = parsed.deliveryTo || "(not set)";

  const alertEnabledText = policy.alertsEvaluate.mode === "cron" ? "Yes" : "No";
  const webhookSignalCount = Object.values(webhookSignals24h).reduce((sum, value) => sum + value, 0);
  const notificationPolicyLine = `Notification Policy: brief/daily=${policy.briefDaily.mode}, alerts/evaluate=${policy.alertsEvaluate.mode}, webhook=track-only`;
  const routingProfiles = policy.routing?.profiles.map((profile) => profile.id) ?? [];
  const routingTopicRoutes = policy.routing
    ? {
        briefDaily: [...policy.routing.topicRoutes["brief/daily"]],
        alertsEvaluate: [...policy.routing.topicRoutes["alerts/evaluate"]],
      }
    : undefined;
  const quietHoursAdjustedProfiles = policy.routing
    ? [...policy.routing.quietHoursAdjustedProfiles]
    : [];
  const alertsQuietModesByProfile = policy.routing
    ? Object.fromEntries(
        [...policy.routing.profiles]
          .sort((a, b) => a.id.localeCompare(b.id))
          .map((profile) => [profile.id, profile.alertsQuietMode]),
      )
    : undefined;
  const alertsQuietQueueSummary = policy.routing
    ? await readAlertsQuietQueueSummary(layout.baseDir)
    : undefined;

  const text = [
    header,
    "",
    connectionLine,
    `Last Sync: ${lastSyncText}${lastSyncRel ? ` ${lastSyncRel}` : ""}`,
    `Next Scheduled: ${nextScheduledText}${nextScheduledRel ? ` ${nextScheduledRel}` : ""}`,
    `Data Age: ${refreshText}`,
    snapshotsLine,
    alertsLine,
    cronLine,
    notificationPolicyLine,
    ...(routingProfiles.length > 0 ? [`Routing Profiles: ${routingProfiles.join(", ")}`] : []),
    ...(routingTopicRoutes
      ? [
          `Routing Topics: brief/daily -> [${routingTopicRoutes.briefDaily.join(", ")}], alerts/evaluate -> [${routingTopicRoutes.alertsEvaluate.join(", ")}]`,
        ]
      : []),
    ...(quietHoursAdjustedProfiles.length > 0
      ? [`Quiet-Hours Adjusted Profiles: ${quietHoursAdjustedProfiles.join(", ")}`]
      : []),
    ...(alertsQuietModesByProfile
      ? [
          `Alerts Quiet Modes: ${Object.entries(alertsQuietModesByProfile)
            .map(([profileId, mode]) => `${profileId}=${mode}`)
            .join(", ")}`,
        ]
      : []),
    ...(alertsQuietQueueSummary
      ? [
          `Alerts Quiet Queue: profiles=${alertsQuietQueueSummary.queuedProfiles.length}, suppressed=${alertsQuietQueueSummary.totalSuppressed}`,
        ]
      : []),
    ...(lastPolicyApplyAt
      ? [
          `Last Notification Policy Apply: ${formatUtcTimestamp(lastPolicyApplyAt)} (changed=${
            lastPolicyApplyChanged ? "yes" : "no"
          })`,
        ]
      : []),
    `Webhook Signals (24h, processed): ${webhookSignalCount}${webhookSignalsTruncated ? " (truncated)" : ""}`,
    "",
    "Daily Brief Settings:",
    `- Time: ${dailyBriefTime}`,
    `- Delivery Channel: ${deliveryChannelText}`,
    `- Delivery To: ${deliveryToText}`,
    "",
    "Alert Settings:",
    `- Enabled: ${alertEnabledText}`,
    `- Evaluation Cadence: ${policy.alertsEvaluate.everyMinutes} minutes`,
    `- Low Stock Threshold: ${parsed.lowStockThreshold}`,
    "",
    "Restock Watchlist:",
    `- Count: ${watchlist.items.length}`,
    ...(watchlistPreview.length > 0 ? [`- Preview: ${watchlistPreview.join(", ")}`] : ["- Preview: (empty)"]),
  ].join("\n");

  const details: StatusDetails = {
    ok: true,
    storeDomain: parsed.storeDomain,
    connectionOk,
    connectionError,
    lastSyncAt: typeof lastSyncIso === "string" ? lastSyncIso : undefined,
    nextScheduledAt: nextScheduledMs === null ? undefined : new Date(nextScheduledMs).toISOString(),
    dataAsOf: typeof asOfIso === "string" ? asOfIso : undefined,
    dataAgeMs: dataAgeMs ?? undefined,
    stale,
    refreshEveryHours: parsed.refreshEveryHours,
    snapshotsAvailable,
    cronJobsInstalled: cronJobsInstalled.length > 0 ? cronJobsInstalled : undefined,
    alertsEnabled: parsed.alertsEnabled,
    lowStockThreshold: parsed.lowStockThreshold,
    activeLowStockCount: parsed.alertsEnabled && snapshotsAvailable ? activeLowStockCount : undefined,
    timezone: parsed.timezone,
    briefAtLocalTime: policy.briefDaily.atLocalTime,
    deliveryChannel: parsed.deliveryChannel,
    deliveryTo: parsed.deliveryTo || undefined,
    notifications: {
      dispatchPrimitive: policy.dispatchPrimitive,
      deliverySource: policy.deliverySource,
      effectivePolicy: policy.effectivePolicy as Record<string, "off" | "cron" | "track">,
      cronBindings: {
        refresh: {
          installed: refreshInstalled,
          active: true,
          everyHours: parsed.refreshEveryHours,
        },
        dailyBrief: {
          installed: dailyBriefInstalled,
          active: policy.briefDaily.mode === "cron",
          atLocalTime: policy.briefDaily.atLocalTime,
        },
        alerts: {
          installed: alertsInstalled,
          active: policy.alertsEvaluate.mode === "cron",
          everyMinutes: policy.alertsEvaluate.everyMinutes,
        },
      },
      webhookSignals24h,
      webhookLastSeenAt,
      webhookSignalsTruncated: webhookSignalsTruncated ? true : undefined,
      ...(lastPolicyApplyAt ? { lastPolicyApplyAt } : {}),
      ...(lastPolicyApplyAt ? { lastPolicyApplyChanged } : {}),
      ...(routingProfiles.length > 0 ? { routingProfiles } : {}),
      ...(routingTopicRoutes ? { topicRoutes: routingTopicRoutes } : {}),
      ...(quietHoursAdjustedProfiles.length > 0 ? { quietHoursAdjustedProfiles } : {}),
      ...(alertsQuietModesByProfile ? { alertsQuietModesByProfile } : {}),
      ...(alertsQuietQueueSummary
        ? {
            alertsQuietQueue: {
              queuedProfiles: [...alertsQuietQueueSummary.queuedProfiles],
              ...(alertsQuietQueueSummary.oldestQueuedAt
                ? { oldestQueuedAt: alertsQuietQueueSummary.oldestQueuedAt }
                : {}),
              totalSuppressed: alertsQuietQueueSummary.totalSuppressed,
            },
          }
        : {}),
    },
    watchlist: {
      count: watchlist.items.length,
      preview: watchlistPreview,
    },
  };

  return { content: [{ type: "text" as const, text }], details };
}

export const statusTool = {
  name: "shopify.status",
  label: "Shopify Assistant Status",
  description: "Operator observability for Shopify assistant (connection probe, storage freshness, cron state, and alert configuration).",
  parameters: {
    type: "object",
    properties: {
      stateDir: { type: "string" },
    },
  },
  async execute(args: StatusArgs, context?: ToolContext) {
    return status(args, context);
  },
};
