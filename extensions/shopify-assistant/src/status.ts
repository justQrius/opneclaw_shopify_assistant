import * as path from "node:path";

import type { SecretRef } from "openclaw/plugin-sdk";

import { sanitizeError } from "./audit.js";
import { createShopifyClient, ShopifyClientError } from "./client.js";
import { resolveSecretRef } from "./secrets.js";
import type { InventoryWatchSnapshot, SnapshotMeta, SnapshotsContainer } from "./snapshots.js";
import { ensureStorageLayout, readJsonFile, resolveStateDir } from "./storage.js";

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
  timezone: string;
  refresh?: { everyHours?: number };
  brief?: { atLocalTime?: string };
  telegram?: { to?: string };
  alerts?: { enabled?: boolean; lowStockThreshold?: number };
};

type CronInstallState = {
  version: 1;
  jobs: {
    refresh?: string;
    dailyBrief?: string;
    alerts?: string;
  };
  updatedAt?: string;
};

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
  telegramTo?: string;
  error?: string;
};

const DEFAULT_ADMIN_API_VERSION = "2026-01";
const DEFAULT_REFRESH_EVERY_HOURS = 6;
const DEFAULT_DAILY_BRIEF_AT_LOCAL_TIME = "09:00";
const DEFAULT_LOW_STOCK_THRESHOLD = 5;

const META_FILENAME = "meta.json";
const SNAPSHOT_LATEST_FILENAME = "latest.json";

const CRON_STATE_FILENAMES = ["cron-jobs.json", "cron-state.json"] as const;

function toSafeErrorMessage(err: unknown): string {
  return sanitizeError(err) ?? (err instanceof Error ? err.message : "Unknown error");
}

function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

function parseLocalTimeHHMM(value: string): { hh: number; mm: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return { hh, mm };
}

function parseConfig(raw: unknown):
  | {
      ok: true;
      storeDomain: string;
      adminApiVersion: string;
      adminApiToken: SecretRef;
      timezone: string;
      refreshEveryHours: number;
      briefAtLocalTime: string;
      telegramTo: string;
      alertsEnabled: boolean;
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

  const telegramTo = typeof c.telegram?.to === "string" ? c.telegram.to.trim() : "";

  const alertsEnabled = (() => {
    const v = c.alerts?.enabled;
    return typeof v === "boolean" ? v : true;
  })();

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
    telegramTo,
    alertsEnabled,
    lowStockThreshold,
  };
}

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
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

function isStale(meta: SnapshotMeta | null, refreshEveryHours: number, nowMs: number): boolean {
  if (!meta?.asOf) return true;
  const asOfMs = Date.parse(meta.asOf);
  if (!Number.isFinite(asOfMs)) return true;
  return nowMs - asOfMs > refreshEveryHours * 2 * 60 * 60 * 1000;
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
      if (s && typeof s === "object" && s.version === 1 && s.jobs && typeof s.jobs === "object") {
        return { state: s, exists: true };
      }
      return { state: null, exists: true };
    }
  }
  return { state: null, exists: false };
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
    if (typeof cronRead.state.jobs.refresh === "string" && cronRead.state.jobs.refresh.trim()) cronJobsInstalled.push("refresh");
    if (typeof cronRead.state.jobs.dailyBrief === "string" && cronRead.state.jobs.dailyBrief.trim()) cronJobsInstalled.push("daily-brief");
    if (typeof cronRead.state.jobs.alerts === "string" && cronRead.state.jobs.alerts.trim()) cronJobsInstalled.push("alerts");
  }

  const meta = metaRead.value;
  const lastSyncIso = meta?.lastRefreshAt;
  const lastSyncMs = typeof lastSyncIso === "string" ? Date.parse(lastSyncIso) : NaN;
  const lastSyncMsSafe = Number.isFinite(lastSyncMs) ? lastSyncMs : null;

  const asOfIso = meta?.asOf;
  const asOfMs = typeof asOfIso === "string" ? Date.parse(asOfIso) : NaN;
  const asOfMsSafe = Number.isFinite(asOfMs) ? asOfMs : null;
  const dataAgeMs = asOfMsSafe === null ? null : Math.max(0, nowMs - asOfMsSafe);

  const stale = isStale(meta ?? null, parsed.refreshEveryHours, nowMs);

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
  const activeLowStockCount = parsed.alertsEnabled && snapshotsAvailable ? countLowStock(inventoryWatch, parsed.lowStockThreshold) : 0;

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

  const dailyBriefTime = `${parsed.briefAtLocalTime} ${parsed.timezone}`;
  const telegramText = parsed.telegramTo ? parsed.telegramTo : "(not set)";

  const alertEnabledText = parsed.alertsEnabled ? "Yes" : "No";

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
    "",
    "Daily Brief Settings:",
    `- Time: ${dailyBriefTime}`,
    `- Telegram: ${telegramText}`,
    "",
    "Alert Settings:",
    `- Enabled: ${alertEnabledText}`,
    `- Low Stock Threshold: ${parsed.lowStockThreshold}`,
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
    briefAtLocalTime: parsed.briefAtLocalTime,
    telegramTo: parsed.telegramTo || undefined,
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
