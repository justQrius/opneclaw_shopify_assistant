import * as fs from "node:fs/promises";
import * as path from "node:path";

import { parseManagedUserContent, resolveWorkspaceDir } from "./memory-tools.js";
import { addDaysIsoDate, formatDateInTimeZone, toSafeErrorMessage } from "./utils.js";

type ToolContext = {
  pluginConfig?: unknown;
};

export type FollowupFocus = "customer" | "supplier" | "finance" | "operations" | "strategy" | "general";
export type FollowupStatus = "open" | "resolved";

type FollowupItem = {
  id: string;
  title: string;
  focus: FollowupFocus;
  status: FollowupStatus;
  dueDate?: string;
  source?: string;
  notes?: string;
  updatedAt: string;
  resolvedAt?: string;
  resolutionNote?: string;
};

type FollowupStore = {
  items: FollowupItem[];
};

type FollowupListReport = {
  openingLine: string;
  preferenceLine?: string;
  overviewLine: string;
  dueSoon: FollowupItem[];
  stale: FollowupItem[];
  openItems: FollowupItem[];
  recentResolved: FollowupItem[];
  unknowns: string[];
};

const OPEN_LOOPS_MARKER_START = "<!-- OPENCLAW_ASSISTANT_OPEN_LOOPS_START -->";
const OPEN_LOOPS_MARKER_END = "<!-- OPENCLAW_ASSISTANT_OPEN_LOOPS_END -->";
const DEFAULT_MAX_ITEMS = 8;
const MAX_ITEMS = 20;
const DEFAULT_DUE_WITHIN_DAYS = 7;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeFocus(value: unknown): FollowupFocus {
  if (
    value === "customer" ||
    value === "supplier" ||
    value === "finance" ||
    value === "operations" ||
    value === "strategy"
  ) {
    return value;
  }
  return "general";
}

function normalizeStatus(value: unknown): FollowupStatus {
  return value === "resolved" ? "resolved" : "open";
}

function parseBoundedInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const normalized = Math.floor(value);
  if (normalized < min || normalized > max) return fallback;
  return normalized;
}

function isoDateOrUndefined(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : undefined;
}

function normalizeItem(value: unknown): FollowupItem | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (!id || !title) return null;
  return {
    id,
    title,
    focus: normalizeFocus(value.focus),
    status: normalizeStatus(value.status),
    dueDate: isoDateOrUndefined(value.dueDate),
    source: typeof value.source === "string" && value.source.trim() ? value.source.trim() : undefined,
    notes: typeof value.notes === "string" && value.notes.trim() ? value.notes.trim() : undefined,
    updatedAt:
      typeof value.updatedAt === "string" && value.updatedAt.trim() ? value.updatedAt.trim() : new Date().toISOString(),
    resolvedAt: typeof value.resolvedAt === "string" && value.resolvedAt.trim() ? value.resolvedAt.trim() : undefined,
    resolutionNote:
      typeof value.resolutionNote === "string" && value.resolutionNote.trim()
        ? value.resolutionNote.trim()
        : undefined,
  };
}

function emptyStore(): FollowupStore {
  return { items: [] };
}

function normalizeStore(value: unknown): FollowupStore {
  if (!isRecord(value) || !Array.isArray(value.items)) return emptyStore();
  const items = value.items.map(normalizeItem).filter((item): item is FollowupItem => Boolean(item));
  return { items };
}

function openLoopsFilePath(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "OPEN_LOOPS.md");
}

function userFilePath(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "USER.md");
}

async function ensureWorkspaceDirExists(env?: NodeJS.ProcessEnv): Promise<void> {
  await fs.mkdir(resolveWorkspaceDir(env), { recursive: true });
}

export function renderOpenLoopsContent(store: FollowupStore): string {
  const lines = [
    "# OPEN_LOOPS.md - Follow-Ups And Open Loops",
    "",
    "This file stores repo-managed follow-ups, reminders, deadlines, and unresolved operator loops.",
    "",
    "## Open Follow-Ups",
  ];

  const openItems = store.items.filter((item) => item.status === "open");
  if (openItems.length === 0) {
    lines.push("- none recorded yet");
  } else {
    for (const item of openItems) {
      const parts = [`- [${item.focus}] ${item.title}`];
      if (item.dueDate) parts.push(`due ${item.dueDate}`);
      if (item.source) parts.push(`source: ${item.source}`);
      lines.push(parts.join(" — "));
    }
  }

  lines.push(
    "",
    OPEN_LOOPS_MARKER_START,
    "```json",
    JSON.stringify(store, null, 2),
    "```",
    OPEN_LOOPS_MARKER_END,
    "",
  );
  return lines.join("\n");
}

export function parseOpenLoopsContent(content: string): FollowupStore {
  const start = content.indexOf(OPEN_LOOPS_MARKER_START);
  const end = content.indexOf(OPEN_LOOPS_MARKER_END);
  if (start === -1 || end === -1 || end <= start) return emptyStore();
  const block = content.slice(start + OPEN_LOOPS_MARKER_START.length, end);
  const match = block.match(/```json\s*([\s\S]*?)\s*```/);
  if (!match) return emptyStore();
  try {
    return normalizeStore(JSON.parse(match[1]));
  } catch {
    return emptyStore();
  }
}

async function readStore(env?: NodeJS.ProcessEnv): Promise<FollowupStore> {
  try {
    const content = await fs.readFile(openLoopsFilePath(env), "utf-8");
    return parseOpenLoopsContent(content);
  } catch {
    return emptyStore();
  }
}

async function writeStore(store: FollowupStore, env?: NodeJS.ProcessEnv): Promise<void> {
  await ensureWorkspaceDirExists(env);
  await fs.writeFile(openLoopsFilePath(env), renderOpenLoopsContent(store), "utf-8");
}

async function readFollowupPreferenceLine(env?: NodeJS.ProcessEnv): Promise<string | undefined> {
  try {
    const content = await fs.readFile(userFilePath(env), "utf-8");
    const parsed = parseManagedUserContent(content);
    const preference = parsed.followups[0]?.statement;
    return preference ? `Confirmed owner follow-up preference: ${preference}` : undefined;
  } catch {
    return undefined;
  }
}

function compareByUpdatedDesc(a: FollowupItem, b: FollowupItem): number {
  return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
}

function buildOpeningLine(openCount: number, dueSoonCount: number): string {
  if (openCount === 0) return "No durable open loops are recorded yet.";
  if (dueSoonCount > 0) return "Some follow-ups need attention soon.";
  return "Open loops are now durably tracked for the operator surface.";
}

function renderFollowupListText(report: FollowupListReport): string {
  const lines = [
    report.openingLine,
    "",
    report.overviewLine,
  ];
  if (report.preferenceLine) {
    lines.push(report.preferenceLine);
  }
  lines.push("", "Due soon:");
  lines.push(
    ...(report.dueSoon.length > 0
      ? report.dueSoon.map((item) => `- [${item.focus}] ${item.title}${item.dueDate ? ` — due ${item.dueDate}` : ""}`)
      : ["- Nothing due soon from the current durable open-loop list."]),
  );
  lines.push("", "Open loops:");
  lines.push(
    ...(report.openItems.length > 0
      ? report.openItems.map((item) => {
          const details = [`- [${item.focus}] ${item.title}`];
          if (item.dueDate) details.push(`due ${item.dueDate}`);
          if (item.source) details.push(`source: ${item.source}`);
          return details.join(" — ");
        })
      : ["- No open loops recorded."]),
  );
  lines.push("", "Stale items:");
  lines.push(
    ...(report.stale.length > 0
      ? report.stale.map((item) => `- [${item.focus}] ${item.title} — last updated ${item.updatedAt}`)
      : ["- No obviously stale items surfaced from the durable list."]),
  );
  if (report.recentResolved.length > 0) {
    lines.push("", "Recently resolved:");
    lines.push(...report.recentResolved.map((item) => `- [${item.focus}] ${item.title}`));
  }
  lines.push("", "Unknown from the current surface:");
  lines.push(...report.unknowns.map((item) => `- ${item}`));
  return lines.join("\n");
}

export async function followupList(
  args: { focus?: FollowupFocus; includeResolved?: boolean; dueWithinDays?: number; maxItems?: number } = {},
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; now?: Date },
) {
  const focus = args.focus ? normalizeFocus(args.focus) : undefined;
  const includeResolved = args.includeResolved === true;
  const dueWithinDays = parseBoundedInt(args.dueWithinDays, DEFAULT_DUE_WITHIN_DAYS, 1, 30);
  const maxItems = parseBoundedInt(args.maxItems, DEFAULT_MAX_ITEMS, 1, MAX_ITEMS);
  try {
    const env = deps?.env;
    const now = deps?.now ?? new Date();
    const today = formatDateInTimeZone(now, "UTC");
    const dueCutoff = addDaysIsoDate(today, dueWithinDays);
    const store = await readStore(env);
    const preferenceLine = await readFollowupPreferenceLine(env);
    const scoped = store.items
      .filter((item) => (!focus ? true : item.focus === focus))
      .sort(compareByUpdatedDesc);
    const openItems = scoped.filter((item) => item.status === "open");
    const resolvedItems = scoped.filter((item) => item.status === "resolved");
    const dueSoon = openItems
      .filter((item) => item.dueDate && item.dueDate <= dueCutoff)
      .slice(0, maxItems);
    const stale = openItems
      .filter((item) => !item.dueDate && item.updatedAt.slice(0, 10) < addDaysIsoDate(today, -7))
      .slice(0, maxItems);
    const report: FollowupListReport = {
      openingLine: buildOpeningLine(openItems.length, dueSoon.length),
      preferenceLine,
      overviewLine:
        openItems.length > 0
          ? `${openItems.length} open loop${openItems.length === 1 ? "" : "s"} are durably tracked${focus ? ` for ${focus}` : ""}.`
          : "The durable open-loop list is still empty.",
      dueSoon,
      stale,
      openItems: openItems.slice(0, maxItems),
      recentResolved: includeResolved ? resolvedItems.slice(0, Math.min(5, maxItems)) : [],
      unknowns: [
        "This slice only sees follow-ups recorded into the repo-managed durable list.",
        "External task systems are not connected in this slice.",
      ],
    };
    return {
      content: [{ type: "text" as const, text: renderFollowupListText(report) }],
      details: { ok: true as const, operation: "operator.followupList", report },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Follow-Up List\n\n${message}` }],
      details: { ok: false as const, operation: "operator.followupList", error: message },
    };
  }
}

function buildFollowupId(title: string, now: Date): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return `${slug || "followup"}-${now.getTime().toString(36)}`;
}

export async function followupUpsert(
  args: {
    id?: string;
    title: string;
    focus?: FollowupFocus;
    dueDate?: string;
    source?: string;
    notes?: string;
  },
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; now?: Date },
) {
  const title = typeof args?.title === "string" ? args.title.trim() : "";
  if (!title) {
    return {
      content: [{ type: "text" as const, text: "operator.followupUpsert requires a follow-up title." }],
      details: { ok: false as const, operation: "operator.followupUpsert", error: "title is required" },
    };
  }
  const dueDate = isoDateOrUndefined(args.dueDate);
  if (args.dueDate && !dueDate) {
    return {
      content: [{ type: "text" as const, text: "operator.followupUpsert dueDate must be YYYY-MM-DD when provided." }],
      details: { ok: false as const, operation: "operator.followupUpsert", error: "invalid dueDate" },
    };
  }
  try {
    const env = deps?.env;
    const now = deps?.now ?? new Date();
    const store = await readStore(env);
    const id = typeof args.id === "string" && args.id.trim() ? args.id.trim() : buildFollowupId(title, now);
    const nextItem: FollowupItem = {
      id,
      title,
      focus: normalizeFocus(args.focus),
      status: "open",
      dueDate,
      source: typeof args.source === "string" && args.source.trim() ? args.source.trim() : undefined,
      notes: typeof args.notes === "string" && args.notes.trim() ? args.notes.trim() : undefined,
      updatedAt: now.toISOString(),
    };
    store.items = [nextItem, ...store.items.filter((item) => item.id !== id)];
    await writeStore(store, env);
    return {
      content: [{ type: "text" as const, text: `Saved follow-up ${id}: ${title}` }],
      details: { ok: true as const, operation: "operator.followupUpsert", item: nextItem },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Follow-Up Save\n\n${message}` }],
      details: { ok: false as const, operation: "operator.followupUpsert", error: message },
    };
  }
}

export async function followupResolve(
  args: { id: string; resolutionNote?: string },
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; now?: Date },
) {
  const id = typeof args?.id === "string" ? args.id.trim() : "";
  if (!id) {
    return {
      content: [{ type: "text" as const, text: "operator.followupResolve requires a follow-up id." }],
      details: { ok: false as const, operation: "operator.followupResolve", error: "id is required" },
    };
  }
  try {
    const env = deps?.env;
    const store = await readStore(env);
    const current = store.items.find((item) => item.id === id);
    if (!current) {
      return {
        content: [{ type: "text" as const, text: `No follow-up with id ${id} was found.` }],
        details: { ok: false as const, operation: "operator.followupResolve", error: "id not found" },
      };
    }
    const now = (deps?.now ?? new Date()).toISOString();
    const next: FollowupItem = {
      ...current,
      status: "resolved",
      resolvedAt: now,
      updatedAt: now,
      resolutionNote:
        typeof args.resolutionNote === "string" && args.resolutionNote.trim()
          ? args.resolutionNote.trim()
          : current.resolutionNote,
    };
    store.items = [next, ...store.items.filter((item) => item.id !== id)];
    await writeStore(store, env);
    return {
      content: [{ type: "text" as const, text: `Resolved follow-up ${id}: ${current.title}` }],
      details: { ok: true as const, operation: "operator.followupResolve", item: next },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Follow-Up Resolve\n\n${message}` }],
      details: { ok: false as const, operation: "operator.followupResolve", error: message },
    };
  }
}

export const followupListTool = {
  name: "operator.followupList",
  label: "Operator Follow-Up List",
  description:
    "Read the repo-managed durable list of follow-ups, reminders, deadlines, and open loops so the operator can answer what might be forgotten or due soon.",
  parameters: {
    type: "object",
    properties: {
      focus: { type: "string", enum: ["customer", "supplier", "finance", "operations", "strategy", "general"] },
      includeResolved: { type: "boolean" },
      dueWithinDays: { type: "number", minimum: 1, maximum: 30 },
      maxItems: { type: "number", minimum: 1, maximum: 20 },
    },
  },
  async execute(
    args: { focus?: FollowupFocus; includeResolved?: boolean; dueWithinDays?: number; maxItems?: number },
    context?: ToolContext,
  ) {
    return followupList(args, context);
  },
};

export const followupUpsertTool = {
  name: "operator.followupUpsert",
  label: "Operator Follow-Up Save",
  description:
    "Create or update a durable follow-up item in the repo-managed open-loops list for customer, supplier, finance, operations, strategy, or general operator work.",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string" },
      title: { type: "string" },
      focus: { type: "string", enum: ["customer", "supplier", "finance", "operations", "strategy", "general"] },
      dueDate: { type: "string" },
      source: { type: "string" },
      notes: { type: "string" },
    },
    required: ["title"],
  },
  async execute(
    args: { id?: string; title: string; focus?: FollowupFocus; dueDate?: string; source?: string; notes?: string },
    context?: ToolContext,
  ) {
    return followupUpsert(args, context);
  },
};

export const followupResolveTool = {
  name: "operator.followupResolve",
  label: "Operator Follow-Up Resolve",
  description:
    "Mark a durable follow-up item as resolved after the owner confirms it is handled or no longer needs attention.",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string" },
      resolutionNote: { type: "string" },
    },
    required: ["id"],
  },
  async execute(args: { id: string; resolutionNote?: string }, context?: ToolContext) {
    return followupResolve(args, context);
  },
};
