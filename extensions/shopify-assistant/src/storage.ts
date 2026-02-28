import path from "node:path";
import os from "node:os";
import type { FileLockOptions } from "openclaw/plugin-sdk";
import { readJsonFileWithFallback, withFileLock, writeJsonFileAtomically } from "openclaw/plugin-sdk";

export interface StorageLayout {
  baseDir: string;
  snapshotsDir: string;
  auditDir: string;
}

/**
 * Resolve the OpenClaw state directory.
 * Priority:
 * 1. OPENCLAW_STATE_DIR environment variable
 * 2. ~/.openclaw (default)
 */
export function resolveStateDir(env?: NodeJS.ProcessEnv): string {
  const envStateDir = env?.OPENCLAW_STATE_DIR;
  if (envStateDir) {
    return path.resolve(envStateDir);
  }
  return path.join(os.homedir(), ".openclaw");
}

/**
 * Resolve the storage layout for shopify-assistant.
 * Layout: {stateDir}/shopify-assistant/{storeKey}/
 */
export function resolveStorageLayout(
  storeKey: string,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string }
): StorageLayout {
  const env = options?.env ?? process.env;
  const stateDir = options?.stateDir ?? resolveStateDir(env);
  const baseDir = path.join(stateDir, "shopify-assistant", storeKey);

  return {
    baseDir,
    snapshotsDir: path.join(baseDir, "snapshots"),
    auditDir: path.join(baseDir, "audit"),
  };
}

/**
 * Resolve file path for a snapshot file.
 */
export function resolveSnapshotPath(
  storeKey: string,
  filename: string,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string }
): string {
  const layout = resolveStorageLayout(storeKey, options);
  return path.join(layout.snapshotsDir, filename);
}

/**
 * Resolve file path for an audit log file.
 */
export function resolveAuditPath(
  storeKey: string,
  filename: string,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string }
): string {
  const layout = resolveStorageLayout(storeKey, options);
  return path.join(layout.auditDir, filename);
}

/**
 * Read JSON file with fallback value.
 * Uses atomic read operations.
 */
export async function readJsonFile<T>(
  filePath: string,
  fallback: T
): Promise<{ value: T; exists: boolean }> {
  return readJsonFileWithFallback(filePath, fallback);
}

/**
 * Write JSON file atomically.
 * Writes to a temp file first, then renames for atomicity.
 */
export async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  return writeJsonFileAtomically(filePath, value);
}

/**
 * Execute a function with exclusive file lock.
 * Prevents concurrent writes to the same file.
 */
export async function withLock<T>(
  filePath: string,
  fn: () => Promise<T>
): Promise<T> {
  const lockOptions: FileLockOptions = {
    retries: {
      retries: 6,
      factor: 1.35,
      minTimeout: 8,
      maxTimeout: 180,
      randomize: true,
    },
    stale: 60_000,
  };

  return withFileLock(filePath, lockOptions, fn);
}

/**
 * Retention policy configuration.
 */
export interface RetentionPolicy {
  snapshotDays: number; // Keep snapshots for N days (default: 30)
  auditDays: number; // Keep audit logs for N days (default: 90)
  maxAuditSizeBytes?: number; // Max total size for audit files (optional)
}

export const DEFAULT_RETENTION: RetentionPolicy = {
  snapshotDays: 30,
  auditDays: 90,
  maxAuditSizeBytes: 100 * 1024 * 1024, // 100MB
};

/**
 * Prune old snapshots based on retention policy.
 * Removes files older than the configured days.
 */
export async function pruneSnapshots(
  storeKey: string,
  policy: RetentionPolicy = DEFAULT_RETENTION,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string }
): Promise<{ removed: number; kept: number }> {
  const layout = resolveStorageLayout(storeKey, options);
  const cutoffTime = Date.now() - policy.snapshotDays * 24 * 60 * 60 * 1000;

  let removed = 0;
  let kept = 0;

  try {
    const { promises: fs } = await import("node:fs");
    const files = await fs.readdir(layout.snapshotsDir);

    for (const file of files) {
      if (!file.endsWith(".json")) continue;

      const filePath = path.join(layout.snapshotsDir, file);
      const stat = await fs.stat(filePath);

      if (stat.mtimeMs < cutoffTime) {
        await fs.unlink(filePath).catch(() => undefined);
        removed++;
      } else {
        kept++;
      }
    }
  } catch {
    // Directory might not exist yet
  }

  return { removed, kept };
}

/**
 * Prune old audit logs based on retention policy.
 * Removes files older than the configured days.
 */
export async function pruneAuditLogs(
  storeKey: string,
  policy: RetentionPolicy = DEFAULT_RETENTION,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string }
): Promise<{ removed: number; kept: number }> {
  const layout = resolveStorageLayout(storeKey, options);
  const cutoffTime = Date.now() - policy.auditDays * 24 * 60 * 60 * 1000;

  let removed = 0;
  let kept = 0;

  try {
    const { promises: fs } = await import("node:fs");
    const files = await fs.readdir(layout.auditDir);

    for (const file of files) {
      if (!file.endsWith(".jsonl")) continue;

      const filePath = path.join(layout.auditDir, file);
      const stat = await fs.stat(filePath);

      if (stat.mtimeMs < cutoffTime) {
        await fs.unlink(filePath).catch(() => undefined);
        removed++;
      } else {
        kept++;
      }
    }
  } catch {
    // Directory might not exist yet
  }

  return { removed, kept };
}

/**
 * Ensure storage directories exist.
 */
export async function ensureStorageLayout(
  storeKey: string,
  options?: { env?: NodeJS.ProcessEnv; stateDir?: string }
): Promise<StorageLayout> {
  const { promises: fs } = await import("node:fs");
  const layout = resolveStorageLayout(storeKey, options);

  await fs.mkdir(layout.snapshotsDir, { recursive: true, mode: 0o700 });
  await fs.mkdir(layout.auditDir, { recursive: true, mode: 0o700 });

  return layout;
}
