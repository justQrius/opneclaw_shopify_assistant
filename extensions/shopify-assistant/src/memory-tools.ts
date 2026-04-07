import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { ToolContext } from "./admin-tools.js";
import { toSafeErrorMessage } from "./utils.js";

export type MerchantPreferenceFocus = "bookkeeping" | "followups" | "supplier" | "general";
export type PreferenceKind = "preference" | "pattern";
export type ConfirmationAction = "confirm" | "reject";

type ManagedPreferenceEntry = {
  statement: string;
  source: "explicit" | "confirmed-pattern";
  updatedAt: string;
};

type RejectedPatternEntry = {
  statement: string;
  rejectedAt: string;
};

type ManagedPreferenceStore = {
  bookkeeping: ManagedPreferenceEntry[];
  followups: ManagedPreferenceEntry[];
  supplier: ManagedPreferenceEntry[];
  general: ManagedPreferenceEntry[];
  rejectedPatterns: {
    bookkeeping: RejectedPatternEntry[];
    followups: RejectedPatternEntry[];
    supplier: RejectedPatternEntry[];
    general: RejectedPatternEntry[];
  };
};

type ObservedPattern = {
  focus: MerchantPreferenceFocus;
  statement: string;
  evidence: string;
  count: number;
};

type MerchantPreferenceReport = {
  focus: MerchantPreferenceFocus;
  openingLine: string;
  confirmedPreferences: string[];
  observedPatterns: ObservedPattern[];
  unknowns: string[];
};

const USER_MARKER_START = "<!-- OPENCLAW_ASSISTANT_PREFERENCES_START -->";
const USER_MARKER_END = "<!-- OPENCLAW_ASSISTANT_PREFERENCES_END -->";
const DEFAULT_SESSION_SCAN_LIMIT = 6;

function focusKey(value: unknown): MerchantPreferenceFocus {
  if (value === "bookkeeping" || value === "followups" || value === "supplier") return value;
  return "general";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function emptyStore(): ManagedPreferenceStore {
  return {
    bookkeeping: [],
    followups: [],
    supplier: [],
    general: [],
    rejectedPatterns: {
      bookkeeping: [],
      followups: [],
      supplier: [],
      general: [],
    },
  };
}

function normalizeManagedEntry(value: unknown): ManagedPreferenceEntry | null {
  if (!isRecord(value)) return null;
  const statement = typeof value.statement === "string" ? value.statement.trim() : "";
  if (!statement) return null;
  return {
    statement,
    source: value.source === "confirmed-pattern" ? "confirmed-pattern" : "explicit",
    updatedAt:
      typeof value.updatedAt === "string" && value.updatedAt.trim() ? value.updatedAt.trim() : new Date().toISOString(),
  };
}

function normalizeRejectedEntry(value: unknown): RejectedPatternEntry | null {
  if (!isRecord(value)) return null;
  const statement = typeof value.statement === "string" ? value.statement.trim() : "";
  if (!statement) return null;
  return {
    statement,
    rejectedAt:
      typeof value.rejectedAt === "string" && value.rejectedAt.trim()
        ? value.rejectedAt.trim()
        : new Date().toISOString(),
  };
}

function normalizeStore(value: unknown): ManagedPreferenceStore {
  if (!isRecord(value)) return emptyStore();
  const next = emptyStore();
  for (const focus of ["bookkeeping", "followups", "supplier", "general"] as const) {
    const entries = Array.isArray(value[focus]) ? value[focus] : [];
    next[focus] = entries.map(normalizeManagedEntry).filter((entry): entry is ManagedPreferenceEntry => Boolean(entry));
    const rejectedBlock = isRecord(value.rejectedPatterns) ? value.rejectedPatterns : {};
    const rejectedEntries = Array.isArray(rejectedBlock[focus]) ? rejectedBlock[focus] : [];
    next.rejectedPatterns[focus] = rejectedEntries
      .map(normalizeRejectedEntry)
      .filter((entry): entry is RejectedPatternEntry => Boolean(entry));
  }
  return next;
}

function uniqueStatements(entries: ManagedPreferenceEntry[]): ManagedPreferenceEntry[] {
  const seen = new Set<string>();
  const result: ManagedPreferenceEntry[] = [];
  for (const entry of entries) {
    const key = entry.statement.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}

export function resolveWorkspaceDir(env: NodeJS.ProcessEnv = process.env): string {
  if (typeof env.OPENCLAW_WORKSPACE_DIR === "string" && env.OPENCLAW_WORKSPACE_DIR.trim()) {
    return env.OPENCLAW_WORKSPACE_DIR.trim();
  }
  const home = env.HOME?.trim() || env.USERPROFILE?.trim() || process.cwd();
  return path.join(home, ".openclaw", "workspace");
}

function userFilePath(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "USER.md");
}

function sessionMemoryRoot(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "memory");
}

async function ensureWorkspaceDirExists(env?: NodeJS.ProcessEnv): Promise<void> {
  await fs.mkdir(resolveWorkspaceDir(env), { recursive: true });
}

export function renderManagedUserContent(store: ManagedPreferenceStore): string {
  const summaryLines = [
    "# USER.md - Owner Context",
    "",
    "This file stores stable owner-specific preferences and confirmed repeated patterns for the repo-managed operator lane.",
    "",
    "## Confirmed Preference Summary",
  ];

  for (const focus of ["bookkeeping", "followups", "supplier", "general"] as const) {
    const entries = uniqueStatements(store[focus]);
    summaryLines.push("", `### ${focus}`);
    if (entries.length === 0) {
      summaryLines.push("- none recorded yet");
      continue;
    }
    for (const entry of entries) {
      summaryLines.push(`- ${entry.statement} (${entry.source}, updated ${entry.updatedAt})`);
    }
  }

  summaryLines.push(
    "",
    USER_MARKER_START,
    "```json",
    JSON.stringify(store, null, 2),
    "```",
    USER_MARKER_END,
    "",
  );

  return summaryLines.join("\n");
}

export function parseManagedUserContent(content: string): ManagedPreferenceStore {
  const start = content.indexOf(USER_MARKER_START);
  const end = content.indexOf(USER_MARKER_END);
  if (start === -1 || end === -1 || end <= start) return emptyStore();
  const block = content.slice(start + USER_MARKER_START.length, end);
  const match = block.match(/```json\s*([\s\S]*?)\s*```/);
  if (!match) return emptyStore();
  try {
    return normalizeStore(JSON.parse(match[1]));
  } catch {
    return emptyStore();
  }
}

async function readManagedStore(env?: NodeJS.ProcessEnv): Promise<ManagedPreferenceStore> {
  try {
    const content = await fs.readFile(userFilePath(env), "utf-8");
    return parseManagedUserContent(content);
  } catch {
    return emptyStore();
  }
}

async function writeManagedStore(store: ManagedPreferenceStore, env?: NodeJS.ProcessEnv): Promise<void> {
  await ensureWorkspaceDirExists(env);
  await fs.writeFile(userFilePath(env), renderManagedUserContent(store), "utf-8");
}

async function listFilesRecursive(root: string): Promise<string[]> {
  const results: string[] = [];
  async function walk(current: string): Promise<void> {
    let entries: Array<{ name: string; isDirectory: () => boolean; isFile: () => boolean }>;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const nextPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(nextPath);
      } else if (entry.isFile()) {
        results.push(nextPath);
      }
    }
  }
  await walk(root);
  return results;
}

async function loadRecentSessionTexts(env?: NodeJS.ProcessEnv): Promise<string[]> {
  const root = sessionMemoryRoot(env);
  const files = await listFilesRecursive(root);
  const textFiles = files
    .filter((file) => /\.(md|txt|jsonl?|log)$/i.test(file))
    .sort()
    .slice(-DEFAULT_SESSION_SCAN_LIMIT);
  const contents = await Promise.all(
    textFiles.map(async (file) => {
      try {
        return await fs.readFile(file, "utf-8");
      } catch {
        return "";
      }
    }),
  );
  return contents.filter((entry) => entry.trim().length > 0);
}

function observedPatternCounts(sessionTexts: string[]): ObservedPattern[] {
  const joined = sessionTexts.join("\n").toLowerCase();
  const patterns: Array<{
    focus: MerchantPreferenceFocus;
    statement: string;
    regex: RegExp;
    evidence: string;
  }> = [
    {
      focus: "bookkeeping",
      statement: "You usually want bookkeeping review prep centered on the packet you should bring into the conversation.",
      regex: /bookkeep|bookkeeper|payout review|what should i have in front of me|prepare my bookkeeping review/g,
      evidence: "Repeated bookkeeping-review prep asks showed up across recent sessions.",
    },
    {
      focus: "followups",
      statement: "You often want a direct reminder of likely forgotten follow-ups rather than only a status summary.",
      regex: /what follow-ups am i probably forgetting|forgetting again|follow[- ]?ups?/g,
      evidence: "Repeated follow-up and forgetting-oriented asks showed up across recent sessions.",
    },
  ];

  return patterns
    .map((pattern) => {
      const count = (joined.match(pattern.regex) ?? []).length;
      return {
        focus: pattern.focus,
        statement: pattern.statement,
        evidence: pattern.evidence,
        count,
      };
    })
    .filter((pattern) => pattern.count >= 2);
}

function filterObservedPatterns(
  store: ManagedPreferenceStore,
  focus: MerchantPreferenceFocus,
  patterns: ObservedPattern[],
): ObservedPattern[] {
  const rejected = new Set(store.rejectedPatterns[focus].map((entry) => entry.statement.toLowerCase()));
  const confirmed = new Set(store[focus].map((entry) => entry.statement.toLowerCase()));
  return patterns.filter((pattern) => {
    if (pattern.focus !== focus && focus !== "general") return false;
    const key = pattern.statement.toLowerCase();
    return !rejected.has(key) && !confirmed.has(key);
  });
}

function buildPreferenceOpeningLine(
  focus: MerchantPreferenceFocus,
  confirmed: ManagedPreferenceEntry[],
  observed: ObservedPattern[],
): string {
  const label = focus === "bookkeeping" ? "Bookkeeping" : focus === "followups" ? "Follow-up" : "Owner";
  if (confirmed.length > 0 && observed.length > 0) {
    return `${label} memory now includes confirmed preferences plus one possible repeated pattern to confirm.`;
  }
  if (confirmed.length > 0) {
    return `${label} memory now has confirmed preferences to personalize the next answer.`;
  }
  if (observed.length > 0) {
    return `${label} memory does not have confirmed preferences yet, but a repeated pattern is starting to show.`;
  }
  return `${label} memory is still thin from the current workspace and session history.`;
}

export function renderPreferenceContextText(report: MerchantPreferenceReport): string {
  const lines = [report.openingLine];
  lines.push("", "Confirmed preferences:");
  lines.push(
    ...(report.confirmedPreferences.length > 0
      ? report.confirmedPreferences.map((entry) => `- ${entry}`)
      : ["- No confirmed preferences recorded yet."]),
  );
  lines.push("", "Observed repeated patterns to confirm:");
  lines.push(
    ...(report.observedPatterns.length > 0
      ? report.observedPatterns.map(
          (pattern) =>
            `- ${pattern.statement} Evidence: ${pattern.evidence} Seen ${pattern.count} time${pattern.count === 1 ? "" : "s"}.`,
        )
      : ["- No repeated patterns are strong enough to suggest yet."]),
  );
  lines.push("", "Unknown from the current memory surface:");
  lines.push(...report.unknowns.map((item) => `- ${item}`));
  return lines.join("\n");
}

export async function preferenceContext(
  args: { focus?: MerchantPreferenceFocus } = {},
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv }
) {
  const focus = focusKey(args.focus);
  try {
    const store = await readManagedStore(deps?.env);
    const sessionTexts = await loadRecentSessionTexts(deps?.env);
    const confirmed = uniqueStatements(store[focus]);
    const observed = filterObservedPatterns(store, focus, observedPatternCounts(sessionTexts));
    const report: MerchantPreferenceReport = {
      focus,
      openingLine: buildPreferenceOpeningLine(focus, confirmed, observed),
      confirmedPreferences: confirmed.map((entry) => entry.statement),
      observedPatterns: observed,
      unknowns: [
        "Only workspace-native memory and recent session-memory hook output are included in this slice.",
        "Patterns are observational until the owner confirms them.",
      ],
    };
    return {
      content: [{ type: "text" as const, text: renderPreferenceContextText(report) }],
      details: {
        ok: true as const,
        operation: "operator.preferenceContext",
        report,
      },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Preference Context\n\n${message}` }],
      details: {
        ok: false as const,
        operation: "operator.preferenceContext",
        error: message,
      },
    };
  }
}

function upsertPreferenceEntry(entries: ManagedPreferenceEntry[], entry: ManagedPreferenceEntry): ManagedPreferenceEntry[] {
  const filtered = entries.filter((current) => current.statement.toLowerCase() !== entry.statement.toLowerCase());
  filtered.unshift(entry);
  return uniqueStatements(filtered);
}

export async function preferenceConfirm(
  args: {
    focus?: MerchantPreferenceFocus;
    statement: string;
    kind?: PreferenceKind;
    action?: ConfirmationAction;
  },
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; now?: Date }
) {
  const focus = focusKey(args.focus);
  const statement = typeof args?.statement === "string" ? args.statement.trim() : "";
  if (!statement) {
    return {
      content: [{ type: "text" as const, text: "operator.preferenceConfirm requires a preference or pattern statement." }],
      details: {
        ok: false as const,
        operation: "operator.preferenceConfirm",
        error: "statement is required",
      },
    };
  }
  const kind: PreferenceKind = args.kind === "pattern" ? "pattern" : "preference";
  const action: ConfirmationAction = args.action === "reject" ? "reject" : "confirm";
  try {
    const store = await readManagedStore(deps?.env);
    const now = (deps?.now ?? new Date()).toISOString();
    if (action === "confirm") {
      store[focus] = upsertPreferenceEntry(store[focus], {
        statement,
        source: kind === "pattern" ? "confirmed-pattern" : "explicit",
        updatedAt: now,
      });
      store.rejectedPatterns[focus] = store.rejectedPatterns[focus].filter(
        (entry) => entry.statement.toLowerCase() !== statement.toLowerCase(),
      );
    } else {
      store.rejectedPatterns[focus] = [
        ...store.rejectedPatterns[focus].filter((entry) => entry.statement.toLowerCase() !== statement.toLowerCase()),
        { statement, rejectedAt: now },
      ];
      if (kind === "pattern") {
        store[focus] = store[focus].filter((entry) => entry.statement.toLowerCase() !== statement.toLowerCase());
      }
    }
    await writeManagedStore(store, deps?.env);
    const text =
      action === "confirm"
        ? `Saved for ${focus}: ${statement}`
        : `Rejected for ${focus}: ${statement}`;
    return {
      content: [{ type: "text" as const, text }],
      details: {
        ok: true as const,
        operation: "operator.preferenceConfirm",
        focus,
        action,
        kind,
        statement,
      },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Preference Confirm\n\n${message}` }],
      details: {
        ok: false as const,
        operation: "operator.preferenceConfirm",
        error: message,
      },
    };
  }
}

export const preferenceContextTool = {
  name: "operator.preferenceContext",
  label: "Operator Preference Context",
  description:
    "Read owner-specific confirmed preferences and repeated-pattern suggestions for prompts about how the operator usually prepares bookkeeping reviews or follow-ups.",
  parameters: {
    type: "object",
    properties: {
      focus: { type: "string", enum: ["bookkeeping", "followups", "supplier", "general"] },
    },
  },
  async execute(args: { focus?: MerchantPreferenceFocus }, context?: ToolContext) {
    return preferenceContext(args, context);
  },
};

export const preferenceConfirmTool = {
  name: "operator.preferenceConfirm",
  label: "Operator Preference Confirm",
  description:
    "Record a merchant-confirmed preference or accept/reject an observed repeated pattern after the owner says that a suggested default is right or wrong.",
  parameters: {
    type: "object",
    properties: {
      focus: { type: "string", enum: ["bookkeeping", "followups", "supplier", "general"] },
      statement: { type: "string" },
      kind: { type: "string", enum: ["preference", "pattern"] },
      action: { type: "string", enum: ["confirm", "reject"] },
    },
    required: ["statement"],
  },
  async execute(
    args: { focus?: MerchantPreferenceFocus; statement: string; kind?: PreferenceKind; action?: ConfirmationAction },
    context?: ToolContext,
  ) {
    return preferenceConfirm(args, context);
  },
};
