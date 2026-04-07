import * as fs from "node:fs/promises";
import * as path from "node:path";

import {
  runWorkspaceTool,
  type ExecRunner,
  type ToolContext,
  type WorkspaceToolFailureDetails,
  type WorkspaceToolSuccessDetails,
} from "./admin-tools.js";
import { parseManagedUserContent, resolveWorkspaceDir } from "./memory-tools.js";
import { parseOpenLoopsContent } from "./followup-tools.js";
import { toSafeErrorMessage } from "./utils.js";

export type SupplierProfile = {
  name: string;
  contactEmail?: string;
  cadence?: string;
  notes: string[];
  updatedAt: string;
};

type SupplierStore = {
  suppliers: SupplierProfile[];
};

type SupplierArtifact = {
  id: string;
  name: string;
  kind: string;
  modifiedTime?: string;
  webViewLink?: string;
};

type SupplierContextReport = {
  openingLine: string;
  preferenceLine?: string;
  suppliers: SupplierProfile[];
  openFollowups: Array<{ id: string; title: string; dueDate?: string; source?: string }>;
  artifacts: SupplierArtifact[];
  unknowns: string[];
};

const SUPPLIERS_MARKER_START = "<!-- OPENCLAW_ASSISTANT_SUPPLIERS_START -->";
const SUPPLIERS_MARKER_END = "<!-- OPENCLAW_ASSISTANT_SUPPLIERS_END -->";
const DEFAULT_MAX_SUPPLIERS = 5;
const DEFAULT_MAX_ARTIFACTS = 5;
const MAX_MAX_SUPPLIERS = 12;
const MAX_MAX_ARTIFACTS = 12;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseBoundedInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const normalized = Math.floor(value);
  if (normalized < min || normalized > max) return fallback;
  return normalized;
}

function suppliersFilePath(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "SUPPLIERS.md");
}

function userFilePath(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "USER.md");
}

function openLoopsFilePath(env?: NodeJS.ProcessEnv): string {
  return path.join(resolveWorkspaceDir(env), "OPEN_LOOPS.md");
}

async function ensureWorkspaceDirExists(env?: NodeJS.ProcessEnv): Promise<void> {
  await fs.mkdir(resolveWorkspaceDir(env), { recursive: true });
}

function emptyStore(): SupplierStore {
  return { suppliers: [] };
}

function normalizeSupplier(value: unknown): SupplierProfile | null {
  if (!isRecord(value)) return null;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name) return null;
  const notes = Array.isArray(value.notes)
    ? value.notes
        .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
        .filter((entry) => entry.length > 0)
    : [];
  return {
    name,
    contactEmail:
      typeof value.contactEmail === "string" && value.contactEmail.trim() ? value.contactEmail.trim() : undefined,
    cadence: typeof value.cadence === "string" && value.cadence.trim() ? value.cadence.trim() : undefined,
    notes,
    updatedAt:
      typeof value.updatedAt === "string" && value.updatedAt.trim() ? value.updatedAt.trim() : new Date().toISOString(),
  };
}

function normalizeStore(value: unknown): SupplierStore {
  if (!isRecord(value) || !Array.isArray(value.suppliers)) return emptyStore();
  return {
    suppliers: value.suppliers
      .map(normalizeSupplier)
      .filter((entry): entry is SupplierProfile => Boolean(entry)),
  };
}

export function renderSuppliersContent(store: SupplierStore): string {
  const lines = [
    "# SUPPLIERS.md - Supplier Coordination",
    "",
    "This file stores supplier-specific coordination context for the repo-managed operator lane.",
    "",
    "## Supplier Summary",
  ];
  if (store.suppliers.length === 0) {
    lines.push("- none recorded yet");
  } else {
    for (const supplier of store.suppliers) {
      const parts = [`- ${supplier.name}`];
      if (supplier.contactEmail) parts.push(`email: ${supplier.contactEmail}`);
      if (supplier.cadence) parts.push(`cadence: ${supplier.cadence}`);
      lines.push(parts.join(" — "));
    }
  }
  lines.push(
    "",
    SUPPLIERS_MARKER_START,
    "```json",
    JSON.stringify(store, null, 2),
    "```",
    SUPPLIERS_MARKER_END,
    "",
  );
  return lines.join("\n");
}

export function parseSuppliersContent(content: string): SupplierStore {
  const start = content.indexOf(SUPPLIERS_MARKER_START);
  const end = content.indexOf(SUPPLIERS_MARKER_END);
  if (start === -1 || end === -1 || end <= start) return emptyStore();
  const block = content.slice(start + SUPPLIERS_MARKER_START.length, end);
  const match = block.match(/```json\s*([\s\S]*?)\s*```/);
  if (!match) return emptyStore();
  try {
    return normalizeStore(JSON.parse(match[1]));
  } catch {
    return emptyStore();
  }
}

async function readStore(env?: NodeJS.ProcessEnv): Promise<SupplierStore> {
  try {
    const content = await fs.readFile(suppliersFilePath(env), "utf-8");
    return parseSuppliersContent(content);
  } catch {
    return emptyStore();
  }
}

async function writeStore(store: SupplierStore, env?: NodeJS.ProcessEnv): Promise<void> {
  await ensureWorkspaceDirExists(env);
  await fs.writeFile(suppliersFilePath(env), renderSuppliersContent(store), "utf-8");
}

function dedupeNotes(notes: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const note of notes) {
    const key = note.toLowerCase();
    if (!note || seen.has(key)) continue;
    seen.add(key);
    result.push(note);
  }
  return result;
}

function parseArtifacts(data: unknown): SupplierArtifact[] {
  if (!isRecord(data) || !Array.isArray(data.items)) return [];
  return data.items
    .filter(isRecord)
    .map((item) => ({
      id: typeof item.id === "string" ? item.id : "",
      name: typeof item.name === "string" ? item.name : "(untitled)",
      kind: typeof item.kind === "string" ? item.kind : "file",
      modifiedTime: typeof item.modifiedTime === "string" ? item.modifiedTime : undefined,
      webViewLink: typeof item.webViewLink === "string" ? item.webViewLink : undefined,
    }))
    .filter((item) => item.id);
}

function isWorkspaceSuccess(
  details: WorkspaceToolSuccessDetails | WorkspaceToolFailureDetails,
): details is WorkspaceToolSuccessDetails {
  return details.ok === true;
}

async function readSupplierPreferenceLine(env?: NodeJS.ProcessEnv): Promise<string | undefined> {
  try {
    const content = await fs.readFile(userFilePath(env), "utf-8");
    const parsed = parseManagedUserContent(content);
    const preference = parsed.supplier[0]?.statement;
    return preference ? `Confirmed supplier preference: ${preference}` : undefined;
  } catch {
    return undefined;
  }
}

async function readOpenSupplierFollowups(env?: NodeJS.ProcessEnv) {
  try {
    const content = await fs.readFile(openLoopsFilePath(env), "utf-8");
    const parsed = parseOpenLoopsContent(content);
    return parsed.items
      .filter((item) => item.focus === "supplier" && item.status === "open")
      .map((item) => ({
        id: item.id,
        title: item.title,
        dueDate: item.dueDate,
        source: item.source,
      }));
  } catch {
    return [];
  }
}

export async function supplierUpsert(
  args: { name: string; contactEmail?: string; cadence?: string; note?: string },
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; now?: Date },
) {
  const name = typeof args?.name === "string" ? args.name.trim() : "";
  if (!name) {
    return {
      content: [{ type: "text" as const, text: "operator.supplierUpsert requires a supplier name." }],
      details: { ok: false as const, operation: "operator.supplierUpsert", error: "name is required" },
    };
  }
  try {
    const env = deps?.env;
    const now = (deps?.now ?? new Date()).toISOString();
    const store = await readStore(env);
    const existing = store.suppliers.find((supplier) => supplier.name.toLowerCase() === name.toLowerCase());
    const next: SupplierProfile = {
      name,
      contactEmail:
        typeof args.contactEmail === "string" && args.contactEmail.trim()
          ? args.contactEmail.trim()
          : existing?.contactEmail,
      cadence:
        typeof args.cadence === "string" && args.cadence.trim() ? args.cadence.trim() : existing?.cadence,
      notes: dedupeNotes([
        ...(existing?.notes ?? []),
        ...(typeof args.note === "string" && args.note.trim() ? [args.note.trim()] : []),
      ]),
      updatedAt: now,
    };
    store.suppliers = [next, ...store.suppliers.filter((supplier) => supplier.name.toLowerCase() !== name.toLowerCase())];
    await writeStore(store, env);
    return {
      content: [{ type: "text" as const, text: `Saved supplier context for ${name}.` }],
      details: { ok: true as const, operation: "operator.supplierUpsert", supplier: next },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Supplier Save\n\n${message}` }],
      details: { ok: false as const, operation: "operator.supplierUpsert", error: message },
    };
  }
}

export async function supplierContext(
  args: { name?: string; includeArtifacts?: boolean; maxArtifacts?: number; maxSuppliers?: number } = {},
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; runner?: ExecRunner },
) {
  try {
    const env = deps?.env ?? process.env;
    const maxArtifacts = parseBoundedInt(args.maxArtifacts, DEFAULT_MAX_ARTIFACTS, 1, MAX_MAX_ARTIFACTS);
    const maxSuppliers = parseBoundedInt(args.maxSuppliers, DEFAULT_MAX_SUPPLIERS, 1, MAX_MAX_SUPPLIERS);
    const filterName = typeof args.name === "string" ? args.name.trim().toLowerCase() : "";
    const store = await readStore(env);
    const suppliers = store.suppliers
      .filter((supplier) => (filterName ? supplier.name.toLowerCase().includes(filterName) : true))
      .slice(0, maxSuppliers);
    const preferenceLine = await readSupplierPreferenceLine(env);
    const openFollowups = (await readOpenSupplierFollowups(env))
      .filter((item) => (filterName ? item.title.toLowerCase().includes(filterName) : true))
      .slice(0, maxArtifacts);

    let artifacts: SupplierArtifact[] = [];
    if (args.includeArtifacts !== false) {
      const commandArgs = ["--max", String(maxArtifacts), "--focus", "supplier"];
      if (filterName) {
        commandArgs.push("--query", filterName);
      }
      const result = await runWorkspaceTool({
        operation: "operator.supplierContext",
        title: "Operator Supplier Artifact Search",
        commandName: "oc-gws-drive-search",
        args: commandArgs,
        env,
        runner: deps?.runner,
      });
      if (isWorkspaceSuccess(result.details)) {
        artifacts = parseArtifacts(result.details.data);
      }
    }

    const report: SupplierContextReport = {
      openingLine:
        suppliers.length > 0 || openFollowups.length > 0 || artifacts.length > 0
          ? "Supplier coordination now has durable context."
          : "Supplier coordination is still thin from the current durable context.",
      preferenceLine,
      suppliers,
      openFollowups,
      artifacts,
      unknowns: [
        "External procurement or purchasing systems are not connected in this slice.",
        "This lane only sees supplier notes, follow-ups, and workspace artifacts already recorded or searchable from Google Workspace.",
      ],
    };

    const lines = [report.openingLine, ""];
    if (report.preferenceLine) lines.push(report.preferenceLine, "");
    lines.push("Known suppliers:");
    lines.push(
      ...(report.suppliers.length > 0
        ? report.suppliers.map((supplier) => {
            const parts = [`- ${supplier.name}`];
            if (supplier.contactEmail) parts.push(`email: ${supplier.contactEmail}`);
            if (supplier.cadence) parts.push(`cadence: ${supplier.cadence}`);
            if (supplier.notes[0]) parts.push(`note: ${supplier.notes[0]}`);
            return parts.join(" — ");
          })
        : ["- No supplier profiles are recorded yet."]),
    );
    lines.push("", "Open supplier follow-ups:");
    lines.push(
      ...(report.openFollowups.length > 0
        ? report.openFollowups.map((item) => {
            const parts = [`- ${item.title}`];
            if (item.dueDate) parts.push(`due ${item.dueDate}`);
            if (item.source) parts.push(`source: ${item.source}`);
            return parts.join(" — ");
          })
        : ["- No supplier follow-ups are currently recorded."]),
    );
    lines.push("", "Related workspace artifacts:");
    lines.push(
      ...(report.artifacts.length > 0
        ? report.artifacts.map((artifact) => `- ${artifact.name} (${artifact.kind})`)
        : ["- No supplier artifacts surfaced from the current workspace search."]),
    );
    lines.push("", "Unknown from the current surface:");
    lines.push(...report.unknowns.map((item) => `- ${item}`));

    return {
      content: [{ type: "text" as const, text: lines.join("\n") }],
      details: { ok: true as const, operation: "operator.supplierContext", report },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text" as const, text: `Operator Supplier Context\n\n${message}` }],
      details: { ok: false as const, operation: "operator.supplierContext", error: message },
    };
  }
}

export const supplierUpsertTool = {
  name: "operator.supplierUpsert",
  label: "Operator Supplier Save",
  description:
    "Create or update durable supplier coordination context such as contact email, review cadence, and notes.",
  parameters: {
    type: "object",
    properties: {
      name: { type: "string" },
      contactEmail: { type: "string" },
      cadence: { type: "string" },
      note: { type: "string" },
    },
    required: ["name"],
  },
  async execute(
    args: { name: string; contactEmail?: string; cadence?: string; note?: string },
    context?: ToolContext,
  ) {
    return supplierUpsert(args, context);
  },
};

export const supplierContextTool = {
  name: "operator.supplierContext",
  label: "Operator Supplier Context",
  description:
    "Read supplier coordination context across durable supplier notes, supplier follow-ups, and related workspace artifacts.",
  parameters: {
    type: "object",
    properties: {
      name: { type: "string" },
      includeArtifacts: { type: "boolean" },
      maxArtifacts: { type: "number", minimum: 1, maximum: 12 },
      maxSuppliers: { type: "number", minimum: 1, maximum: 12 },
    },
  },
  async execute(
    args: { name?: string; includeArtifacts?: boolean; maxArtifacts?: number; maxSuppliers?: number },
    context?: ToolContext,
  ) {
    return supplierContext(args, context);
  },
};
