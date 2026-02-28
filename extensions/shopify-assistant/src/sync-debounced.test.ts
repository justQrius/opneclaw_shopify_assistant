import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resolveStorageLayout } from "./storage.js";

const syncNowMock = vi.hoisted(() => vi.fn());
vi.mock("./sync.js", () => ({
  syncNow: syncNowMock,
}));

import { executeScheduledSync, getNextScheduledSync, scheduleDebouncedSync } from "./sync-debounced.js";

describe("sync debounced scheduler", () => {
  let tmpDir: string;
  let priorStateDir: string | undefined;

  beforeEach(async () => {
    priorStateDir = process.env.OPENCLAW_STATE_DIR;
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "openclaw-sync-debounced-"));
    process.env.OPENCLAW_STATE_DIR = tmpDir;
    syncNowMock.mockReset();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-01T00:00:00.000Z"));
  });

  afterEach(async () => {
    vi.useRealTimers();
    process.env.OPENCLAW_STATE_DIR = priorStateDir;
    await rm(tmpDir, { recursive: true, force: true });
  });

  it("scheduleDebouncedSync writes sync-schedule.json with nextSyncAt ~2 minutes", async () => {
    const storeKey = "store.myshopify.com";

    await scheduleDebouncedSync(storeKey, "orders/create webhook burst");

    const layout = resolveStorageLayout(storeKey, { stateDir: tmpDir });
    const schedulePath = path.join(layout.baseDir, "sync-schedule.json");
    const raw = await readFile(schedulePath, "utf8");
    const parsed = JSON.parse(raw) as { nextSyncAt?: string; reason?: string; scheduledAt?: string };

    expect(parsed.reason).toBe("orders/create webhook burst");
    expect(parsed.scheduledAt).toBe("2026-02-01T00:00:00.000Z");
    expect(parsed.nextSyncAt).toBe("2026-02-01T00:02:00.000Z");
  });

  it("scheduleDebouncedSync is idempotent when a schedule already exists", async () => {
    const storeKey = "store.myshopify.com";
    await scheduleDebouncedSync(storeKey, "first");
    await scheduleDebouncedSync(storeKey, "second");

    const layout = resolveStorageLayout(storeKey, { stateDir: tmpDir });
    const schedulePath = path.join(layout.baseDir, "sync-schedule.json");
    const raw = await readFile(schedulePath, "utf8");
    const parsed = JSON.parse(raw) as { reason?: string; scheduledAt?: string; nextSyncAt?: string };

    expect(parsed.reason).toBe("first");
    expect(parsed.scheduledAt).toBe("2026-02-01T00:00:00.000Z");
    expect(parsed.nextSyncAt).toBe("2026-02-01T00:02:00.000Z");
  });

  it("getNextScheduledSync returns null when no schedule exists", async () => {
    await expect(getNextScheduledSync("store.myshopify.com")).resolves.toBeNull();
  });

  it("executeScheduledSync does nothing before nextSyncAt", async () => {
    const storeKey = "store.myshopify.com";
    syncNowMock.mockResolvedValue({ content: [], details: { ok: true } });
    await scheduleDebouncedSync(storeKey, "burst");

    await executeScheduledSync(storeKey, { pluginConfig: {} });
    expect(syncNowMock).not.toHaveBeenCalled();
  });

  it("executeScheduledSync runs once when due, then clears schedule on success", async () => {
    const storeKey = "store.myshopify.com";
    syncNowMock.mockResolvedValue({ content: [], details: { ok: true } });
    await scheduleDebouncedSync(storeKey, "burst");

    vi.setSystemTime(new Date("2026-02-01T00:02:00.001Z"));
    await executeScheduledSync(storeKey, { pluginConfig: {} });

    expect(syncNowMock).toHaveBeenCalledTimes(1);
    await expect(getNextScheduledSync(storeKey)).resolves.toBeNull();
  });

  it("executeScheduledSync does not overlap concurrent runs", async () => {
    vi.useRealTimers();
    const storeKey = "store.myshopify.com";
    let resolveSync: (() => void) | null = null;
    const syncDone = new Promise<void>((resolve) => {
      resolveSync = () => resolve();
    });
    syncNowMock.mockImplementation(async () => {
      await syncDone;
      return { content: [], details: { ok: true } };
    });

    const layout = resolveStorageLayout(storeKey, { stateDir: tmpDir });
    await mkdir(layout.baseDir, { recursive: true });
    const schedulePath = path.join(layout.baseDir, "sync-schedule.json");
    const now = Date.now();
    await writeFile(
      schedulePath,
      JSON.stringify({
        nextSyncAt: new Date(now - 1).toISOString(),
        reason: "burst",
        scheduledAt: new Date(now - 2).toISOString(),
      }),
      "utf8",
    );

    const p1 = executeScheduledSync(storeKey, { pluginConfig: {} });
    const p2 = executeScheduledSync(storeKey, { pluginConfig: {} });

    if (resolveSync) {
      resolveSync();
    }
    await Promise.all([p1, p2]);

    expect(syncNowMock).toHaveBeenCalledTimes(1);
  });
});
