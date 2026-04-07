import { financePrep, type FinancePrepReport } from "./finance-tools.js";
import {
  runWorkspaceTool,
  type ExecRunner,
  type ToolContext,
  type WorkspaceToolFailureDetails,
  type WorkspaceToolSuccessDetails,
} from "./admin-tools.js";
import { preferenceContext, type MerchantPreferenceFocus } from "./memory-tools.js";

type ReviewPacketFocus = "bookkeeping" | "supplier" | "review";

type ReviewArtifactKind = "document" | "spreadsheet" | "pdf" | "file";

type ReviewArtifact = {
  id: string;
  name: string;
  mimeType: string;
  kind: ReviewArtifactKind;
  modifiedTime?: string;
  webViewLink?: string;
};

type ReviewDocumentPreview = {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  previewText: string;
};

type ReviewSheetPreview = {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
  range: string;
  rows: string[][];
};

type ReviewPacketPrepReport = {
  focus: ReviewPacketFocus;
  openingLine: string;
  overviewLine: string;
  preferenceLine?: string;
  observedPatternLine?: string;
  suggestedPacket: string[];
  workspaceArtifacts: ReviewArtifact[];
  documentPreview?: ReviewDocumentPreview | null;
  sheetPreview?: ReviewSheetPreview | null;
  financePrep?: Pick<FinancePrepReport, "openingLine" | "overviewLine" | "reviewPacket" | "unknowns" | "warnings">;
  unknowns: string[];
  warnings: string[];
};

type WorkspaceSearchArgs = {
  query?: string;
  focus?: ReviewPacketFocus;
  max?: number;
};

type ReviewDocumentReadArgs = {
  id: string;
  chars?: number;
};

type ReviewSheetReadArgs = {
  id: string;
  range?: string;
  rows?: number;
};

type ReviewPacketPrepArgs = {
  focus?: ReviewPacketFocus;
  query?: string;
  maxFiles?: number;
  financeDays?: number;
  financeMaxOrders?: number;
};

type WorkspaceToolDeps = {
  env?: NodeJS.ProcessEnv;
  runner?: ExecRunner;
  financePrepImpl?: typeof financePrep;
};

const DEFAULT_SEARCH_MAX = 8;
const MAX_SEARCH_MAX = 12;
const DEFAULT_DOC_CHARS = 3000;
const MAX_DOC_CHARS = 8000;
const DEFAULT_SHEET_ROWS = 12;
const MAX_SHEET_ROWS = 25;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseBoundedInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const normalized = Math.floor(value);
  if (normalized < min || normalized > max) return fallback;
  return normalized;
}

function normalizeFocus(value: unknown): ReviewPacketFocus {
  if (value === "supplier" || value === "review") return value;
  return "bookkeeping";
}

function parseArtifacts(data: unknown): ReviewArtifact[] {
  if (!isRecord(data) || !Array.isArray(data.items)) return [];
  return data.items
    .filter(isRecord)
    .map((item) => ({
      id: typeof item.id === "string" ? item.id : "",
      name: typeof item.name === "string" ? item.name : "(untitled)",
      mimeType: typeof item.mimeType === "string" ? item.mimeType : "",
      kind:
        item.kind === "document" || item.kind === "spreadsheet" || item.kind === "pdf"
          ? item.kind
          : "file",
      modifiedTime: typeof item.modifiedTime === "string" ? item.modifiedTime : undefined,
      webViewLink: typeof item.webViewLink === "string" ? item.webViewLink : undefined,
    }))
    .filter((item) => item.id);
}

function parseDocumentPreview(data: unknown): ReviewDocumentPreview | null {
  if (!isRecord(data)) return null;
  const previewText = typeof data.previewText === "string" ? data.previewText.trim() : "";
  const id = typeof data.id === "string" ? data.id : "";
  if (!id || !previewText) return null;
  return {
    id,
    name: typeof data.name === "string" ? data.name : "(untitled document)",
    mimeType: typeof data.mimeType === "string" ? data.mimeType : "",
    webViewLink: typeof data.webViewLink === "string" ? data.webViewLink : undefined,
    modifiedTime: typeof data.modifiedTime === "string" ? data.modifiedTime : undefined,
    previewText,
  };
}

function parseSheetPreview(data: unknown): ReviewSheetPreview | null {
  if (!isRecord(data)) return null;
  const id = typeof data.id === "string" ? data.id : "";
  const range = typeof data.range === "string" ? data.range : "";
  const rows = Array.isArray(data.rows)
    ? data.rows
        .map((row) =>
          Array.isArray(row)
            ? row.map((cell) => (typeof cell === "string" ? cell : String(cell ?? "")))
            : [],
        )
        .filter((row) => row.length > 0)
    : [];
  if (!id || !range || rows.length === 0) return null;
  return {
    id,
    name: typeof data.name === "string" ? data.name : "(untitled spreadsheet)",
    webViewLink: typeof data.webViewLink === "string" ? data.webViewLink : undefined,
    modifiedTime: typeof data.modifiedTime === "string" ? data.modifiedTime : undefined,
    range,
    rows,
  };
}

function isWorkspaceSuccess(
  details: WorkspaceToolSuccessDetails | WorkspaceToolFailureDetails,
): details is WorkspaceToolSuccessDetails {
  return details.ok === true;
}

async function searchWorkspaceArtifacts(
  args: WorkspaceSearchArgs = {},
  deps?: WorkspaceToolDeps,
) {
  const max = parseBoundedInt(args.max, DEFAULT_SEARCH_MAX, 1, MAX_SEARCH_MAX);
  const focus = args.focus ? normalizeFocus(args.focus) : undefined;
  const commandArgs = ["--max", String(max)];
  if (typeof args.query === "string" && args.query.trim()) {
    commandArgs.push("--query", args.query.trim());
  }
  if (focus) {
    commandArgs.push("--focus", focus);
  }
  const result = await runWorkspaceTool({
    operation: "operator.reviewArtifactSearch",
    title: "Operator Review Artifact Search",
    commandName: "oc-gws-drive-search",
    args: commandArgs,
    env: deps?.env,
    runner: deps?.runner,
  });

  return {
    ...result,
    artifacts: isWorkspaceSuccess(result.details) ? parseArtifacts(result.details.data) : [],
  };
}

export async function reviewArtifactSearch(
  args: WorkspaceSearchArgs = {},
  _context?: ToolContext,
  deps?: WorkspaceToolDeps,
) {
  if (!args.focus && (!args.query || !args.query.trim())) {
    return {
      content: [
        {
          type: "text" as const,
          text: "operator.reviewArtifactSearch needs a review focus or a search query.",
        },
      ],
      details: {
        ok: false as const,
        operation: "operator.reviewArtifactSearch",
        error: "focus or query is required",
      },
    };
  }
  const result = await searchWorkspaceArtifacts(args, deps);
  return {
    content: result.content,
    details: result.details,
  };
}

export async function reviewDocumentRead(
  args: ReviewDocumentReadArgs,
  _context?: ToolContext,
  deps?: WorkspaceToolDeps,
) {
  const id = typeof args?.id === "string" ? args.id.trim() : "";
  if (!id) {
    return {
      content: [{ type: "text" as const, text: "operator.reviewDocumentRead requires a Google Doc file id." }],
      details: {
        ok: false as const,
        operation: "operator.reviewDocumentRead",
        error: "id is required",
      },
    };
  }
  const chars = parseBoundedInt(args.chars, DEFAULT_DOC_CHARS, 500, MAX_DOC_CHARS);
  return runWorkspaceTool({
    operation: "operator.reviewDocumentRead",
    title: "Operator Review Document Read",
    commandName: "oc-gws-doc-read",
    args: ["--id", id, "--chars", String(chars)],
    env: deps?.env,
    runner: deps?.runner,
  });
}

export async function reviewSheetRead(
  args: ReviewSheetReadArgs,
  _context?: ToolContext,
  deps?: WorkspaceToolDeps,
) {
  const id = typeof args?.id === "string" ? args.id.trim() : "";
  if (!id) {
    return {
      content: [{ type: "text" as const, text: "operator.reviewSheetRead requires a Google Sheets file id." }],
      details: {
        ok: false as const,
        operation: "operator.reviewSheetRead",
        error: "id is required",
      },
    };
  }
  const commandArgs = ["--id", id];
  const rows = parseBoundedInt(args.rows, DEFAULT_SHEET_ROWS, 1, MAX_SHEET_ROWS);
  commandArgs.push("--rows", String(rows));
  if (typeof args.range === "string" && args.range.trim()) {
    commandArgs.push("--range", args.range.trim());
  }
  return runWorkspaceTool({
    operation: "operator.reviewSheetRead",
    title: "Operator Review Sheet Read",
    commandName: "oc-gws-sheet-read",
    args: commandArgs,
    env: deps?.env,
    runner: deps?.runner,
  });
}

function buildOpeningLine(focus: ReviewPacketFocus, artifactCount: number): string {
  if (focus === "supplier") {
    return artifactCount > 0
      ? "Supplier review packet is taking shape."
      : "Supplier review prep is still thin from the current workspace surface.";
  }
  if (focus === "review") {
    return artifactCount > 0
      ? "Weekly review packet has enough workspace context to start."
      : "Weekly review prep is still mostly generic from the current workspace surface.";
  }
  return artifactCount > 0
    ? "Bookkeeper review packet now has real workspace context."
    : "Bookkeeper review prep still needs more workspace artifacts than the current surface exposed.";
}

function buildOverviewLine(focus: ReviewPacketFocus, artifacts: ReviewArtifact[]): string {
  if (artifacts.length === 0) {
    return "No matching Google Workspace artifacts surfaced from the current query and focus.";
  }
  const docs = artifacts.filter((item) => item.kind === "document").length;
  const sheets = artifacts.filter((item) => item.kind === "spreadsheet").length;
  const pdfs = artifacts.filter((item) => item.kind === "pdf").length;
  const focusLabel =
    focus === "supplier" ? "supplier" : focus === "review" ? "review" : "bookkeeping";
  return `Found ${artifacts.length} likely ${focusLabel} review artifact${artifacts.length === 1 ? "" : "s"} in Google Workspace (${docs} docs, ${sheets} sheets${pdfs > 0 ? `, ${pdfs} pdfs` : ""}).`;
}

function artifactLine(prefix: string, artifact: ReviewArtifact): string {
  const modified = artifact.modifiedTime ? `, updated ${artifact.modifiedTime}` : "";
  return `${prefix}${artifact.name} [${artifact.kind}]${modified}${artifact.webViewLink ? `, ${artifact.webViewLink}` : ""}`;
}

function buildReviewPacketReport(params: {
  focus: ReviewPacketFocus;
  artifacts: ReviewArtifact[];
  documentPreview: ReviewDocumentPreview | null;
  sheetPreview: ReviewSheetPreview | null;
  preferenceContextReport?: {
    confirmedPreferences: string[];
    observedPatterns: Array<{ statement: string }>;
  } | null;
  financePrepReport?: FinancePrepReport | null;
  query?: string;
  warnings: string[];
}): ReviewPacketPrepReport {
  const suggestedPacket: string[] = [];
  if (params.sheetPreview) {
    suggestedPacket.push(
      `Bring ${params.sheetPreview.name}${params.sheetPreview.range ? ` (${params.sheetPreview.range})` : ""}.`,
    );
  }
  if (params.documentPreview) {
    suggestedPacket.push(`Bring ${params.documentPreview.name} and skim the linked notes before the call.`);
  }
  for (const artifact of params.artifacts.slice(0, 3)) {
    const line = artifactLine("Bring ", artifact);
    if (!suggestedPacket.includes(line)) {
      suggestedPacket.push(line);
    }
  }
  if (params.financePrepReport) {
    suggestedPacket.push(...params.financePrepReport.reviewPacket);
  }

  if (params.preferenceContextReport) {
    for (const preference of params.preferenceContextReport.confirmedPreferences.slice(0, 3)) {
      const line = `Bring the packet in line with this confirmed preference: ${preference}`;
      if (!suggestedPacket.includes(line)) {
        suggestedPacket.push(line);
      }
    }
  }

  const unknowns = [
    "Only Google Workspace artifacts visible to this tenant are included in this review lane.",
    "PDF and non-Google file contents are not previewed in this slice.",
    "This lane prepares the packet; it does not update docs, spreadsheets, or bookkeeping systems.",
  ];
  if (!params.documentPreview) {
    unknowns.push("No Google Doc preview was available from the surfaced review artifacts.");
  }
  if (!params.sheetPreview) {
    unknowns.push("No Google Sheet preview was available from the surfaced review artifacts.");
  }
  if (params.financePrepReport) {
    unknowns.push(...params.financePrepReport.unknowns);
  }

  return {
    focus: params.focus,
    openingLine: buildOpeningLine(params.focus, params.artifacts.length),
    overviewLine: buildOverviewLine(params.focus, params.artifacts),
    preferenceLine:
      params.preferenceContextReport && params.preferenceContextReport.confirmedPreferences.length > 0
        ? `Confirmed owner preferences: ${params.preferenceContextReport.confirmedPreferences.slice(0, 3).join("; ")}.`
        : undefined,
    observedPatternLine:
      params.preferenceContextReport && params.preferenceContextReport.observedPatterns.length > 0
        ? `Observed repeated pattern to confirm: ${params.preferenceContextReport.observedPatterns[0]?.statement}.`
        : undefined,
    suggestedPacket,
    workspaceArtifacts: params.artifacts,
    documentPreview: params.documentPreview,
    sheetPreview: params.sheetPreview,
    financePrep: params.financePrepReport
      ? {
          openingLine: params.financePrepReport.openingLine,
          overviewLine: params.financePrepReport.overviewLine,
          reviewPacket: params.financePrepReport.reviewPacket,
          unknowns: params.financePrepReport.unknowns,
          warnings: params.financePrepReport.warnings,
        }
      : undefined,
    unknowns,
    warnings: params.warnings,
  };
}

export function renderReviewPacketPrepText(report: ReviewPacketPrepReport): string {
  const lines = [report.openingLine, "", report.overviewLine];
  if (report.preferenceLine) {
    lines.push("", report.preferenceLine);
  }
  if (report.observedPatternLine) {
    lines.push(report.observedPatternLine);
  }
  if (report.financePrep) {
    lines.push(
      "",
      "Finance context from the current store surface:",
      `- ${report.financePrep.openingLine}`,
      `- ${report.financePrep.overviewLine}`,
    );
  }
  lines.push(
    "",
    "What to bring into the review:",
    ...(report.suggestedPacket.length > 0
      ? report.suggestedPacket.map((item) => `- ${item}`)
      : ["- No concrete workspace artifacts surfaced yet."]),
  );
  lines.push(
    "",
    "Workspace artifacts surfaced:",
    ...(report.workspaceArtifacts.length > 0
      ? report.workspaceArtifacts.slice(0, 5).map((artifact) => `- ${artifactLine("", artifact)}`)
      : ["- No Drive / Docs / Sheets artifacts surfaced from the current query."]),
  );
  if (report.documentPreview) {
    lines.push(
      "",
      `Document preview: ${report.documentPreview.name}`,
      report.documentPreview.previewText,
    );
  }
  if (report.sheetPreview) {
    const previewRows = report.sheetPreview.rows
      .slice(0, 5)
      .map((row, index) => `${index + 1}. ${row.join(" | ")}`);
    lines.push(
      "",
      `Sheet preview: ${report.sheetPreview.name} (${report.sheetPreview.range})`,
      ...(previewRows.length > 0 ? previewRows : ["No rows were available from the selected range."]),
    );
  }
  lines.push("", "Unknown from the current surface:", ...report.unknowns.map((item) => `- ${item}`));
  if (report.warnings.length > 0) {
    lines.push("", `Warnings: ${report.warnings.join(" ")}`);
  }
  return lines.join("\n");
}

export async function reviewPacketPrep(
  args: ReviewPacketPrepArgs = {},
  context?: ToolContext,
  deps?: WorkspaceToolDeps,
) {
  const focus = normalizeFocus(args.focus);
  const warnings: string[] = [];
  const maxFiles = parseBoundedInt(args.maxFiles, DEFAULT_SEARCH_MAX, 1, MAX_SEARCH_MAX);

  const searchResult = await searchWorkspaceArtifacts(
    {
      focus,
      query: args.query,
      max: maxFiles,
    },
    deps,
  );
  if (!searchResult.details.ok) {
    return {
      content: searchResult.content,
      details: {
        ok: false as const,
        operation: "operator.reviewPacketPrep",
        error: searchResult.details.error,
      },
    };
  }

  const artifacts = searchResult.artifacts;
  const docCandidate = artifacts.find((artifact) => artifact.kind === "document");
  const sheetCandidate = artifacts.find((artifact) => artifact.kind === "spreadsheet");

  let documentPreview: ReviewDocumentPreview | null = null;
  if (docCandidate) {
    const docResult = await reviewDocumentRead({ id: docCandidate.id }, context, deps);
    if (docResult.details.ok) {
      documentPreview = parseDocumentPreview(docResult.details.data);
    } else {
      warnings.push(docResult.details.error);
    }
  }

  let sheetPreview: ReviewSheetPreview | null = null;
  if (sheetCandidate) {
    const sheetResult = await reviewSheetRead({ id: sheetCandidate.id }, context, deps);
    if (sheetResult.details.ok) {
      sheetPreview = parseSheetPreview(sheetResult.details.data);
    } else {
      warnings.push(sheetResult.details.error);
    }
  }

  let financePrepReport: FinancePrepReport | null = null;
  let preferenceContextReport:
    | {
        confirmedPreferences: string[];
        observedPatterns: Array<{ statement: string }>;
      }
    | null = null;
  if (focus === "bookkeeping") {
    const financePrepImpl = deps?.financePrepImpl ?? financePrep;
    const financeResult = await financePrepImpl(
      {
        days: args.financeDays,
        maxOrders: args.financeMaxOrders,
      },
      context,
    );
    if (financeResult.details.ok) {
      financePrepReport = financeResult.details.report;
    } else {
      warnings.push(financeResult.details.error);
    }

    const preferenceResult = await preferenceContext({ focus: "bookkeeping" satisfies MerchantPreferenceFocus }, context, {
      env: deps?.env,
    });
    if (preferenceResult.details.ok) {
      preferenceContextReport = {
        confirmedPreferences: preferenceResult.details.report.confirmedPreferences,
        observedPatterns: preferenceResult.details.report.observedPatterns.map((pattern) => ({
          statement: pattern.statement,
        })),
      };
    } else {
      warnings.push(preferenceResult.details.error);
    }
  }

  const report = buildReviewPacketReport({
    focus,
    artifacts,
    documentPreview,
    sheetPreview,
    preferenceContextReport,
    financePrepReport,
    query: args.query,
    warnings,
  });

  return {
    content: [{ type: "text" as const, text: renderReviewPacketPrepText(report) }],
    details: {
      ok: true as const,
      operation: "operator.reviewPacketPrep",
      report,
    },
  };
}

export const reviewArtifactSearchTool = {
  name: "operator.reviewArtifactSearch",
  label: "Operator Review Artifact Search",
  description:
    "Search Google Drive for read-only review artifacts that matter for bookkeeping, supplier prep, or weekly business review work.",
  parameters: {
    type: "object",
    properties: {
      focus: { type: "string", enum: ["bookkeeping", "supplier", "review"] },
      query: { type: "string" },
      max: { type: "number", minimum: 1, maximum: 12 },
    },
  },
  async execute(args: WorkspaceSearchArgs, context?: ToolContext) {
    return reviewArtifactSearch(args, context);
  },
};

export const reviewDocumentReadTool = {
  name: "operator.reviewDocumentRead",
  label: "Operator Review Document Read",
  description:
    "Read a specific Google Doc so review-packet prep can stay grounded in the actual notes or checklist instead of generic advice.",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string" },
      chars: { type: "number", minimum: 500, maximum: 8000 },
    },
    required: ["id"],
  },
  async execute(args: ReviewDocumentReadArgs, context?: ToolContext) {
    return reviewDocumentRead(args, context);
  },
};

export const reviewSheetReadTool = {
  name: "operator.reviewSheetRead",
  label: "Operator Review Sheet Read",
  description:
    "Read a specific Google Sheet range so review-packet prep can include actual payout, bookkeeping, or supplier spreadsheet context.",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string" },
      range: { type: "string" },
      rows: { type: "number", minimum: 1, maximum: 25 },
    },
    required: ["id"],
  },
  async execute(args: ReviewSheetReadArgs, context?: ToolContext) {
    return reviewSheetRead(args, context);
  },
};

export const reviewPacketPrepTool = {
  name: "operator.reviewPacketPrep",
  label: "Operator Review Packet Prep",
  description:
    "Assemble read-only review-packet context from Google Workspace and the current finance-prep lane for prompts about what to bring into bookkeeping, payout, supplier, or review conversations.",
  parameters: {
    type: "object",
    properties: {
      focus: { type: "string", enum: ["bookkeeping", "supplier", "review"] },
      query: { type: "string" },
      maxFiles: { type: "number", minimum: 1, maximum: 12 },
      financeDays: { type: "number", minimum: 1, maximum: 30 },
      financeMaxOrders: { type: "number", minimum: 1, maximum: 50 },
    },
  },
  async execute(args: ReviewPacketPrepArgs, context?: ToolContext) {
    return reviewPacketPrep(args, context);
  },
};
