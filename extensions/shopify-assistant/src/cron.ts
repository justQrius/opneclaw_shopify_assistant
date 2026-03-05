import { randomUUID } from "node:crypto";
import * as path from "node:path";

import { isValidTimezone, parseLocalTimeHHMM, toSafeErrorMessage } from "./utils.js";
import {
  ensureStorageLayout,
  readJsonFile,
  resolveStateDir,
  withLock,
  writeJsonFile,
} from "./storage.js";
import {
  DEFAULT_ALERTS_EVERY_MINUTES,
  MAX_ALERTS_EVERY_MINUTES,
  MIN_ALERTS_EVERY_MINUTES,
} from "./notification-policy.js";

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

async function callGatewayDirect<T = unknown>(
  method: string,
  opts: GatewayCallOptions,
  params?: unknown,
): Promise<T> {
  const PROTOCOL_VERSION = 3;
  const GATEWAY_CLIENT_ID = "gateway-client";
  const GATEWAY_CLIENT_MODE = "backend";
  const port = process.env.OPENCLAW_GATEWAY_PORT ?? "18789";
  const token = opts.gatewayToken ?? process.env.OPENCLAW_GATEWAY_TOKEN;
  const url = opts.gatewayUrl ?? `ws://127.0.0.1:${port}`;
  const timeoutMs = opts.timeoutMs ?? 15_000;

  // Use Node.js 22+ built-in WebSocket (no ws package needed).
  type MinimalWS = {
    send(data: string): void;
    close(): void;
    onmessage: ((evt: { data: unknown }) => void) | null;
    onerror: ((evt: unknown) => void) | null;
    onclose: (() => void) | null;
  };
  const WS = (globalThis as Record<string, unknown>)["WebSocket"] as
    | (new (url: string) => MinimalWS)
    | undefined;
  if (typeof WS !== "function") {
    throw new Error(
      "globalThis.WebSocket is not available. This plugin requires Node.js 22+ with built-in WebSocket support.",
    );
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const done = (err?: Error, value?: T): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      if (err) reject(err);
      else resolve(value as T);
    };

    const timer = setTimeout(
      () => done(new Error(`Gateway call timed out after ${timeoutMs}ms (method=${method})`)),
      timeoutMs,
    );

    type PendingCb = (frame: {
      ok: boolean;
      payload?: unknown;
      error?: { message?: string };
    }) => void;
    const pending = new Map<string, PendingCb>();

    const sendReq = (reqMethod: string, reqParams?: unknown): Promise<unknown> => {
      const id = randomUUID();
      return new Promise<unknown>((res, rej) => {
        pending.set(id, (frame) => {
          if (frame.ok) res(frame.payload);
          else rej(new Error(frame.error?.message ?? "gateway RPC error"));
        });
        ws.send(JSON.stringify({ type: "req", id, method: reqMethod, params: reqParams }));
      });
    };

    const ws = new WS(url);

    ws.onmessage = (evt: { data: unknown }) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(
          typeof evt.data === "string" ? evt.data : String(evt.data),
        ) as Record<string, unknown>;
      } catch {
        return;
      }

      // Server sends connect.challenge event first; respond with connect request.
      if (msg["type"] === "event" && msg["event"] === "connect.challenge") {
        void (async () => {
          try {
            await sendReq("connect", {
              minProtocol: PROTOCOL_VERSION,
              maxProtocol: PROTOCOL_VERSION,
              client: {
                // Must match gateway's allowlisted client-id schema.
                id: GATEWAY_CLIENT_ID,
                version: "dev",
                platform: process.platform,
                mode: GATEWAY_CLIENT_MODE,
              },
              caps: [],
              auth: token ? { token } : undefined,
              role: "operator",
              scopes: ["operator.admin"],
            });
            const result = await sendReq(method, params);
            done(undefined, result as T);
          } catch (err) {
            done(err instanceof Error ? err : new Error(String(err)));
          }
        })();
        return;
      }

      // Route response frames back to their pending callbacks.
      if (msg["type"] === "res" && typeof msg["id"] === "string") {
        const cb = pending.get(msg["id"]);
        if (cb) {
          pending.delete(msg["id"]);
          cb(msg as { ok: boolean; payload?: unknown; error?: { message?: string } });
        }
      }
    };

    ws.onerror = (evt: unknown) => {
      const errMsg =
        typeof evt === "object" && evt !== null && "message" in evt
          ? String((evt as { message: unknown }).message)
          : String(evt);
      done(new Error(`Gateway WebSocket error: ${errMsg}`));
    };

    ws.onclose = () => {
      if (!settled) {
        done(new Error("Gateway connection closed before request completed"));
      }
    };
  });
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
  storeKey?: string;
  /** Chat/peer ID for proactive message delivery (daily brief, alerts, cron results). */
  chatId?: string;
  /**
   * Optional channel identifier (e.g. "telegram", "discord", "whatsapp").
   * When omitted, OpenClaw routes by peer ID using whichever channel owns it.
   */
  channel?: string;
  /** Optional override for OPENCLAW_STATE_DIR / ~/.openclaw. */
  stateDir?: string;

  /** Refresh snapshot cadence. Default: 6. */
  refreshEveryHours?: number;
  /** Daily brief local time, HH:MM. Default: 09:00. */
  dailyBriefAtLocalTime?: string;
  /** Optional policy toggle for daily brief cron. */
  dailyBriefEnabled?: boolean;
  /** IANA timezone for daily brief cron. Default: UTC. */
  timezone?: string;
  /** Optional policy toggle for alerts cron. */
  alertsEnabled?: boolean;
  /** Optional policy cadence for alerts cron in minutes. Default: 60. */
  alertsEveryMinutes?: number;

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

export function buildJobs(params: {
  storeKey: string;
  chatId: string;
  channel?: string;
  refreshEveryHours: number;
  dailyBriefAtLocalTime: { hh: number; mm: number };
  dailyBriefEnabled: boolean;
  alertsEnabled: boolean;
  alertsEveryMinutes: number;
  timezone: string;
}) {
  const names = buildJobNames(params.storeKey);
  const delivery: CronDelivery = {
    mode: "announce",
    channel: params.channel,
    to: params.chatId,
  };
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
    enabled: params.dailyBriefEnabled,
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
    enabled: params.alertsEnabled,
    schedule: { kind: "every", everyMs: params.alertsEveryMinutes * 60 * 1000 },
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
      chatId: { type: "string", description: "Chat/peer ID for proactive message delivery" },
      channel: { type: "string", description: "Channel identifier, e.g. telegram, discord, whatsapp. Omit to let OpenClaw route by peer ID." },
      stateDir: { type: "string" },
      refreshEveryHours: { type: "number", minimum: 1, maximum: 24 },
      dailyBriefAtLocalTime: { type: "string", description: "HH:MM" },
      dailyBriefEnabled: { type: "boolean" },
      timezone: { type: "string", description: "IANA timezone, e.g. America/New_York" },
      alertsEnabled: { type: "boolean" },
      alertsEveryMinutes: {
        type: "number",
        minimum: MIN_ALERTS_EVERY_MINUTES,
        maximum: MAX_ALERTS_EVERY_MINUTES,
      },
      gatewayUrl: { type: "string" },
      gatewayToken: { type: "string" },
      timeoutMs: { type: "number", minimum: 1 },
    },
  },
  async execute(_toolCallId: string, args: InstallCronArgs) {
    const storeKey = typeof args.storeKey === "string" ? args.storeKey.trim().toLowerCase() : "";
    const chatId = typeof args.chatId === "string" ? args.chatId.trim() : "";
    const channel = typeof args.channel === "string" && args.channel.trim() ? args.channel.trim() : undefined;
    if (!storeKey) {
      const details: InstallCronDetails = { ok: false, error: "storeKey is required" };
      return { content: [{ type: "text" as const, text: details.error }], details };
    }
    if (!chatId) {
      const details: InstallCronDetails = { ok: false, error: "chatId is required" };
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
    const dailyBriefEnabled =
      typeof args.dailyBriefEnabled === "boolean" ? args.dailyBriefEnabled : true;
    const alertsEnabled = typeof args.alertsEnabled === "boolean" ? args.alertsEnabled : true;
    const alertsEveryMinutes = (() => {
      if (args.alertsEveryMinutes === undefined) return DEFAULT_ALERTS_EVERY_MINUTES;
      if (
        typeof args.alertsEveryMinutes !== "number" ||
        !Number.isFinite(args.alertsEveryMinutes) ||
        Math.floor(args.alertsEveryMinutes) !== args.alertsEveryMinutes
      ) {
        return null;
      }
      if (
        args.alertsEveryMinutes < MIN_ALERTS_EVERY_MINUTES ||
        args.alertsEveryMinutes > MAX_ALERTS_EVERY_MINUTES
      ) {
        return null;
      }
      return args.alertsEveryMinutes;
    })();
    if (alertsEveryMinutes === null) {
      const details: InstallCronDetails = {
        ok: false,
        error: `alertsEveryMinutes must be an integer between ${MIN_ALERTS_EVERY_MINUTES} and ${MAX_ALERTS_EVERY_MINUTES}`,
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

      const callGatewayTool = callGatewayDirect;
      const names = buildJobNames(storeKey);
      const jobs = buildJobs({
        storeKey,
        chatId,
        channel,
        refreshEveryHours,
        dailyBriefAtLocalTime,
        dailyBriefEnabled,
        alertsEnabled,
        alertsEveryMinutes,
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
