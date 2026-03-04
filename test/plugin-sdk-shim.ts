import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------
// Direct runtime re-exports from self-contained modules (safe dependency chains)
// ---------------------------------------------------------------------------
export {
  withFileLock,
  acquireFileLock,
} from "../reference/openclaw/src/plugin-sdk/file-lock.ts";
// webhook-path.ts has no external imports — safe to re-export directly.
export { normalizeWebhookPath } from "../reference/openclaw/src/plugin-sdk/webhook-path.ts";
// webhook-targets.ts imports plugins/http-registry.ts which chains into
// plugins/registry.ts → hooks/internal-hooks.ts → logging/subsystem.ts → chalk
// (chalk not installed here). Inline the single function we need instead.
export function rejectNonPostWebhookRequest(
  req: import("node:http").IncomingMessage,
  res: import("node:http").ServerResponse,
): boolean {
  if (req.method === "POST") {
    return false;
  }
  res.statusCode = 405;
  (res as import("node:http").ServerResponse).setHeader("Allow", "POST");
  res.end("Method Not Allowed");
  return true;
}
export {
  readRequestBodyWithLimit,
  isRequestBodyLimitError,
  requestBodyErrorToText,
} from "../reference/openclaw/src/infra/http-body.ts";

// ---------------------------------------------------------------------------
// Shim-local copies from Reference/openclaw/src/plugin-sdk/json-store.ts
// NOTE: Do not re-export json-store.ts directly because it imports ../utils.js,
// which chains into globals/logging modules with external dependencies.
//
// Source references:
// - safeParseJson equivalent: Reference/openclaw/src/utils.ts:47-53
// - readJsonFileWithFallback: Reference/openclaw/src/plugin-sdk/json-store.ts:6-24
// - writeJsonFileAtomically: Reference/openclaw/src/plugin-sdk/json-store.ts:26-35
// ---------------------------------------------------------------------------

export function safeParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function readJsonFileWithFallback<T>(
  filePath: string,
  fallback: T,
): Promise<{ value: T; exists: boolean }> {
  try {
    const raw = await fs.promises.readFile(filePath, "utf-8");
    const parsed = safeParseJson<T>(raw);
    if (parsed == null) {
      return { value: fallback, exists: true };
    }
    return { value: parsed, exists: true };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ENOENT") {
      return { value: fallback, exists: false };
    }
    return { value: fallback, exists: false };
  }
}

export async function writeJsonFileAtomically(filePath: string, value: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
  const tmp = path.join(dir, `${path.basename(filePath)}.${crypto.randomUUID()}.tmp`);
  await fs.promises.writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, {
    encoding: "utf-8",
  });
  await fs.promises.chmod(tmp, 0o600);
  await fs.promises.rename(tmp, filePath);
}

// ---------------------------------------------------------------------------
// Type-only exports (erased at runtime)
// Safe to re-export only from modules with no runtime side-effect chains.
// Avoid re-exporting from plugins/types.ts, config/config.ts, etc. —
// those import logging/subsystem.ts at runtime (chalk dep, not installed here).
// ---------------------------------------------------------------------------
export type { FileLockOptions, FileLockHandle } from "../reference/openclaw/src/plugin-sdk/file-lock.ts";
