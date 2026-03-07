import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ensureStorageLayoutMock = vi.hoisted(() => vi.fn());
const readJsonFileMock = vi.hoisted(() => vi.fn());
const resolveStateDirMock = vi.hoisted(() => vi.fn(() => "/tmp/state"));
const withLockMock = vi.hoisted(() => vi.fn());
const writeJsonFileMock = vi.hoisted(() => vi.fn());
const logAlertMock = vi.hoisted(() => vi.fn());

vi.mock("./storage.js", () => ({
  ensureStorageLayout: ensureStorageLayoutMock,
  readJsonFile: readJsonFileMock,
  resolveStateDir: resolveStateDirMock,
  withLock: withLockMock,
  writeJsonFile: writeJsonFileMock,
}));

vi.mock("./audit.js", () => ({
  createAuditLogger: vi.fn(() => ({ logAlert: logAlertMock })),
  sanitizeError: vi.fn((error: unknown) => String(error)),
  readAuditEvents: vi.fn(),
}));

import { evaluateAlerts } from "./alerts.js";

function hhmm(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60)
    .toString()
    .padStart(2, "0");
  const mm = Math.floor(normalized % 60)
    .toString()
    .padStart(2, "0");
  return `${hh}:${mm}`;
}

function nowMinutes(timezone: string): number {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hh = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const mm = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hh * 60 + mm;
}

describe("evaluateAlerts quiet-hours behavior", () => {
  const files = new Map<string, unknown>();
  const storeKey = "test.myshopify.com";
  const baseDir = path.join("/tmp/state", "shopify-assistant", storeKey);
  const snapshotsDir = path.join(baseDir, "snapshots");
  const latestPath = path.join(snapshotsDir, "latest.json");
  const queuePath = path.join(baseDir, "alerts-quiet-queue.json");

  beforeEach(() => {
    files.clear();
    vi.clearAllMocks();

    ensureStorageLayoutMock.mockResolvedValue({
      baseDir,
      snapshotsDir,
      auditDir: path.join(baseDir, "audit"),
    });
    readJsonFileMock.mockImplementation(async (filePath: string, fallback: unknown) => {
      if (files.has(filePath)) {
        return { exists: true, value: files.get(filePath) };
      }
      return { exists: false, value: fallback };
    });
    writeJsonFileMock.mockImplementation(async (filePath: string, value: unknown) => {
      files.set(filePath, value);
    });
    withLockMock.mockImplementation(async (_filePath: string, fn: () => Promise<unknown>) => fn());
    logAlertMock.mockResolvedValue(undefined);

    files.set(latestPath, {
      meta: { asOf: "2026-03-05T00:00:00.000Z" },
      dailyKpis: [],
      inventoryWatch: [
        { productTitle: "SKU A", variantTitle: "Blue", onHand: 1 },
      ],
    });
  });

  it("requires profileId and quietHours for suppress/defer modes", async () => {
    const response = await evaluateAlerts(
      { quietMode: "suppress" },
      { pluginConfig: { storeDomain: storeKey, timezone: "UTC", alerts: { enabled: true } } },
    );
    const details = response.details as { ok: boolean; error?: string };

    expect(details.ok).toBe(false);
    expect(details.error).toContain("profileId is required");
  });

  it("suppresses alert content during quiet hours with suppress mode", async () => {
    const minutes = nowMinutes("UTC");
    const response = await evaluateAlerts(
      {
        profileId: "ops-day",
        timezoneOverride: "UTC",
        quietMode: "suppress",
        quietHours: {
          startLocalTime: hhmm(minutes - 1),
          endLocalTime: hhmm(minutes + 1),
        },
      },
      { pluginConfig: { storeDomain: storeKey, timezone: "UTC", alerts: { enabled: true } } },
    );
    const details = response.details as {
      quietPolicy?: { action?: string };
      quietQueue?: { queued?: boolean; suppressedCount?: number };
    };
    const text = response.content[0]?.text ?? "";

    expect(details.quietPolicy?.action).toBe("suppressed");
    expect(details.quietQueue?.queued).toBe(false);
    expect(details.quietQueue?.suppressedCount).toBe(1);
    expect(text).toContain("suppressed for quiet hours");
    expect(files.has(queuePath)).toBe(false);
  });

  it("queues suppressed alerts during quiet hours in defer_flush mode", async () => {
    const minutes = nowMinutes("UTC");
    const response = await evaluateAlerts(
      {
        profileId: "ops-day",
        timezoneOverride: "UTC",
        quietMode: "defer_flush",
        quietHours: {
          startLocalTime: hhmm(minutes - 1),
          endLocalTime: hhmm(minutes + 1),
        },
      },
      { pluginConfig: { storeDomain: storeKey, timezone: "UTC", alerts: { enabled: true } } },
    );
    const details = response.details as {
      quietPolicy?: { action?: string };
      quietQueue?: { queued?: boolean; suppressedCount?: number };
    };
    const queue = files.get(queuePath) as {
      profiles?: Record<string, { suppressedCount?: number }>;
    };

    expect(details.quietPolicy?.action).toBe("queued");
    expect(details.quietQueue?.queued).toBe(true);
    expect(details.quietQueue?.suppressedCount).toBe(1);
    expect(queue?.profiles?.["ops-day"]?.suppressedCount).toBe(1);
  });

  it("flushes queued entries outside quiet hours for defer_flush mode", async () => {
    const now = new Date();
    files.set(queuePath, {
      version: 1,
      profiles: {
        "ops-day": {
          firstQueuedAt: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
          lastQueuedAt: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
          suppressedCount: 2,
          rules: ["low_stock"],
          sampleMessages: ["Low stock"],
        },
      },
    });
    files.set(latestPath, {
      meta: { asOf: "2026-03-05T00:00:00.000Z" },
      dailyKpis: [],
      inventoryWatch: [],
    });

    const minutes = nowMinutes("UTC");
    const response = await evaluateAlerts(
      {
        profileId: "ops-day",
        timezoneOverride: "UTC",
        quietMode: "defer_flush",
        quietHours: {
          startLocalTime: hhmm(minutes + 2),
          endLocalTime: hhmm(minutes + 3),
        },
      },
      { pluginConfig: { storeDomain: storeKey, timezone: "UTC", alerts: { enabled: true } } },
    );
    const details = response.details as {
      quietPolicy?: { action?: string };
      quietQueue?: { queued?: boolean; flushedCount?: number };
    };
    const text = response.content[0]?.text ?? "";
    const queueAfter = files.get(queuePath) as { profiles?: Record<string, unknown> };

    expect(details.quietPolicy?.action).toBe("flushed");
    expect(details.quietQueue?.queued).toBe(false);
    expect(details.quietQueue?.flushedCount).toBe(2);
    expect(text).toContain("Deferred alerts flush (ops-day)");
    expect(Object.keys(queueAfter?.profiles ?? {})).toEqual([]);
  });
});
