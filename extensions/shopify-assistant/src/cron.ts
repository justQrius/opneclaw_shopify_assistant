import * as path from "node:path";

import { sanitizeError } from "./audit.js";
import {
  ensureStorageLayout,
  readJsonFile,
  resolveStateDir,
  withLock,
  writeJsonFile,
} from "./storage.js";

type CronSchedule =
  | { kind: "at"; at: string }
  | { kind: "every"; everyMs: number; anchorMs?: number }
  | { kind: "cron"; expr: string; tz?: string; staggerMs?: number };

type CronSessionTarget = "main" | "isolated";
type CronWakeMode = "next-heartbeat" | "now";

type CronPayload =
  | { kind: "systemEvent"; text: string }
  | {
      kind: "agentTurn";
      message: string;
      model?: string;
      thinking?: string;
      timeoutSeconds?: number;
      allowUnsafeExternalContent?: boolean;
    };

type CronDelivery = {
  mode: "none" | "announce" | "webhook";
  channel?: string;
  to?: string;
  accountId?: string;
  bestEffort?: boolean;
};

type CronJobCreate = {
  name: string;
  description?: string;
  enabled?: boolean;
  deleteAfterRun?: boolean;
  agentId?: string | null;
  sessionKey?: string | null;
  schedule: CronSchedule;
  sessionTarget: CronSessionTarget;
  wakeMode: CronWakeMode;
  payload: CronPayload;
  delivery?: CronDelivery;
};

type CronJobPatch = Partial<Omit<CronJobCreate, "payload" | "delivery">> & {
  payload?: Partial<CronPayload> & { kind: CronPayload["kind"] };
  delivery?: Partial<CronDelivery>;
};

type CronJob = {
  id: string;
  name: string;
  enabled: boolean;
  schedule: CronSchedule;
  sessionTarget: CronSessionTarget;
  wakeMode: CronWakeMode;
  payload: CronPayload;
  delivery?: CronDelivery;
};

type CronListPageResult = {
  jobs: CronJob[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
};

type GatewayCallOptions = {
  gatewayUrl?: string;
  gatewayToken?: string;
  timeoutMs?: number;
};

type CallGatewayTool = <T = unknown>(
  method: string,
  opts: GatewayCallOptions,
  params?: unknown,
) => Promise<T>;

async function loadCallGatewayTool(): Promise<CallGatewayTool> {
  const baseUrl = new URL(import.meta.url);
  const candidates: URL[] = [
    new URL("../../../dist/agents/tools/gateway.js", baseUrl),
    new URL("../../../src/agents/tools/gateway.ts", baseUrl),
  ];

  for (const candidate of candidates) {
    try {
      // Note: keep this as a computed import() so TS doesn't require the module at typecheck time.
      const mod = (await import(candidate.href)) as { callGatewayTool?: unknown };
      if (typeof mod.callGatewayTool === "function") {
        return mod.callGatewayTool as CallGatewayTool;
      }
    } catch {
      // keep trying
    }
  }

  throw new Error(
    "Unable to load gateway caller (callGatewayTool). Build OpenClaw first, or run from a dev environment with src available.",
  );
}

function toSafeErrorMessage(err: unknown): string {
  return sanitizeError(err) ?? (err instanceof Error ? err.message : "Unknown error");
}

function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

function parseLocalTimeHHMM(value: string): { hh: number; mm: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return { hh, mm };
}

type CronInstallState = {
  version: 1;
  jobs: {
    refresh?: string;
    dailyBrief?: string;
    alerts?: string;
  };
  updatedAt?: string;
};

export type InstallCronArgs = {
  /** Storage key used for state and to disambiguate job names. */
  storeKey: string;
  /** Telegram chat id (or peer id) for announce delivery. */
  telegramChatId: string;
  /** Optional override for OPENCLAW_STATE_DIR / ~/.openclaw. */
  stateDir?: string;

  /** Refresh snapshot cadence. Default: 6. */
  refreshEveryHours?: number;
  /** Daily brief local time, HH:MM. Default: 09:00. */
  dailyBriefAtLocalTime?: string;
  /** IANA timezone for daily brief cron. Default: UTC. */
  timezone?: string;

  /** Optional gateway overrides (usually not needed for local gateway). */
  gatewayUrl?: string;
  gatewayToken?: string;
  timeoutMs?: number;
};

type InstallCronDetails =
  | {
      ok: true;
      storeKey: string;
      statePath: string;
      jobs: Array<{ kind: "refresh" | "dailyBrief" | "alerts"; id: string; name: string }>;
    }
  | {
      ok: false;
      error: string;
    };

function buildJobNames(storeKey: string) {
  const prefix = `shopify-assistant:${storeKey}`;
  return {
    refresh: `${prefix}:refresh`,
    dailyBrief: `${prefix}:daily-brief`,
    alerts: `${prefix}:alerts`,
  } as const;
}

function buildJobs(params: {
  storeKey: string;
  telegramChatId: string;
  refreshEveryHours: number;
  dailyBriefAtLocalTime: { hh: number; mm: number };
  timezone: string;
}) {
  const names = buildJobNames(params.storeKey);
  const delivery: CronDelivery = { mode: "announce", to: params.telegramChatId };
  const sessionTarget: CronSessionTarget = "isolated";
  const wakeMode: CronWakeMode = "next-heartbeat";

  const refresh: CronJobCreate = {
    name: names.refresh,
    description: `Shopify assistant: refresh snapshots for ${params.storeKey}.`,
    enabled: true,
    schedule: { kind: "every", everyMs: params.refreshEveryHours * 60 * 60 * 1000 },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Refresh Shopify snapshots now. Do not include PII. If a sync tool exists, run it with triggeredBy=cron.",
    },
    delivery,
  };

  const dailyBrief: CronJobCreate = {
    name: names.dailyBrief,
    description: `Shopify assistant: daily brief for ${params.storeKey}.`,
    enabled: true,
    schedule: {
      kind: "cron",
      expr: `${params.dailyBriefAtLocalTime.mm} ${params.dailyBriefAtLocalTime.hh} * * *`,
      tz: params.timezone,
    },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Generate the daily brief from existing snapshots and post it. Do not implement new logic; call existing tools if available.",
    },
    delivery,
  };

  const alerts: CronJobCreate = {
    name: names.alerts,
    description: `Shopify assistant: evaluate alerts for ${params.storeKey}.`,
    enabled: true,
    schedule: { kind: "every", everyMs: 60 * 60 * 1000 },
    sessionTarget,
    wakeMode,
    payload: {
      kind: "agentTurn",
      message:
        "Evaluate configured alerts (e.g., low stock) using existing snapshots and announce only actionable items. Do not implement new alert logic.",
    },
    delivery,
  };

  return { refresh, dailyBrief, alerts } as const;
}

type JobKind = keyof CronInstallState["jobs"];

async function findExistingJobIdsByName(params: {
  callGatewayTool: CallGatewayTool;
  gateway: GatewayCallOptions;
  names: { refresh: string; dailyBrief: string; alerts: string };
}): Promise<Partial<Record<JobKind, string>>> {
  const query = "shopify-assistant:";
  const page = await params.callGatewayTool<CronListPageResult>("cron.list", params.gateway, {
    includeDisabled: true,
    query,
    limit: 200,
    offset: 0,
    sortBy: "name",
    sortDir: "asc",
  });

  const ids: Partial<Record<JobKind, string>> = {};
  for (const job of page.jobs ?? []) {
    if (job?.name === params.names.refresh) ids.refresh = job.id;
    if (job?.name === params.names.dailyBrief) ids.dailyBrief = job.id;
    if (job?.name === params.names.alerts) ids.alerts = job.id;
  }
  return ids;
}

async function upsertCronJob(params: {
  callGatewayTool: CallGatewayTool;
  gateway: GatewayCallOptions;
  existingJobId?: string;
  create: CronJobCreate;
}): Promise<CronJob> {
  const patch: CronJobPatch = {
    name: params.create.name,
    description: params.create.description,
    enabled: params.create.enabled,
    deleteAfterRun: params.create.deleteAfterRun,
    agentId: params.create.agentId,
    sessionKey: params.create.sessionKey,
    schedule: params.create.schedule,
    sessionTarget: params.create.sessionTarget,
    wakeMode: params.create.wakeMode,
    payload:
      params.create.payload.kind === "agentTurn"
        ? { kind: "agentTurn", message: params.create.payload.message }
        : { kind: "systemEvent", text: (params.create.payload as { text?: string }).text ?? "" },
    delivery: params.create.delivery,
  };

  if (params.existingJobId) {
    try {
      return await params.callGatewayTool<CronJob>("cron.update", params.gateway, {
        id: params.existingJobId,
        patch,
      });
    } catch {
      // If the job was removed manually, fall through to add.
    }
  }

  return await params.callGatewayTool<CronJob>("cron.add", params.gateway, params.create);
}

export const installCronTool = {
  name: "shopify.installCron",
  label: "Install Shopify Assistant Cron Jobs",
  description:
    "Create or update Shopify assistant cron jobs (refresh, daily brief, alerts) and persist their IDs for idempotent installs.",
  parameters: {
    type: "object",
    properties: {
      storeKey: { type: "string" },
      telegramChatId: { type: "string" },
      stateDir: { type: "string" },
      refreshEveryHours: { type: "number", minimum: 1, maximum: 24 },
      dailyBriefAtLocalTime: { type: "string", description: "HH:MM" },
      timezone: { type: "string", description: "IANA timezone, e.g. America/New_York" },
      gatewayUrl: { type: "string" },
      gatewayToken: { type: "string" },
      timeoutMs: { type: "number", minimum: 1 },
    },
    required: ["storeKey", "telegramChatId"],
  },
  async execute(_toolCallId: string, args: InstallCronArgs) {
    const storeKey = typeof args.storeKey === "string" ? args.storeKey.trim().toLowerCase() : "";
    const telegramChatId =
      typeof args.telegramChatId === "string" ? args.telegramChatId.trim() : "";
    if (!storeKey) {
      const details: InstallCronDetails = { ok: false, error: "storeKey is required" };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }
    if (!telegramChatId) {
      const details: InstallCronDetails = { ok: false, error: "telegramChatId is required" };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }

    const stateDir =
      typeof args.stateDir === "string" && args.stateDir.trim()
        ? path.resolve(args.stateDir.trim())
        : resolveStateDir(process.env);

    const refreshEveryHours =
      typeof args.refreshEveryHours === "number" && Number.isFinite(args.refreshEveryHours)
        ? Math.min(24, Math.max(1, Math.floor(args.refreshEveryHours)))
        : 6;

    const timezone =
      typeof args.timezone === "string" && args.timezone.trim() ? args.timezone.trim() : "UTC";
    if (!isValidTimezone(timezone)) {
      const details: InstallCronDetails = { ok: false, error: `Invalid IANA timezone: ${timezone}` };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }

    const dailyBriefAtLocalTimeRaw =
      typeof args.dailyBriefAtLocalTime === "string" && args.dailyBriefAtLocalTime.trim()
        ? args.dailyBriefAtLocalTime.trim()
        : "09:00";
    const dailyBriefAtLocalTime = parseLocalTimeHHMM(dailyBriefAtLocalTimeRaw);
    if (!dailyBriefAtLocalTime) {
      const details: InstallCronDetails = {
        ok: false,
        error: "dailyBriefAtLocalTime must be in HH:MM format",
      };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }

    const gateway: GatewayCallOptions = {
      gatewayUrl: typeof args.gatewayUrl === "string" ? args.gatewayUrl : undefined,
      gatewayToken: typeof args.gatewayToken === "string" ? args.gatewayToken : undefined,
      timeoutMs:
        typeof args.timeoutMs === "number" && Number.isFinite(args.timeoutMs)
          ? Math.max(1, Math.floor(args.timeoutMs))
          : undefined,
    };

    try {
      const layout = await ensureStorageLayout(storeKey, { stateDir });
      const statePath = path.join(layout.baseDir, "cron-state.json");

      const callGatewayTool = await loadCallGatewayTool();
      const names = buildJobNames(storeKey);
      const jobs = buildJobs({
        storeKey,
        telegramChatId,
        refreshEveryHours,
        dailyBriefAtLocalTime,
        timezone,
      });

      const result = await withLock(statePath, async () => {
        const priorRead = await readJsonFile<CronInstallState | null>(statePath, null).catch(() => ({
          value: null as CronInstallState | null,
          exists: false,
        }));
        const prior: CronInstallState =
          priorRead.value && priorRead.value.version === 1
            ? priorRead.value
            : { version: 1, jobs: {} };

        const discovered = await findExistingJobIdsByName({ callGatewayTool, gateway, names }).catch(
          () => ({} as Partial<Record<JobKind, string>>),
        );
        const effectiveIds = {
          refresh: prior.jobs.refresh ?? discovered.refresh,
          dailyBrief: prior.jobs.dailyBrief ?? discovered.dailyBrief,
          alerts: prior.jobs.alerts ?? discovered.alerts,
        };

        const refreshJob = await upsertCronJob({
          callGatewayTool,
          gateway,
          existingJobId: effectiveIds.refresh,
          create: jobs.refresh,
        });
        const dailyBriefJob = await upsertCronJob({
          callGatewayTool,
          gateway,
          existingJobId: effectiveIds.dailyBrief,
          create: jobs.dailyBrief,
        });
        const alertsJob = await upsertCronJob({
          callGatewayTool,
          gateway,
          existingJobId: effectiveIds.alerts,
          create: jobs.alerts,
        });

        const nextState: CronInstallState = {
          version: 1,
          jobs: {
            refresh: refreshJob.id,
            dailyBrief: dailyBriefJob.id,
            alerts: alertsJob.id,
          },
          updatedAt: new Date().toISOString(),
        };
        await writeJsonFile(statePath, nextState);

        return {
          statePath,
          jobs: [
            { kind: "refresh" as const, id: refreshJob.id, name: refreshJob.name },
            { kind: "dailyBrief" as const, id: dailyBriefJob.id, name: dailyBriefJob.name },
            { kind: "alerts" as const, id: alertsJob.id, name: alertsJob.name },
          ],
        };
      });

      const details: InstallCronDetails = {
        ok: true,
        storeKey,
        statePath: result.statePath,
        jobs: result.jobs,
      };
      const text =
        "Installed cron jobs:\n" +
        result.jobs.map((j) => `- ${j.kind}: ${j.id} (${j.name})`).join("\n");
      return { content: [{ type: "text" as const, text }], details };
    } catch (err) {
      const details: InstallCronDetails = { ok: false, error: toSafeErrorMessage(err) };
      return { content: [{ type: "text" as const, text: `Install failed: ${details.error}` }], details };
    }
  },
};
