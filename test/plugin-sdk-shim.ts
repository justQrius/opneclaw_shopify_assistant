import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";

export type FileLockOptions = {
  retries?:
    | number
    | {
        retries?: number;
        factor?: number;
        minTimeout?: number;
        maxTimeout?: number;
        randomize?: boolean;
      };
  stale?: number;
};

export type FileLockHandle = {
  lockPath: string;
  release: () => Promise<void>;
};

type RequestBodyErrorCode = "PAYLOAD_TOO_LARGE" | "REQUEST_TIMEOUT" | "REQUEST_ABORTED";

type RequestBodyLimitError = Error & {
  code: RequestBodyErrorCode;
  statusCode: number;
};

function normalizeRetryOptions(retries: FileLockOptions["retries"]) {
  if (typeof retries === "number") {
    return {
      retries,
      factor: 1.5,
      minTimeout: 25,
      maxTimeout: 250,
      randomize: true,
    };
  }

  return {
    retries: retries?.retries ?? 0,
    factor: retries?.factor ?? 1.5,
    minTimeout: retries?.minTimeout ?? 25,
    maxTimeout: retries?.maxTimeout ?? 250,
    randomize: retries?.randomize ?? true,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function removeIfStale(lockPath: string, staleMs: number): Promise<void> {
  try {
    const stat = await fs.promises.stat(lockPath);
    if (Date.now() - stat.mtimeMs > staleMs) {
      await fs.promises.unlink(lockPath).catch(() => undefined);
    }
  } catch {
    // The lock disappeared between checks; treat as already cleared.
  }
}

export async function acquireFileLock(
  filePath: string,
  options: FileLockOptions = {},
): Promise<FileLockHandle> {
  const lockPath = `${filePath}.lock`;
  const retry = normalizeRetryOptions(options.retries);
  const staleMs = options.stale ?? 60_000;

  for (let attempt = 0; ; attempt += 1) {
    try {
      await fs.promises.mkdir(path.dirname(lockPath), { recursive: true, mode: 0o700 });
      const handle = await fs.promises.open(lockPath, "wx");
      await handle.writeFile(`${process.pid}\n`);
      await handle.close();
      return {
        lockPath,
        release: async () => {
          await fs.promises.unlink(lockPath).catch(() => undefined);
        },
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST" || attempt >= retry.retries) {
        throw error;
      }

      await removeIfStale(lockPath, staleMs);

      const jitter = retry.randomize ? 0.5 + Math.random() : 1;
      const delay = Math.min(
        retry.maxTimeout,
        retry.minTimeout * Math.pow(retry.factor, attempt),
      );
      await sleep(Math.max(0, Math.floor(delay * jitter)));
    }
  }
}

export async function withFileLock<T>(
  filePath: string,
  options: FileLockOptions,
  fn: () => Promise<T>,
): Promise<T> {
  const handle = await acquireFileLock(filePath, options);
  try {
    return await fn();
  } finally {
    await handle.release();
  }
}

export function normalizeWebhookPath(rawPath: string): string {
  const trimmed = String(rawPath ?? "").trim();
  if (!trimmed || trimmed === "/") {
    return "/";
  }

  const normalized = trimmed
    .replace(/^[a-z]+:\/\/[^/]+/i, "")
    .replace(/\\/g, "/")
    .replace(/\/{2,}/g, "/");
  const withLeadingSlash = normalized.startsWith("/") ? normalized : `/${normalized}`;
  const withoutTrailingSlash =
    withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, "") : withLeadingSlash;
  return withoutTrailingSlash || "/";
}

export function rejectNonPostWebhookRequest(
  req: IncomingMessage,
  res: ServerResponse,
): boolean {
  if (req.method === "POST") {
    return false;
  }
  res.statusCode = 405;
  res.setHeader("Allow", "POST");
  res.end("Method Not Allowed");
  return true;
}

function createRequestBodyLimitError(
  code: RequestBodyErrorCode,
  message: string,
  statusCode: number,
): RequestBodyLimitError {
  const error = new Error(message) as RequestBodyLimitError;
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export async function readRequestBodyWithLimit(
  req: IncomingMessage,
  options: { maxBytes: number; timeoutMs: number },
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (err?: Error, body?: string) => {
      if (settled) return;
      settled = true;
      req.off("data", onData);
      req.off("end", onEnd);
      req.off("aborted", onAborted);
      req.off("error", onError);
      clearTimeout(timer);
      if (err) {
        reject(err);
        return;
      }
      resolve(body ?? "");
    };

    const onData = (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buffer.byteLength;
      if (totalBytes > options.maxBytes) {
        finish(
          createRequestBodyLimitError(
            "PAYLOAD_TOO_LARGE",
            "Webhook payload exceeds configured limit",
            413,
          ),
        );
        return;
      }
      chunks.push(buffer);
    };

    const onEnd = () => finish(undefined, Buffer.concat(chunks).toString("utf8"));
    const onAborted = () =>
      finish(createRequestBodyLimitError("REQUEST_ABORTED", "Webhook request was aborted", 400));
    const onError = (error: Error) => finish(error);

    const timer = setTimeout(() => {
      finish(
        createRequestBodyLimitError("REQUEST_TIMEOUT", "Timed out reading webhook body", 408),
      );
    }, options.timeoutMs);

    req.on("data", onData);
    req.once("end", onEnd);
    req.once("aborted", onAborted);
    req.once("error", onError);
  });
}

export function isRequestBodyLimitError(error: unknown): error is RequestBodyLimitError {
  const code = (error as { code?: unknown })?.code;
  const statusCode = (error as { statusCode?: unknown })?.statusCode;
  return (
    (code === "PAYLOAD_TOO_LARGE" || code === "REQUEST_TIMEOUT" || code === "REQUEST_ABORTED") &&
    typeof statusCode === "number"
  );
}

export function requestBodyErrorToText(code: RequestBodyErrorCode): string {
  switch (code) {
    case "PAYLOAD_TOO_LARGE":
      return "Payload Too Large";
    case "REQUEST_TIMEOUT":
      return "Request Timeout";
    case "REQUEST_ABORTED":
      return "Request Aborted";
    default:
      return "Invalid Request Body";
  }
}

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
  await fs.promises.chmod(tmp, 0o600).catch(() => undefined);
  await fs.promises.rename(tmp, filePath);
}

