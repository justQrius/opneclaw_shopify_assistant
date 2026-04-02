import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  parsePolicyBrokerShopifyAttentionInput,
  parsePolicyBrokerShopifyAttentionResult,
  parsePolicyBrokerShopifyBriefContextInput,
  parsePolicyBrokerShopifyBriefContextResult,
  parsePolicyBrokerShopifyChangesInput,
  parsePolicyBrokerShopifyChangesResult,
  parsePolicyBrokerShopifyGetInput,
  parsePolicyBrokerShopifyGetResult,
  parsePolicyBrokerShopifyInventoryInput,
  parsePolicyBrokerShopifyInventoryResult,
  parsePolicyBrokerShopifyMetricsInput,
  parsePolicyBrokerShopifyMetricsResult,
  parsePolicyBrokerShopifyOrdersInput,
  parsePolicyBrokerShopifyOrdersResult,
  parsePolicyBrokerShopifyProductsInput,
  parsePolicyBrokerShopifyProductsResult,
  parsePolicyBrokerShopifySearchInput,
  parsePolicyBrokerShopifySearchResult,
  parsePolicyBrokerShopifyStatusInput,
  parsePolicyBrokerShopifyStatusResult,
  parsePolicyExecuteRequest,
  type PolicyActor,
  type PolicyDecision,
  type PolicyExecuteRequest,
  type PolicyExecuteResponse,
} from "../../shared/contracts/policy-broker.js";
import {
  parseRefreshAndBriefStartInput,
  parseRefreshAndBriefStartResponse,
} from "../../shared/contracts/refresh-and-brief.js";
import { writePolicyAuditEvent } from "./audit.js";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8788;
const DEFAULT_DOMAIN_SERVICE_URL = "http://127.0.0.1:8787";
const DEFAULT_WORKFLOW_SERVICE_URL = "http://127.0.0.1:8789";
const MAX_BODY_BYTES = 64 * 1024;

type PolicyRule = {
  decision: PolicyDecision;
  reason: string;
  allowedChannels?: string[];
  allowedSubjects?: string[];
};

type PolicyBrokerConfig = {
  auditDir: string;
  operations: Record<string, PolicyRule>;
};

type PolicyOutcome = {
  decision: PolicyDecision;
  reason: string;
  forwarded: boolean;
  result?: unknown;
  resultOk?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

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

function ensureStringArray(value: unknown, fieldName: string): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || !entry.trim())) {
    throw new Error(`${fieldName} must be an array of non-empty strings`);
  }
  return value.map((entry) => entry.trim());
}

export async function loadPolicyBrokerConfig(configPath: string): Promise<PolicyBrokerConfig> {
  const raw = JSON.parse(await readFile(configPath, "utf8")) as unknown;
  if (!isRecord(raw)) {
    throw new Error("Policy broker config must be a JSON object");
  }
  if (typeof raw.auditDir !== "string" || !raw.auditDir.trim()) {
    throw new Error("Policy broker config.auditDir is required");
  }
  if (!isRecord(raw.operations)) {
    throw new Error("Policy broker config.operations must be an object");
  }

  const operations: Record<string, PolicyRule> = {};
  for (const [operation, ruleValue] of Object.entries(raw.operations)) {
    if (!isRecord(ruleValue)) {
      throw new Error(`Policy rule for ${operation} must be an object`);
    }
    const decision = ruleValue.decision;
    if (decision !== "allow" && decision !== "deny" && decision !== "pending") {
      throw new Error(`Policy rule for ${operation} has invalid decision`);
    }
    if (typeof ruleValue.reason !== "string" || !ruleValue.reason.trim()) {
      throw new Error(`Policy rule for ${operation} requires a reason`);
    }

    operations[operation] = {
      decision,
      reason: ruleValue.reason.trim(),
      ...(ruleValue.allowedChannels !== undefined
        ? { allowedChannels: ensureStringArray(ruleValue.allowedChannels, `${operation}.allowedChannels`) }
        : {}),
      ...(ruleValue.allowedSubjects !== undefined
        ? { allowedSubjects: ensureStringArray(ruleValue.allowedSubjects, `${operation}.allowedSubjects`) }
        : {}),
    };
  }

  return {
    auditDir: raw.auditDir.trim(),
    operations,
  };
}

function resolveRule(config: PolicyBrokerConfig, operation: string): PolicyRule {
  return (
    config.operations[operation] ?? {
      decision: "deny",
      reason: `Operation ${operation} is not in the initial policy set`,
    }
  );
}

function enforceActorScope(rule: PolicyRule, actor: PolicyActor): PolicyOutcome | null {
  if (rule.allowedChannels && rule.allowedChannels.length > 0) {
    if (!actor.channel || !rule.allowedChannels.includes(actor.channel)) {
      return {
        decision: "deny",
        reason: `Actor channel ${actor.channel ?? "(missing)"} is not allowed for this operation`,
        forwarded: false,
      };
    }
  }
  if (rule.allowedSubjects && rule.allowedSubjects.length > 0) {
    if (!actor.subject || !rule.allowedSubjects.includes(actor.subject)) {
      return {
        decision: "deny",
        reason: `Actor subject ${actor.subject ?? "(missing)"} is not allowed for this operation`,
        forwarded: false,
      };
    }
  }
  return null;
}

async function callShopifyStatus(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyStatusInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyStatusResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.status result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyAttention(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyAttentionInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/attention`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyAttentionResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.attention result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only attention policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyBriefContext(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyBriefContextInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/brief-context`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyBriefContextResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.briefContext result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner brief continuity policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyChanges(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyChangesInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/changes`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyChangesResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.changes result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only changes policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyGet(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyGetInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/get`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyGetResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.get result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only detail policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyProducts(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyProductsInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyProductsResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.products result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only products policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyInventory(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyInventoryInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/inventory`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyInventoryResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.inventory result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only inventory policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyMetrics(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyMetricsInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/metrics`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyMetricsResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.metrics result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only metrics policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifyOrders(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifyOrdersInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifyOrdersResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.orders result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only orders policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callShopifySearch(domainServiceBaseUrl: string, input: unknown): Promise<PolicyOutcome> {
  const parsedInput = parsePolicyBrokerShopifySearchInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${domainServiceBaseUrl}/v1/shopify/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(parsedInput.value),
  });

  const json = await response.json();
  const parsedResult = parsePolicyBrokerShopifySearchResult(json);
  if (!parsedResult.ok) {
    throw new Error(`Domain service returned invalid shopify.search result: ${parsedResult.error}`);
  }

  return {
    decision: "allow",
    reason: "Allowed by initial owner read-only search policy",
    forwarded: true,
    result: parsedResult.value,
    resultOk: parsedResult.value.ok,
  };
}

async function callRefreshAndBriefWorkflow(
  workflowServiceBaseUrl: string,
  actor: PolicyActor,
  input: unknown,
): Promise<PolicyOutcome> {
  const parsedInput = parseRefreshAndBriefStartInput(input);
  if (!parsedInput.ok) {
    return {
      decision: "deny",
      reason: parsedInput.error,
      forwarded: false,
    };
  }

  const response = await fetch(`${workflowServiceBaseUrl}/v1/workflows/refresh-and-brief/start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      actor,
      input: parsedInput.value,
    }),
  });

  const json = await response.json();
  const parsedResult = parseRefreshAndBriefStartResponse(json);
  if (!parsedResult.ok) {
    throw new Error(`Workflow service returned invalid refresh-and-brief result: ${parsedResult.error}`);
  }

  return {
    decision: "pending",
    reason: "Manual refresh accepted and handed to the durable workflow",
    forwarded: true,
    result: parsedResult.value,
    resultOk: true,
  };
}

export async function executePolicyRequest(
  request: PolicyExecuteRequest,
  config: PolicyBrokerConfig,
  options?: { domainServiceBaseUrl?: string; workflowServiceBaseUrl?: string },
): Promise<PolicyOutcome> {
  const rule = resolveRule(config, request.operation);
  const actorScopeFailure = enforceActorScope(rule, request.actor);
  if (actorScopeFailure) {
    return actorScopeFailure;
  }

  if (rule.decision === "deny") {
    return {
      decision: rule.decision,
      reason: rule.reason,
      forwarded: false,
    };
  }

  const domainServiceBaseUrl = options?.domainServiceBaseUrl ?? DEFAULT_DOMAIN_SERVICE_URL;
  const workflowServiceBaseUrl = options?.workflowServiceBaseUrl ?? DEFAULT_WORKFLOW_SERVICE_URL;
  if (request.operation === "shopify.status") {
    return callShopifyStatus(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.attention") {
    return callShopifyAttention(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.briefContext") {
    return callShopifyBriefContext(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.changes") {
    return callShopifyChanges(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.get") {
    return callShopifyGet(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.products") {
    return callShopifyProducts(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.inventory") {
    return callShopifyInventory(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.metrics") {
    return callShopifyMetrics(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.orders") {
    return callShopifyOrders(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.search") {
    return callShopifySearch(domainServiceBaseUrl, request.input);
  }
  if (request.operation === "shopify.syncNow") {
    if (rule.decision !== "pending") {
      return {
        decision: "deny",
        reason: `shopify.syncNow must remain pending-gated for workflow mediation, not ${rule.decision}`,
        forwarded: false,
      };
    }
    return callRefreshAndBriefWorkflow(workflowServiceBaseUrl, request.actor, request.input);
  }
  if (rule.decision === "pending") {
    return {
      decision: "pending",
      reason: rule.reason,
      forwarded: false,
    };
  }

  return {
    decision: "deny",
    reason: `Allowed operation ${request.operation} is not wired to a domain handler`,
    forwarded: false,
  };
}

export function createPolicyBrokerServer(options: {
  loadConfig: () => Promise<PolicyBrokerConfig>;
  executeRequest: (request: PolicyExecuteRequest, config: PolicyBrokerConfig) => Promise<PolicyOutcome>;
}) {
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/healthz") {
        writeJson(res, 200, { ok: true });
        return;
      }

      if (req.method !== "POST" || req.url !== "/v1/policy/execute") {
        writeJson(res, 404, { ok: false, error: "Not found" });
        return;
      }

      const body = await readJsonBody(req);
      const parsed = parsePolicyExecuteRequest(body);
      if (!parsed.ok) {
        writeJson(res, 400, { ok: false, error: parsed.error });
        return;
      }

      const config = await options.loadConfig();
      const outcome = await options.executeRequest(parsed.value, config);
      const response: PolicyExecuteResponse = {
        decision: outcome.decision,
        operation: parsed.value.operation,
        message: outcome.reason,
        ...(outcome.result !== undefined ? { result: outcome.result } : {}),
      };

      await writePolicyAuditEvent(config.auditDir, {
        ts: new Date().toISOString(),
        operation: parsed.value.operation,
        decision: outcome.decision,
        reason: outcome.reason,
        actor: parsed.value.actor,
        forwarded: outcome.forwarded,
        ...(outcome.resultOk !== undefined ? { resultOk: outcome.resultOk } : {}),
      });

      writeJson(res, 200, response);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      writeJson(res, 500, { ok: false, error: message });
    }
  });
}

async function main() {
  const configPath = process.env.POLICY_BROKER_CONFIG_PATH;
  if (!configPath) {
    throw new Error("POLICY_BROKER_CONFIG_PATH is required");
  }

  const host = process.env.POLICY_BROKER_HOST?.trim() || DEFAULT_HOST;
  const port = Number.parseInt(process.env.POLICY_BROKER_PORT ?? "", 10);
  const bindPort = Number.isFinite(port) ? port : DEFAULT_PORT;
  const domainServiceBaseUrl = process.env.SHOPIFY_DOMAIN_SERVICE_URL?.trim() || DEFAULT_DOMAIN_SERVICE_URL;
  const workflowServiceBaseUrl = process.env.WORKFLOW_SERVICE_URL?.trim() || DEFAULT_WORKFLOW_SERVICE_URL;

  const server = createPolicyBrokerServer({
    loadConfig: () => loadPolicyBrokerConfig(configPath),
    executeRequest: (request, config) =>
      executePolicyRequest(request, config, { domainServiceBaseUrl, workflowServiceBaseUrl }),
  });

  server.listen(bindPort, host, () => {
    console.log(`policy-broker listening on http://${host}:${bindPort}`);
  });
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    process.exitCode = 1;
  });
}
