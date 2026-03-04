import * as path from "node:path";
import { unlink } from "node:fs/promises";

import { ensureStorageLayout, readJsonFile, withLock, writeJsonFile } from "./storage.js";
import { syncNow } from "./sync.js";

const DEBOUNCE_WINDOW_MS = 2 * 60 * 1000;
const SCHEDULE_FILENAME = "sync-schedule.json";

const scheduledSyncRunning = new Set<string>();

type ToolContext = {
  pluginConfig?: unknown;
};

type SyncSchedule = {
  nextSyncAt: string; // ISO
  reason: string;
  scheduledAt: string; // ISO
};

function toSyncSchedule(value: unknown): SyncSchedule | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const raw = value as Partial<SyncSchedule>;
  if (typeof raw.nextSyncAt !== "string" || !raw.nextSyncAt.trim()) return null;
  if (typeof raw.reason !== "string") return null;
  if (typeof raw.scheduledAt !== "string" || !raw.scheduledAt.trim()) return null;
  return {
    nextSyncAt: raw.nextSyncAt,
    reason: raw.reason,
    scheduledAt: raw.scheduledAt,
  };
}

async function resolveSchedulePath(storeKey: string): Promise<string> {
  const layout = await ensureStorageLayout(storeKey);
  return path.join(layout.baseDir, SCHEDULE_FILENAME);
}

async function removeScheduleFile(schedulePath: string): Promise<void> {
  await unlink(schedulePath).catch(() => undefined);
}

export async function scheduleDebouncedSync(storeKey: string, reason: string): Promise<void> {
  const normalizedStoreKey = storeKey.trim().toLowerCase();
  const normalizedReason = reason.trim();
  const schedulePath = await resolveSchedulePath(normalizedStoreKey);

  await withLock(schedulePath, async () => {
    const nowMs = Date.now();
    const priorRead = await readJsonFile<SyncSchedule | null>(schedulePath, null).catch(() => ({
      value: null as SyncSchedule | null,
      exists: false,
    }));

    const prior = toSyncSchedule(priorRead.value);
    if (prior) {
      const nextMs = Date.parse(prior.nextSyncAt);
      if (Number.isFinite(nextMs)) {
        // Already scheduled (even if overdue) -> keep the existing schedule.
        return;
      }
    }

    const scheduledAt = new Date(nowMs).toISOString();
    const nextSyncAt = new Date(nowMs + DEBOUNCE_WINDOW_MS).toISOString();
    const schedule: SyncSchedule = {
      nextSyncAt,
      reason: normalizedReason || "(unspecified)",
      scheduledAt,
    };

    await writeJsonFile(schedulePath, schedule);
  });
}

export async function getNextScheduledSync(storeKey: string): Promise<Date | null> {
  const normalizedStoreKey = storeKey.trim().toLowerCase();
  const schedulePath = await resolveSchedulePath(normalizedStoreKey);

  return withLock(schedulePath, async () => {
    const read = await readJsonFile<SyncSchedule | null>(schedulePath, null).catch(() => ({
      value: null as SyncSchedule | null,
      exists: false,
    }));
    if (!read.exists || !read.value) {
      return null;
    }
    const schedule = toSyncSchedule(read.value);
    if (!schedule) {
      await removeScheduleFile(schedulePath);
      return null;
    }

    const nextMs = Date.parse(schedule.nextSyncAt);
    if (!Number.isFinite(nextMs)) {
      await removeScheduleFile(schedulePath);
      return null;
    }
    return new Date(nextMs);
  });
}

export async function executeScheduledSync(storeKey: string, context?: ToolContext): Promise<void> {
  const normalizedStoreKey = storeKey.trim().toLowerCase();
  const schedulePath = await resolveSchedulePath(normalizedStoreKey);

  if (scheduledSyncRunning.has(normalizedStoreKey)) {
    return;
  }
  scheduledSyncRunning.add(normalizedStoreKey);

  try {
    await withLock(schedulePath, async () => {
      const read = await readJsonFile<SyncSchedule | null>(schedulePath, null).catch(() => ({
        value: null as SyncSchedule | null,
        exists: false,
      }));
      if (!read.exists || !read.value) {
        return;
      }

      const schedule = toSyncSchedule(read.value);
      if (!schedule) {
        await removeScheduleFile(schedulePath);
        return;
      }

      const nextMs = Date.parse(schedule.nextSyncAt);
      if (!Number.isFinite(nextMs)) {
        await removeScheduleFile(schedulePath);
        return;
      }

      const nowMs = Date.now();
      if (nextMs > nowMs) {
        return;
      }

      const result = await syncNow({ triggeredBy: "webhook" }, context);
      const ok = Boolean((result as { details?: { ok?: unknown } }).details?.ok);
      if (ok) {
        await removeScheduleFile(schedulePath);
      }
    });
  } finally {
    scheduledSyncRunning.delete(normalizedStoreKey);
  }
}
