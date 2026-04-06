import { execFile as execFileCb } from "node:child_process";
import * as path from "node:path";
import { promisify } from "node:util";

import { toSafeErrorMessage } from "./utils.js";

export type ToolContext = {
  pluginConfig?: unknown;
};

export type ExecResult = {
  stdout: string;
  stderr: string;
};

export type ExecRunner = (
  file: string,
  args: string[],
  options: {
    timeout: number;
    windowsHide: boolean;
    maxBuffer: number;
    env: NodeJS.ProcessEnv;
  }
) => Promise<ExecResult>;

export type WorkspaceToolSuccessDetails = {
  ok: true;
  operation: string;
  wrapperPath: string;
  args: string[];
  data: unknown;
};

export type WorkspaceToolFailureDetails = {
  ok: false;
  operation: string;
  wrapperPath?: string;
  args?: string[];
  error: string;
};

const execFile = promisify(execFileCb);
export const DEFAULT_GWS_BIN_DIR = "/opt/openclaw_assistant_business/runtime/openclaw/bin";
const COMMAND_TIMEOUT_MS = 30_000;
const COMMAND_MAX_BUFFER = 10 * 1024 * 1024;
const CONTENT_JSON_PREVIEW_LIMIT = 12_000;

function defaultRunner(
  file: string,
  args: string[],
  options: {
    timeout: number;
    windowsHide: boolean;
    maxBuffer: number;
    env: NodeJS.ProcessEnv;
  }
): Promise<ExecResult> {
  return execFile(file, args, options);
}

export function resolveWorkspaceWrapperPath(commandName: string, env: NodeJS.ProcessEnv): string {
  const root =
    typeof env.OPENCLAW_GWS_BIN_DIR === "string" && env.OPENCLAW_GWS_BIN_DIR.trim()
      ? env.OPENCLAW_GWS_BIN_DIR.trim()
      : DEFAULT_GWS_BIN_DIR;
  return path.join(root, commandName);
}

export function validateWorkspaceAvailability(env: NodeJS.ProcessEnv): string | null {
  const credentialsFile = env.GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE?.trim();
  if (!credentialsFile) {
    return "Google Workspace is not configured for this tenant yet.";
  }
  return null;
}

export function parseWorkspaceJson(stdout: string): unknown {
  const trimmed = stdout.trim();
  if (!trimmed) return {};
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

export function renderWorkspaceData(title: string, data: unknown): string {
  const body =
    typeof data === "string"
      ? data
      : JSON.stringify(data, null, 2);
  const preview =
    body.length > CONTENT_JSON_PREVIEW_LIMIT
      ? `${body.slice(0, CONTENT_JSON_PREVIEW_LIMIT)}\n...[truncated]`
      : body;
  return `${title}\n\n${preview}`;
}

export async function runWorkspaceTool(params: {
  operation: string;
  title: string;
  commandName: string;
  args: string[];
  env?: NodeJS.ProcessEnv;
  runner?: ExecRunner;
}): Promise<{ content: Array<{ type: "text"; text: string }>; details: WorkspaceToolSuccessDetails | WorkspaceToolFailureDetails }> {
  const env = params.env ?? process.env;
  const availabilityError = validateWorkspaceAvailability(env);
  if (availabilityError) {
    return {
      content: [{ type: "text", text: availabilityError }],
      details: {
        ok: false,
        operation: params.operation,
        error: availabilityError,
      },
    };
  }

  const wrapperPath = resolveWorkspaceWrapperPath(params.commandName, env);
  const runner = params.runner ?? defaultRunner;
  try {
    const result = await runner(wrapperPath, params.args, {
      timeout: COMMAND_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: COMMAND_MAX_BUFFER,
      env,
    });
    const data = parseWorkspaceJson(result.stdout);
    return {
      content: [{ type: "text", text: renderWorkspaceData(params.title, data) }],
      details: {
        ok: true,
        operation: params.operation,
        wrapperPath,
        args: [...params.args],
        data,
      },
    };
  } catch (error) {
    const message = toSafeErrorMessage(error);
    return {
      content: [{ type: "text", text: `${params.title}\n\n${message}` }],
      details: {
        ok: false,
        operation: params.operation,
        wrapperPath,
        args: [...params.args],
        error: message,
      },
    };
  }
}

export type InboxTriageArgs = {
  max?: number;
  query?: string;
  labels?: boolean;
};

export async function inboxTriage(
  args: InboxTriageArgs = {},
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; runner?: ExecRunner }
) {
  const max = typeof args.max === "number" && Number.isFinite(args.max) ? Math.floor(args.max) : 10;
  if (max < 1 || max > 25) {
    return {
      content: [{ type: "text" as const, text: "operator.inboxTriage max must be between 1 and 25." }],
      details: { ok: false as const, operation: "operator.inboxTriage", error: "max must be between 1 and 25" },
    };
  }

  const commandArgs = ["--max", String(max)];
  if (typeof args.query === "string" && args.query.trim()) {
    commandArgs.push("--query", args.query.trim());
  }
  if (args.labels === true) {
    commandArgs.push("--labels");
  }

  return runWorkspaceTool({
    operation: "operator.inboxTriage",
    title: "Operator Inbox Triage",
    commandName: "oc-gws-inbox-triage",
    args: commandArgs,
    env: deps?.env,
    runner: deps?.runner,
  });
}

export type EmailReadArgs = {
  id: string;
  headers?: boolean;
};

export async function emailRead(
  args: EmailReadArgs,
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; runner?: ExecRunner }
) {
  const id = typeof args?.id === "string" ? args.id.trim() : "";
  if (!id) {
    return {
      content: [{ type: "text" as const, text: "operator.emailRead requires a Gmail message id." }],
      details: { ok: false as const, operation: "operator.emailRead", error: "id is required" },
    };
  }

  const commandArgs = ["--id", id];
  if (args.headers === true) {
    commandArgs.push("--headers");
  }

  return runWorkspaceTool({
    operation: "operator.emailRead",
    title: "Operator Email Read",
    commandName: "oc-gws-email-read",
    args: commandArgs,
    env: deps?.env,
    runner: deps?.runner,
  });
}

export type CalendarAgendaArgs = {
  range?: "today" | "tomorrow" | "week";
  days?: number;
  calendar?: string;
  timezone?: string;
};

export async function calendarAgenda(
  args: CalendarAgendaArgs = {},
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; runner?: ExecRunner }
) {
  const commandArgs: string[] = [];
  if (args.range && args.days !== undefined) {
    return {
      content: [{ type: "text" as const, text: "operator.calendarAgenda cannot combine range and days." }],
      details: { ok: false as const, operation: "operator.calendarAgenda", error: "range and days are mutually exclusive" },
    };
  }
  if (args.range) {
    commandArgs.push(`--${args.range}`);
  }
  if (args.days !== undefined) {
    const days = Number(args.days);
    if (!Number.isFinite(days) || days < 1 || days > 14) {
      return {
        content: [{ type: "text" as const, text: "operator.calendarAgenda days must be between 1 and 14." }],
        details: { ok: false as const, operation: "operator.calendarAgenda", error: "days must be between 1 and 14" },
      };
    }
    commandArgs.push("--days", String(Math.floor(days)));
  }
  if (typeof args.calendar === "string" && args.calendar.trim()) {
    commandArgs.push("--calendar", args.calendar.trim());
  }
  if (typeof args.timezone === "string" && args.timezone.trim()) {
    commandArgs.push("--timezone", args.timezone.trim());
  }

  return runWorkspaceTool({
    operation: "operator.calendarAgenda",
    title: "Operator Calendar Agenda",
    commandName: "oc-gws-calendar-agenda",
    args: commandArgs,
    env: deps?.env,
    runner: deps?.runner,
  });
}

export type MeetingPrepArgs = {
  calendar?: string;
};

export async function meetingPrep(
  args: MeetingPrepArgs = {},
  _context?: ToolContext,
  deps?: { env?: NodeJS.ProcessEnv; runner?: ExecRunner }
) {
  const commandArgs: string[] = [];
  if (typeof args.calendar === "string" && args.calendar.trim()) {
    commandArgs.push("--calendar", args.calendar.trim());
  }

  return runWorkspaceTool({
    operation: "operator.meetingPrep",
    title: "Operator Meeting Prep",
    commandName: "oc-gws-meeting-prep",
    args: commandArgs,
    env: deps?.env,
    runner: deps?.runner,
  });
}

export const inboxTriageTool = {
  name: "operator.inboxTriage",
  label: "Operator Inbox Triage",
  description:
    "Read-only Gmail triage for prompts about which customer emails matter this morning, what unread Gmail needs attention, and what replies should be drafted.",
  parameters: {
    type: "object",
    properties: {
      max: { type: "number", minimum: 1, maximum: 25 },
      query: { type: "string" },
      labels: { type: "boolean" },
    },
  },
  async execute(args: InboxTriageArgs, context?: ToolContext) {
    return inboxTriage(args, context);
  },
};

export const emailReadTool = {
  name: "operator.emailRead",
  label: "Operator Email Read",
  description:
    "Read a specific Gmail message after inbox triage so customer-reply drafts and follow-up decisions stay grounded in the actual email.",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string" },
      headers: { type: "boolean" },
    },
    required: ["id"],
  },
  async execute(args: EmailReadArgs, context?: ToolContext) {
    return emailRead(args, context);
  },
};

export const calendarAgendaTool = {
  name: "operator.calendarAgenda",
  label: "Operator Calendar Agenda",
  description:
    "Read-only Google Calendar agenda for prompts about today's schedule, what is on the calendar, and admin planning before meetings or calls.",
  parameters: {
    type: "object",
    properties: {
      range: { type: "string", enum: ["today", "tomorrow", "week"] },
      days: { type: "number", minimum: 1, maximum: 14 },
      calendar: { type: "string" },
      timezone: { type: "string" },
    },
  },
  async execute(args: CalendarAgendaArgs, context?: ToolContext) {
    return calendarAgenda(args, context);
  },
};

export const meetingPrepTool = {
  name: "operator.meetingPrep",
  label: "Operator Meeting Prep",
  description:
    "Read-only Google Workspace meeting-prep helper for prompts like prepare my supplier call, prepare my next meeting, or what context I need before a call.",
  parameters: {
    type: "object",
    properties: {
      calendar: { type: "string" },
    },
  },
  async execute(args: MeetingPrepArgs, context?: ToolContext) {
    return meetingPrep(args, context);
  },
};
