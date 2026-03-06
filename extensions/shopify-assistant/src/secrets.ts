import { exec as execCb } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import type { SecretRef } from "openclaw/plugin-sdk";

// Temporary: plugin SDK typings currently don't export SecretRef in this worktree.
// We locally augment the module so the extension can type-check without touching core.
declare module "openclaw/plugin-sdk" {
  export type SecretRefSource = "env" | "file" | "exec";
  export type SecretRef = {
    source: SecretRefSource;
    provider: string;
    id: string;
  };
}

const exec = promisify(execCb);
const ALLOW_SECRET_EXEC_ENV = "OPENCLAW_ALLOW_SECRET_EXEC";

/**
 * Resolved secret value with metadata
 */
export interface ResolvedSecret {
  value: string;
  source: string;
  provider: string;
}

/**
 * Error when secret cannot be resolved
 */
export class SecretResolutionError extends Error {
  constructor(
    message: string,
    public readonly ref: SecretRef,
    options?: { cause?: unknown }
  ) {
    super(message, options);
    this.name = "SecretResolutionError";
  }
}

function assertNonEmptyString(value: unknown, field: string, ref: SecretRef): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new SecretResolutionError(`Invalid SecretRef: ${field} must be a non-empty string`, ref);
  }
  return value;
}

function parseSecretFileContent(content: string): string {
  const trimmed = content.trim();
  if (trimmed === "") return "";

  try {
    const parsed: unknown = JSON.parse(trimmed);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "value" in parsed &&
      (parsed as { value?: unknown }).value !== undefined
    ) {
      return String((parsed as { value?: unknown }).value ?? "").trim();
    }

    if (
      typeof parsed === "string" ||
      typeof parsed === "number" ||
      typeof parsed === "boolean" ||
      parsed === null
    ) {
      return String(parsed ?? "").trim();
    }
  } catch {
    // Not JSON; treat as plain text.
  }

  return trimmed;
}

/**
 * Resolve a SecretRef to its actual value.
 * Supports three sources:
 * - "env": Read from environment variable
 * - "file": Read from file (JSON or plain text)
 * - "exec": Execute command to get secret
 *
 * Note: In production, this integrates with OpenClaw's secrets system.
 * For now, we implement basic resolution for MVP.
 */
export async function resolveSecretRef(
  ref: SecretRef,
  env: NodeJS.ProcessEnv = process.env
): Promise<ResolvedSecret> {
  if (!ref || typeof ref !== "object") {
    throw new SecretResolutionError("Invalid SecretRef: must be an object", ref);
  }

  const source = assertNonEmptyString(ref.source, "source", ref);
  const provider = typeof ref.provider === "string" && ref.provider.trim() ? ref.provider.trim() : "default";
  const id = assertNonEmptyString(ref.id, "id", ref);

  switch (source) {
    case "env": {
      const value = env[id];
      if (typeof value !== "string" || value.trim() === "") {
        throw new SecretResolutionError(
          `Environment variable not set: ${id}`,
          ref
        );
      }
      return { value: value.trim(), source, provider };
    }

    case "file": {
      try {
        const content = await readFile(id, "utf8");
        const value = parseSecretFileContent(content);
        if (value === "") {
          throw new SecretResolutionError(`Secret file is empty: ${id}`, ref);
        }
        return { value, source, provider };
      } catch (cause) {
        throw new SecretResolutionError(
          `Failed to read secret from file: ${id}`,
          ref,
          { cause }
        );
      }
    }

    case "exec": {
      if (env[ALLOW_SECRET_EXEC_ENV] !== "1") {
        throw new SecretResolutionError(
          `Secret source "exec" is disabled by default. Set ${ALLOW_SECRET_EXEC_ENV}=1 to enable it.`,
          ref
        );
      }
      try {
        const { stdout, stderr } = await exec(id, {
          timeout: 10_000,
          windowsHide: true,
          maxBuffer: 10 * 1024 * 1024,
        });

        const value = stdout.trim();
        if (value === "") {
          const stderrPreview = stderr.trim().slice(0, 200);
          const extra = stderrPreview ? ` (stderr: ${stderrPreview})` : "";
          throw new SecretResolutionError(`Secret command produced no output: ${id}${extra}`, ref);
        }

        return { value, source, provider };
      } catch (cause) {
        throw new SecretResolutionError(`Failed to execute secret command: ${id}`, ref, { cause });
      }
    }

    default:
      throw new SecretResolutionError(`Unsupported secret source: ${source}`, ref);
  }
}

/**
 * Redact a secret value for logging.
 * Replaces the middle of the string with asterisks.
 */
export function redactSecret(value: string, visibleChars = 4): string {
  if (typeof value !== "string") return "***";
  const safeVisible = Number.isFinite(visibleChars) ? Math.max(0, Math.floor(visibleChars)) : 4;
  const trimmed = value.trim();
  if (trimmed === "") return "***";
  if (safeVisible === 0) return "***";
  if (trimmed.length <= safeVisible * 2 + 1) {
    return "*".repeat(Math.min(12, trimmed.length));
  }
  const start = trimmed.slice(0, safeVisible);
  const end = trimmed.slice(-safeVisible);
  return `${start}***${end}`;
}

/**
 * Check if a value looks like it might be a secret.
 * Used for automatic redaction in logs.
 */
export function isSecretLike(key: string): boolean {
  if (typeof key !== "string" || key.trim() === "") return false;

  const k = key.trim();
  const patterns: RegExp[] = [
    /(^|[^a-z0-9])(token|access[_-]?token|refresh[_-]?token)($|[^a-z0-9])/i,
    /(^|[^a-z0-9])(secret|client[_-]?secret)($|[^a-z0-9])/i,
    /(^|[^a-z0-9])(password|passwd|passphrase)($|[^a-z0-9])/i,
    /(^|[^a-z0-9])(api[_-]?key|private[_-]?key|public[_-]?key)($|[^a-z0-9])/i,
    /(^|[^a-z0-9])(auth|authorization|bearer)($|[^a-z0-9])/i,
    /(^|[^a-z0-9])(credential|credentials)($|[^a-z0-9])/i,
    /(^|[^a-z0-9])(signature|signed)($|[^a-z0-9])/i,
  ];

  return patterns.some((pattern) => pattern.test(k));
}
