import crypto from "node:crypto";
import path from "node:path";

import { ensureStorageLayout, readJsonFile, withLock, writeJsonFile } from "./storage.js";

const REPLAY_TTL_MS = 10 * 60 * 1000;
const REPLAY_STORE_FILENAME = "webhook-replay.json";

type ReplayEntry = {
  key: string;
  timestamp: string; // ISO
};

type ReplayStore = {
  entries: ReplayEntry[];
  prunedAt?: string; // ISO
};

function toReplayStore(value: unknown): ReplayStore {
  if (!value || typeof value !== "object") {
    return { entries: [] };
  }

  const raw = value as Partial<ReplayStore>;
  const entries: ReplayEntry[] = Array.isArray(raw.entries)
    ? raw.entries
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const e = entry as Partial<ReplayEntry>;
          if (typeof e.key !== "string" || typeof e.timestamp !== "string") return null;
          if (!e.key.trim() || !e.timestamp.trim()) return null;
          return { key: e.key, timestamp: e.timestamp };
        })
        .filter((e): e is ReplayEntry => e !== null)
    : [];

  const prunedAt = typeof raw.prunedAt === "string" && raw.prunedAt.trim() ? raw.prunedAt : undefined;
  return { entries, prunedAt };
}

function pruneStore(store: ReplayStore, nowMs: number): ReplayStore {
  const cutoffMs = nowMs - REPLAY_TTL_MS;
  const latestByKey = new Map<string, number>();

  for (const entry of store.entries) {
    const tsMs = Date.parse(entry.timestamp);
    if (!Number.isFinite(tsMs)) continue;
    if (tsMs < cutoffMs) continue;
    const existing = latestByKey.get(entry.key);
    if (!existing || tsMs > existing) {
      latestByKey.set(entry.key, tsMs);
    }
  }

  const nextEntries: ReplayEntry[] = Array.from(latestByKey.entries()).map(([key, tsMs]) => ({
    key,
    timestamp: new Date(tsMs).toISOString(),
  }));

  return {
    entries: nextEntries,
    prunedAt: new Date(nowMs).toISOString(),
  };
}

async function resolveReplayStorePath(storeKey: string): Promise<string> {
  const layout = await ensureStorageLayout(storeKey);
  return path.join(layout.baseDir, REPLAY_STORE_FILENAME);
}

export function generateReplayKey(topic: string, shopDomain: string, rawBody: string): string {
  return crypto
    .createHash("sha256")
    .update(`${topic}\n${shopDomain}\n${rawBody}`, "utf8")
    .digest("hex");
}

export async function isReplay(storeKey: string, replayKey: string): Promise<boolean> {
  const storePath = await resolveReplayStorePath(storeKey);
  return withLock(storePath, async () => {
    const { value } = await readJsonFile<ReplayStore>(storePath, { entries: [] });
    const store = toReplayStore(value);
    const nowMs = Date.now();

    for (const entry of store.entries) {
      if (entry.key !== replayKey) continue;
      const tsMs = Date.parse(entry.timestamp);
      if (!Number.isFinite(tsMs)) return false;
      return nowMs - tsMs <= REPLAY_TTL_MS;
    }

    return false;
  });
}

export async function markReplay(storeKey: string, replayKey: string): Promise<void> {
  const storePath = await resolveReplayStorePath(storeKey);
  await withLock(storePath, async () => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const priorRead = await readJsonFile<ReplayStore>(storePath, { entries: [] });
    const prior = pruneStore(toReplayStore(priorRead.value), nowMs);

    const entries = prior.entries.filter((e) => e.key !== replayKey);
    entries.push({ key: replayKey, timestamp: nowIso });

    await writeJsonFile(storePath, {
      entries,
      prunedAt: prior.prunedAt,
    } satisfies ReplayStore);
  });
}

export async function pruneReplayStore(storeKey: string): Promise<void> {
  const storePath = await resolveReplayStorePath(storeKey);
  await withLock(storePath, async () => {
    const priorRead = await readJsonFile<ReplayStore | null>(storePath, null).catch(() => ({
      value: null as ReplayStore | null,
      exists: false,
    }));
    if (!priorRead.exists || !priorRead.value) {
      return;
    }

    const nowMs = Date.now();
    const prior = toReplayStore(priorRead.value);
    const next = pruneStore(prior, nowMs);

    await writeJsonFile(storePath, next);
  });
}
