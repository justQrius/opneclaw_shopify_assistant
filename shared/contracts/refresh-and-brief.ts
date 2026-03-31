import { parsePolicyActor, type PolicyActor } from "./policy-broker.js";

export type RefreshAndBriefTrigger = "manual" | "cron" | "webhook";
export type RefreshAndBriefRunStatus = "running" | "succeeded" | "failed";
export type RefreshAndBriefRunStage = "queued" | "syncing" | "briefing" | "notifying" | "completed" | "failed";

export type RefreshAndBriefStartInput = {
  triggeredBy?: RefreshAndBriefTrigger;
};

export type RefreshAndBriefStartRequest = {
  actor: PolicyActor;
  input?: RefreshAndBriefStartInput;
};

export type RefreshAndBriefProgress = {
  workflowId: string;
  runId: string;
  status: RefreshAndBriefRunStatus;
  stage: RefreshAndBriefRunStage;
  message: string;
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
  resultText?: string;
  error?: string;
};

export type RefreshAndBriefStartResponse = {
  accepted: true;
  workflowId: string;
  runId: string;
  progress: RefreshAndBriefProgress;
};

export type RefreshAndBriefStatusRequest = {
  workflowId: string;
};

export type RefreshAndBriefStatusResponse = RefreshAndBriefProgress;

type ParseSuccess<T> = { ok: true; value: T };
type ParseFailure = { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isIsoDateTime(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && !Number.isNaN(Date.parse(value));
}

function parseTrigger(value: unknown, fieldName: string): ParseSuccess<RefreshAndBriefTrigger | undefined> | ParseFailure {
  if (value === undefined) {
    return { ok: true, value: undefined };
  }
  if (value !== "manual" && value !== "cron" && value !== "webhook") {
    return { ok: false, error: `${fieldName} must be manual, cron, or webhook when provided` };
  }
  return { ok: true, value };
}

function parseRunStatus(value: unknown, fieldName: string): ParseSuccess<RefreshAndBriefRunStatus> | ParseFailure {
  if (value !== "running" && value !== "succeeded" && value !== "failed") {
    return { ok: false, error: `${fieldName} must be running, succeeded, or failed` };
  }
  return { ok: true, value };
}

function parseRunStage(value: unknown, fieldName: string): ParseSuccess<RefreshAndBriefRunStage> | ParseFailure {
  if (
    value !== "queued" &&
    value !== "syncing" &&
    value !== "briefing" &&
    value !== "notifying" &&
    value !== "completed" &&
    value !== "failed"
  ) {
    return { ok: false, error: `${fieldName} has an invalid stage value` };
  }
  return { ok: true, value };
}

export function parseRefreshAndBriefStartInput(
  raw: unknown,
): ParseSuccess<RefreshAndBriefStartInput> | ParseFailure {
  if (raw === undefined || raw === null) {
    return { ok: true, value: {} };
  }
  if (!isRecord(raw)) {
    return { ok: false, error: "input must be a JSON object" };
  }

  const trigger = parseTrigger(raw.triggeredBy, "input.triggeredBy");
  if (!trigger.ok) {
    return trigger;
  }

  return {
    ok: true,
    value: {
      ...(trigger.value ? { triggeredBy: trigger.value } : {}),
    },
  };
}

export function parseRefreshAndBriefStartRequest(
  raw: unknown,
): ParseSuccess<RefreshAndBriefStartRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const actor = parsePolicyActor(raw.actor);
  if (!actor.ok) {
    return actor;
  }

  const input = parseRefreshAndBriefStartInput(raw.input);
  if (!input.ok) {
    return input;
  }

  return {
    ok: true,
    value: {
      actor: actor.value,
      ...(Object.keys(input.value).length > 0 ? { input: input.value } : {}),
    },
  };
}

export function parseRefreshAndBriefProgress(
  raw: unknown,
): ParseSuccess<RefreshAndBriefProgress> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Progress payload must be a JSON object" };
  }
  if (typeof raw.workflowId !== "string" || !raw.workflowId.trim()) {
    return { ok: false, error: "workflowId is required" };
  }
  if (typeof raw.runId !== "string" || !raw.runId.trim()) {
    return { ok: false, error: "runId is required" };
  }
  const status = parseRunStatus(raw.status, "status");
  if (!status.ok) {
    return status;
  }
  const stage = parseRunStage(raw.stage, "stage");
  if (!stage.ok) {
    return stage;
  }
  if (typeof raw.message !== "string" || !raw.message.trim()) {
    return { ok: false, error: "message is required" };
  }
  if (!isIsoDateTime(raw.startedAt)) {
    return { ok: false, error: "startedAt must be an ISO timestamp" };
  }
  if (!isIsoDateTime(raw.updatedAt)) {
    return { ok: false, error: "updatedAt must be an ISO timestamp" };
  }
  if (raw.completedAt !== undefined && !isIsoDateTime(raw.completedAt)) {
    return { ok: false, error: "completedAt must be an ISO timestamp when provided" };
  }
  if (raw.resultText !== undefined && typeof raw.resultText !== "string") {
    return { ok: false, error: "resultText must be a string when provided" };
  }
  if (raw.error !== undefined && typeof raw.error !== "string") {
    return { ok: false, error: "error must be a string when provided" };
  }

  return {
    ok: true,
    value: {
      workflowId: raw.workflowId.trim(),
      runId: raw.runId.trim(),
      status: status.value,
      stage: stage.value,
      message: raw.message.trim(),
      startedAt: raw.startedAt,
      updatedAt: raw.updatedAt,
      ...(typeof raw.completedAt === "string" ? { completedAt: raw.completedAt } : {}),
      ...(typeof raw.resultText === "string" ? { resultText: raw.resultText } : {}),
      ...(typeof raw.error === "string" ? { error: raw.error } : {}),
    },
  };
}

export function parseRefreshAndBriefStartResponse(
  raw: unknown,
): ParseSuccess<RefreshAndBriefStartResponse> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Response body must be a JSON object" };
  }
  if (raw.accepted !== true) {
    return { ok: false, error: "accepted must be true" };
  }
  if (typeof raw.workflowId !== "string" || !raw.workflowId.trim()) {
    return { ok: false, error: "workflowId is required" };
  }
  if (typeof raw.runId !== "string" || !raw.runId.trim()) {
    return { ok: false, error: "runId is required" };
  }

  const progress = parseRefreshAndBriefProgress(raw.progress);
  if (!progress.ok) {
    return progress;
  }

  return {
    ok: true,
    value: {
      accepted: true,
      workflowId: raw.workflowId.trim(),
      runId: raw.runId.trim(),
      progress: progress.value,
    },
  };
}

export function parseRefreshAndBriefStatusRequest(
  raw: unknown,
): ParseSuccess<RefreshAndBriefStatusRequest> | ParseFailure {
  if (!isRecord(raw)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  if (typeof raw.workflowId !== "string" || !raw.workflowId.trim()) {
    return { ok: false, error: "workflowId is required" };
  }

  return {
    ok: true,
    value: {
      workflowId: raw.workflowId.trim(),
    },
  };
}

export function parseRefreshAndBriefStatusResponse(
  raw: unknown,
): ParseSuccess<RefreshAndBriefStatusResponse> | ParseFailure {
  return parseRefreshAndBriefProgress(raw);
}
