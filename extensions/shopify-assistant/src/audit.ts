/**
 * Audit logging for Shopify Assistant
 * Append-only JSONL format with automatic redaction
 */

import { createHash } from "node:crypto";
import { mkdir, appendFile, stat, rename, readFile, writeFile } from "node:fs/promises";
import * as path from "node:path";
import type { StorageLayout } from "./storage.js";
import { isSecretLike, redactSecret } from "./secrets.js";

export interface AuditEvent {
  ts: string; // ISO timestamp
  kind: "snapshot_refresh" | "cron_run" | "query" | "alert" | "sync" | "webhook";
  storeKey: string;
  // Event-specific data (redacted)
  data: Record<string, unknown>;
  // Duration in ms (if applicable)
  durationMs?: number;
  // Result status
  ok: boolean;
  // Optional error message (sanitized)
  error?: string;
}

export interface AuditLogConfig {
  maxLinesPerFile: number; // Default: 10000
  maxFileSizeBytes: number; // Default: 10MB
  retentionDays: number; // Default: 90
}

export const DEFAULT_AUDIT_CONFIG: AuditLogConfig = {
  maxLinesPerFile: 10_000,
  maxFileSizeBytes: 10 * 1024 * 1024, // 10MB
  retentionDays: 90,
};

/**
 * Redact sensitive values from audit data
 * Recursively scans objects for secret-like keys
 */
export function redactAuditData(data: unknown): unknown {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data === "string") {
    // Check if the string itself looks like a secret
    if (data.length > 20 && /[a-zA-Z0-9+/]{20,}/.test(data)) {
      return redactSecret(data, 4);
    }
    return data;
  }

  if (typeof data === "number" || typeof data === "boolean") {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(redactAuditData);
  }

  if (typeof data === "object") {
    const redacted: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (isSecretLike(key)) {
        redacted[key] = "[REDACTED]";
      } else if (typeof value === "string" && value.length > 100) {
        // Long strings might contain sensitive data
        redacted[key] = value.slice(0, 100) + "...[truncated]";
      } else {
        redacted[key] = redactAuditData(value);
      }
    }
    return redacted;
  }

  return data;
}

/**
 * Sanitize error messages to remove sensitive data
 */
export function sanitizeError(error: unknown): string | undefined {
  if (error === null || error === undefined) {
    return undefined;
  }

  let message: string;
  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  } else {
    try {
      message = JSON.stringify(error);
    } catch {
      message = String(error);
    }
  }

  // Remove patterns that look like tokens/secrets
  const sanitized = message
    .replace(/[a-zA-Z0-9_-]*token[a-zA-Z0-9_-]*[:\s=]+['"]?[a-zA-Z0-9_-]{20,}['"]?/gi, "[TOKEN_REDACTED]")
    .replace(/[a-zA-Z0-9_-]*secret[a-zA-Z0-9_-]*[:\s=]+['"]?[a-zA-Z0-9_-]{20,}['"]?/gi, "[SECRET_REDACTED]")
    .replace(/[a-zA-Z0-9_-]*key[a-zA-Z0-9_-]*[:\s=]+['"]?[a-zA-Z0-9_-]{20,}['"]?/gi, "[KEY_REDACTED]")
    .replace(/X-Shopify-Access-Token:\s*\S+/gi, "X-Shopify-Access-Token: [REDACTED]");

  // Limit length
  if (sanitized.length > 500) {
    return sanitized.slice(0, 500) + "...[truncated]";
  }

  return sanitized;
}

/**
 * Format audit event as JSONL line
 */
function formatAuditLine(event: AuditEvent): string {
  const redactedEvent = {
    ...event,
    data: redactAuditData(event.data),
    error: event.error ? sanitizeError(event.error) : undefined,
  };
  return JSON.stringify(redactedEvent) + "\n";
}

/**
 * Get current audit file path
 */
function getAuditFilePath(layout: StorageLayout, date = new Date()): string {
  const dateStr = date.toISOString().split("T")[0]; // YYYY-MM-DD
  return path.join(layout.auditDir, `audit-${dateStr}.jsonl`);
}

/**
 * Append audit event to JSONL log
 */
export async function appendAuditEvent(
  layout: StorageLayout,
  event: Omit<AuditEvent, "ts">,
  config: AuditLogConfig = DEFAULT_AUDIT_CONFIG
): Promise<void> {
  const fullEvent: AuditEvent = {
    ...event,
    ts: new Date().toISOString(),
  };

  const line = formatAuditLine(fullEvent);
  const auditFile = getAuditFilePath(layout);

  // Ensure audit directory exists
  await mkdir(layout.auditDir, { recursive: true, mode: 0o700 });

  // Check if we need to rotate
  try {
    const stats = await stat(auditFile);
    if (stats.size > config.maxFileSizeBytes) {
      await rotateAuditFile(auditFile);
    }
  } catch {
    // File doesn't exist yet, that's fine
  }

  // Append the line
  await appendFile(auditFile, line, { encoding: "utf-8", mode: 0o600 });
}

/**
 * Rotate audit file when it gets too large
 */
async function rotateAuditFile(originalPath: string): Promise<void> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const rotatedPath = `${originalPath}.${timestamp}`;
  await rename(originalPath, rotatedPath);
}

/**
 * Read audit events from a date range
 */
export async function readAuditEvents(
  layout: StorageLayout,
  options?: {
    startDate?: Date;
    endDate?: Date;
    kind?: AuditEvent["kind"];
    limit?: number;
  }
): Promise<AuditEvent[]> {
  const events: AuditEvent[] = [];
  const limit = options?.limit ?? 1000;

  try {
    const files = await readFile(layout.auditDir, "utf-8").then(
      () => [],
      () => []
    );

    // List audit files
    const { readdir } = await import("node:fs/promises");
    const allFiles = await readdir(layout.auditDir).catch(() => [] as string[]);
    const auditFiles = allFiles
      .filter((f) => f.startsWith("audit-") && f.endsWith(".jsonl"))
      .sort()
      .reverse(); // Most recent first

    for (const filename of auditFiles) {
      if (events.length >= limit) break;

      const filePath = path.join(layout.auditDir, filename);
      const content = await readFile(filePath, "utf-8").catch(() => "");

      const lines = content.split("\n").filter((line) => line.trim());

      for (const line of lines.reverse()) {
        if (events.length >= limit) break;

        try {
          const event = JSON.parse(line) as AuditEvent;

          // Filter by date range
          if (options?.startDate && new Date(event.ts) < options.startDate) {
            continue;
          }
          if (options?.endDate && new Date(event.ts) > options.endDate) {
            continue;
          }

          // Filter by kind
          if (options?.kind && event.kind !== options.kind) {
            continue;
          }

          events.push(event);
        } catch {
          // Skip malformed lines
          continue;
        }
      }
    }
  } catch {
    // Directory might not exist
  }

  return events.reverse(); // Oldest first
}

/**
 * Prune old audit files based on retention policy
 */
export async function pruneAuditFiles(
  layout: StorageLayout,
  retentionDays: number = DEFAULT_AUDIT_CONFIG.retentionDays
): Promise<{ removed: number; kept: number }> {
  const cutoffTime = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  let kept = 0;

  try {
    const { readdir, stat, unlink } = await import("node:fs/promises");
    const files = await readdir(layout.auditDir);

    for (const file of files) {
      if (!file.startsWith("audit-")) continue;

      const filePath = path.join(layout.auditDir, file);
      const stats = await stat(filePath);

      if (stats.mtimeMs < cutoffTime) {
        await unlink(filePath).catch(() => undefined);
        removed++;
      } else {
        kept++;
      }
    }
  } catch {
    // Directory might not exist
  }

  return { removed, kept };
}

/**
 * Create audit event helpers for common operations
 */
export function createAuditLogger(layout: StorageLayout, storeKey: string) {
  return {
    async logSnapshotRefresh(
      data: { ordersCount: number; productsCount: number },
      ok: boolean,
      durationMs?: number,
      error?: unknown
    ): Promise<void> {
      await appendAuditEvent(layout, {
        kind: "snapshot_refresh",
        storeKey,
        data,
        ok,
        durationMs,
        error: error ? sanitizeError(error) : undefined,
      });
    },

    async logCronRun(
      data: { jobType: string; schedule: string },
      ok: boolean,
      durationMs?: number,
      error?: unknown
    ): Promise<void> {
      await appendAuditEvent(layout, {
        kind: "cron_run",
        storeKey,
        data,
        ok,
        durationMs,
        error: error ? sanitizeError(error) : undefined,
      });
    },

    async logQuery(
      data: { intent: string; params?: Record<string, unknown> },
      ok: boolean,
      durationMs?: number
    ): Promise<void> {
      await appendAuditEvent(layout, {
        kind: "query",
        storeKey,
        data,
        ok,
        durationMs,
      });
    },

    async logAlert(
      data: { rule: string; severity: string; details?: Record<string, unknown> },
      ok: boolean
    ): Promise<void> {
      await appendAuditEvent(layout, {
        kind: "alert",
        storeKey,
        data,
        ok,
      });
    },

    async logSync(
      data: { triggeredBy: "manual" | "cron" | "webhook" },
      ok: boolean,
      durationMs?: number,
      error?: unknown
    ): Promise<void> {
      await appendAuditEvent(layout, {
        kind: "sync",
        storeKey,
        data,
        ok,
        durationMs,
        error: error ? sanitizeError(error) : undefined,
      });
    },

    async logWebhook(
      data: { topic: string; shopDomain: string; processed: boolean },
      ok: boolean
    ): Promise<void> {
      await appendAuditEvent(layout, {
        kind: "webhook",
        storeKey,
        data,
        ok,
      });
    },
  };
}

export type AuditLogger = ReturnType<typeof createAuditLogger>;
