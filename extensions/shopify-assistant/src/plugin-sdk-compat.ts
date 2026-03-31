import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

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

type FileLockHandle = {
  lockPath: string;
  release: () => Promise<void>;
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

async function acquireFileLock(filePath: string, options: FileLockOptions = {}): Promise<FileLockHandle> {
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

function safeParseJson<T>(raw: string): T | null {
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
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { value: fallback, exists: false };
    }
    return { value: fallback, exists: false };
  }
}

export async function writeJsonFileAtomically(filePath: string, value: unknown): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
  const tempPath = path.join(dir, `${path.basename(filePath)}.${crypto.randomUUID()}.tmp`);
  await fs.promises.writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, {
    encoding: "utf-8",
  });
  await fs.promises.chmod(tempPath, 0o600).catch(() => undefined);
  await fs.promises.rename(tempPath, filePath);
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
