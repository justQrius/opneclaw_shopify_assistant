import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import { Client, Connection } from "@temporalio/client";
import { WorkflowNotFoundError } from "@temporalio/common";
import { NativeConnection, Worker } from "@temporalio/worker";

import {
  parseRefreshAndBriefStartRequest,
  parseRefreshAndBriefStartResponse,
  parseRefreshAndBriefStatusRequest,
  parseRefreshAndBriefStatusResponse,
  type RefreshAndBriefProgress,
  type RefreshAndBriefStartRequest,
  type RefreshAndBriefStartResponse,
  type RefreshAndBriefStatusRequest,
} from "../../shared/contracts/refresh-and-brief.js";
import { createWorkflowActivities } from "./activities.js";
import { getRefreshAndBriefProgressQuery, ownerRefreshAndBriefWorkflow } from "./workflows.js";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8789;
const DEFAULT_TEMPORAL_ADDRESS = "127.0.0.1:7233";
const DEFAULT_TEMPORAL_NAMESPACE = "default";
const DEFAULT_TASK_QUEUE = "owner-refresh-and-brief";
const MAX_BODY_BYTES = 64 * 1024;

type WorkflowServiceDependencies = {
  startRefreshAndBrief: (request: RefreshAndBriefStartRequest) => Promise<RefreshAndBriefStartResponse>;
  getRefreshAndBriefStatus: (request: RefreshAndBriefStatusRequest) => Promise<RefreshAndBriefProgress>;
};

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error(`Request body exceeds ${MAX_BODY_BYTES} bytes`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (error) {
        reject(error);
      }
    });

    req.on("error", reject);
  });
}

function writeJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function buildWorkflowId(actor: RefreshAndBriefStartRequest["actor"]): string {
  const subject = actor.subject?.trim() || "anonymous";
  return `owner-refresh-and-brief:${subject}:${Date.now()}:${randomUUID()}`;
}

export function createWorkflowServiceServer(options: WorkflowServiceDependencies) {
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/healthz") {
        writeJson(res, 200, { ok: true });
        return;
      }

      if (req.method === "POST" && req.url === "/v1/workflows/refresh-and-brief/start") {
        const body = await readJsonBody(req);
        const parsed = parseRefreshAndBriefStartRequest(body);
        if (!parsed.ok) {
          writeJson(res, 400, { ok: false, error: parsed.error });
          return;
        }

        const response = await options.startRefreshAndBrief(parsed.value);
        writeJson(res, 200, response);
        return;
      }

      if (req.method === "POST" && req.url === "/v1/workflows/refresh-and-brief/status") {
        const body = await readJsonBody(req);
        const parsed = parseRefreshAndBriefStatusRequest(body);
        if (!parsed.ok) {
          writeJson(res, 400, { ok: false, error: parsed.error });
          return;
        }

        const response = await options.getRefreshAndBriefStatus(parsed.value);
        writeJson(res, 200, response);
        return;
      }

      writeJson(res, 404, { ok: false, error: "Not found" });
    } catch (error) {
      if (error instanceof WorkflowNotFoundError) {
        writeJson(res, 404, { ok: false, error: "Workflow not found" });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      writeJson(res, 500, { ok: false, error: message });
    }
  });
}

export function createRefreshAndBriefService(options: {
  client: Client;
  taskQueue: string;
}) {
  return {
    async startRefreshAndBrief(request: RefreshAndBriefStartRequest): Promise<RefreshAndBriefStartResponse> {
      const handle = await options.client.workflow.start(ownerRefreshAndBriefWorkflow, {
        taskQueue: options.taskQueue,
        workflowId: buildWorkflowId(request.actor),
        args: [
          {
            actor: request.actor,
            input: request.input ?? {},
          },
        ],
      });

      const response: RefreshAndBriefStartResponse = {
        accepted: true,
        workflowId: handle.workflowId,
        runId: handle.firstExecutionRunId,
        progress: {
          workflowId: handle.workflowId,
          runId: handle.firstExecutionRunId,
          status: "running",
          stage: "queued",
          message: "Owner refresh accepted and queued.",
          startedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
      const parsed = parseRefreshAndBriefStartResponse(response);
      if (!parsed.ok) {
        throw new Error(`Refresh-and-brief start response is invalid: ${parsed.error}`);
      }
      return parsed.value;
    },

    async getRefreshAndBriefStatus(request: RefreshAndBriefStatusRequest): Promise<RefreshAndBriefProgress> {
      const handle = options.client.workflow.getHandle(request.workflowId);
      const progress = await handle.query(getRefreshAndBriefProgressQuery);
      const parsed = parseRefreshAndBriefStatusResponse(progress);
      if (!parsed.ok) {
        throw new Error(`Refresh-and-brief status response is invalid: ${parsed.error}`);
      }
      return parsed.value;
    },
  };
}

async function main() {
  const configPath = process.env.SHOPIFY_ASSISTANT_CONFIG_PATH;
  if (!configPath) {
    throw new Error("SHOPIFY_ASSISTANT_CONFIG_PATH is required");
  }
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!telegramBotToken) {
    throw new Error("TELEGRAM_BOT_TOKEN is required");
  }

  const host = process.env.WORKFLOW_SERVICE_HOST?.trim() || DEFAULT_HOST;
  const port = Number.parseInt(process.env.WORKFLOW_SERVICE_PORT ?? "", 10);
  const bindPort = Number.isFinite(port) ? port : DEFAULT_PORT;
  const temporalAddress = process.env.TEMPORAL_ADDRESS?.trim() || DEFAULT_TEMPORAL_ADDRESS;
  const temporalNamespace = process.env.TEMPORAL_NAMESPACE?.trim() || DEFAULT_TEMPORAL_NAMESPACE;
  const temporalTaskQueue = process.env.TEMPORAL_TASK_QUEUE?.trim() || DEFAULT_TASK_QUEUE;

  const clientConnection = await Connection.connect({ address: temporalAddress });
  const workerConnection = await NativeConnection.connect({ address: temporalAddress });
  const client = new Client({
    connection: clientConnection,
    namespace: temporalNamespace,
  });
  const worker = await Worker.create({
    connection: workerConnection,
    namespace: temporalNamespace,
    workflowsPath: fileURLToPath(new URL("./workflows.ts", import.meta.url)),
    activities: createWorkflowActivities({
      configPath,
      telegramBotToken,
    }),
    taskQueue: temporalTaskQueue,
  });

  const service = createRefreshAndBriefService({
    client,
    taskQueue: temporalTaskQueue,
  });
  const server = createWorkflowServiceServer(service);

  const workerRunPromise = worker.run();
  workerRunPromise.catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    server.close(() => {
      process.exitCode = 1;
    });
  });

  const closeServer = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    server.close();
    worker.shutdown();
    await Promise.allSettled([workerRunPromise, closeServer()]);
    await Promise.allSettled([clientConnection.close(), workerConnection.close()]);
  };

  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });

  server.listen(bindPort, host, () => {
    console.log(`workflow-service listening on http://${host}:${bindPort}`);
  });
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    process.exitCode = 1;
  });
}
