import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { createPolicyBrokerServer, type PolicyBrokerConfig } from "./http-server.js";

async function listen(server: ReturnType<typeof createPolicyBrokerServer>) {
  await new Promise<void>((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => resolve());
    server.on("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("server did not bind to a TCP port");
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

describe("policy broker HTTP server", () => {
  const closers: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (closers.length > 0) {
      const close = closers.pop();
      if (close) {
        await close();
      }
    }
  });

  it("allows shopify.status and writes an audit event", async () => {
    const auditDir = await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-"));
    const config: PolicyBrokerConfig = {
      auditDir,
      operations: {
        "shopify.status": {
          decision: "allow",
          reason: "Allow read-only status path",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow read-only status path",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "status text",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.status",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: {},
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.status",
      message: "Allow read-only status path",
      result: {
        ok: true,
        text: "status text",
      },
    });

    const auditPath = path.join(auditDir, `policy-${new Date().toISOString().slice(0, 10)}.jsonl`);
    const auditContents = await readFile(auditPath, "utf8");
    expect(auditContents).toContain('"decision":"allow"');
    expect(auditContents).toContain('"operation":"shopify.status"');
  });

  it("allows shopify.products and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.products": {
          decision: "allow",
          reason: "Allow owner product reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner product reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Products as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Active — $45.00 — 2 variants",
          products: [
            {
              title: "Green Hoodie",
              status: "ACTIVE",
              productType: "Apparel",
              vendor: "Snowdevil",
              variantCount: 2,
              priceText: "$45.00",
              updatedAt: "2026-04-01T00:00:00.000Z",
            },
          ],
          hasMore: false,
          asOf: "2026-04-01T00:00:00.000Z",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.products",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { first: 5, query: "title:hoodie" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.products",
      message: "Allow owner product reads",
      result: {
        ok: true,
        text: "Products as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Active — $45.00 — 2 variants",
        products: [
          {
            title: "Green Hoodie",
            status: "ACTIVE",
            productType: "Apparel",
            vendor: "Snowdevil",
            variantCount: 2,
            priceText: "$45.00",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      },
    });
  });

  it("allows shopify.inventory and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.inventory": {
          decision: "allow",
          reason: "Allow owner inventory reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner inventory reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Inventory watch as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Small — Low stock — 3 on hand",
          items: [
            {
              productTitle: "Green Hoodie",
              variantTitle: "Small",
              onHand: 3,
              state: "low_stock",
              updatedAt: "2026-04-01T00:00:00.000Z",
            },
          ],
          hasMore: false,
          asOf: "2026-04-01T00:00:00.000Z",
          mode: "watch",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.inventory",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { first: 5, query: "title:hoodie" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.inventory",
      message: "Allow owner inventory reads",
      result: {
        ok: true,
        text: "Inventory watch as of 2026-04-01T00:00:00.000Z\n\n1. Green Hoodie — Small — Low stock — 3 on hand",
        items: [
          {
            productTitle: "Green Hoodie",
            variantTitle: "Small",
            onHand: 3,
            state: "low_stock",
            updatedAt: "2026-04-01T00:00:00.000Z",
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
        mode: "watch",
      },
    });
  });

  it("allows shopify.search and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.search": {
          decision: "allow",
          reason: "Allow owner cross-resource search",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner cross-resource search",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: 'Store search for "AgentPi" as of 2026-04-01T00:00:00.000Z\n\nProducts:\n- AgentPi Max — Active — $349.00',
          query: "AgentPi",
          searched: ["products", "orders", "inventory"],
          products: [{ title: "AgentPi Max", status: "ACTIVE", priceText: "$349.00" }],
          orders: [],
          inventory: [],
          asOf: "2026-04-01T00:00:00.000Z",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.search",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { query: "AgentPi", first: 3, resources: ["products", "orders", "inventory"] },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.search",
      message: "Allow owner cross-resource search",
      result: {
        ok: true,
        text: 'Store search for "AgentPi" as of 2026-04-01T00:00:00.000Z\n\nProducts:\n- AgentPi Max — Active — $349.00',
        query: "AgentPi",
        searched: ["products", "orders", "inventory"],
        products: [{ title: "AgentPi Max", status: "ACTIVE", priceText: "$349.00" }],
        orders: [],
        inventory: [],
        asOf: "2026-04-01T00:00:00.000Z",
      },
    });
  });

  it("allows shopify.metrics and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.metrics": {
          decision: "allow",
          reason: "Allow owner metrics reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner metrics reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Metrics as of 2026-04-01T00:00:00.000Z",
          mode: "sales",
          asOf: "2026-04-01T00:00:00.000Z",
          latestDate: "2026-04-01",
          windowDays: 7,
          compareDays: 7,
          current: {
            startDate: "2026-03-26",
            endDate: "2026-04-01",
            revenueAmount: 1200,
            orders: 8,
            aovAmount: 150,
            currencyCode: "USD",
          },
          prior: {
            startDate: "2026-03-19",
            endDate: "2026-03-25",
            revenueAmount: 800,
            orders: 6,
            aovAmount: 133.33,
            currencyCode: "USD",
          },
          topProducts: [
            {
              productId: "gid://shopify/Product/1",
              title: "AgentPi Starter",
              unitsSold: 4,
              revenueAmount: 596,
              currencyCode: "USD",
            },
          ],
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.metrics",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { mode: "sales", windowDays: 7, compareDays: 7, topN: 3 },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.metrics",
      message: "Allow owner metrics reads",
      result: {
        ok: true,
        text: "Metrics as of 2026-04-01T00:00:00.000Z",
        mode: "sales",
        asOf: "2026-04-01T00:00:00.000Z",
        latestDate: "2026-04-01",
        windowDays: 7,
        compareDays: 7,
        current: {
          startDate: "2026-03-26",
          endDate: "2026-04-01",
          revenueAmount: 1200,
          orders: 8,
          aovAmount: 150,
          currencyCode: "USD",
        },
        prior: {
          startDate: "2026-03-19",
          endDate: "2026-03-25",
          revenueAmount: 800,
          orders: 6,
          aovAmount: 133.33,
          currencyCode: "USD",
        },
        topProducts: [
          {
            productId: "gid://shopify/Product/1",
            title: "AgentPi Starter",
            unitsSold: 4,
            revenueAmount: 596,
            currencyCode: "USD",
          },
        ],
      },
    });
  });

  it("allows shopify.attention and returns the rendered issue queue", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.attention": {
          decision: "allow",
          reason: "Allow owner operator attention reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner operator attention reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Store needs attention today.\n\nAttention Now:\n- [Critical] 2 open orders are aging past 48h.",
          openingLine: "Store needs attention today.",
          recommendedActions: ["Review fulfillment on #1001 and #1002 first."],
          issues: [
            {
              kind: "unfulfilled_order_aging",
              severity: "critical",
              title: "2 open orders are aging past 48h.",
              evidence: "Oldest open orders: #1001 (3d old), #1002 (2d old).",
              recommendation: "Review fulfillment on #1001 and #1002 first.",
            },
          ],
          asOf: "2026-04-01T00:00:00.000Z",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.attention",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { orderAgeHours: 48 },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.attention",
      message: "Allow owner operator attention reads",
      result: {
        ok: true,
        text: "Store needs attention today.\n\nAttention Now:\n- [Critical] 2 open orders are aging past 48h.",
        openingLine: "Store needs attention today.",
        recommendedActions: ["Review fulfillment on #1001 and #1002 first."],
        issues: [
          {
            kind: "unfulfilled_order_aging",
            severity: "critical",
            title: "2 open orders are aging past 48h.",
            evidence: "Oldest open orders: #1001 (3d old), #1002 (2d old).",
            recommendation: "Review fulfillment on #1001 and #1002 first.",
          },
        ],
        asOf: "2026-04-01T00:00:00.000Z",
      },
    });
  });

  it("allows shopify.briefContext and returns the latest brief context", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.briefContext": {
          decision: "allow",
          reason: "Allow owner brief continuity reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner brief continuity reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Latest brief context from 2026-04-01\n\nStore needs attention today.",
          generatedAt: "2026-04-01T00:00:00.000Z",
          openingLine: "Store needs attention today.",
          issueCount: 1,
          topIssueTitle: "2 open orders are aging past 48h.",
          issues: [
            {
              kind: "unfulfilled_order_aging",
              severity: "critical",
              title: "2 open orders are aging past 48h.",
              evidence: "Oldest open orders: #1001 (3d old), #1002 (2d old).",
              recommendation: "Review fulfillment on #1001 and #1002 first.",
            },
          ],
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.briefContext",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: {},
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.briefContext",
      message: "Allow owner brief continuity reads",
      result: {
        ok: true,
        text: "Latest brief context from 2026-04-01\n\nStore needs attention today.",
        generatedAt: "2026-04-01T00:00:00.000Z",
        openingLine: "Store needs attention today.",
        issueCount: 1,
        topIssueTitle: "2 open orders are aging past 48h.",
        issues: [
          {
            kind: "unfulfilled_order_aging",
            severity: "critical",
            title: "2 open orders are aging past 48h.",
            evidence: "Oldest open orders: #1001 (3d old), #1002 (2d old).",
            recommendation: "Review fulfillment on #1001 and #1002 first.",
          },
        ],
      },
    });
  });

  it("allows shopify.changes and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.changes": {
          decision: "allow",
          reason: "Allow owner change tracking reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner change tracking reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Changes as of 2026-04-02T00:00:00.000Z",
          focus: "overview",
          asOf: "2026-04-02T00:00:00.000Z",
          currentDate: "2026-04-02",
          previousDate: "2026-04-01",
          revenueDeltaAmount: 50,
          ordersDelta: 1,
          lowStockDelta: -1,
          outOfStockDelta: 0,
          newIssueTitles: ["1 watched variant is out of stock."],
          resolvedIssueTitles: [],
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.changes",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { focus: "overview" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.changes",
      message: "Allow owner change tracking reads",
      result: {
        ok: true,
        text: "Changes as of 2026-04-02T00:00:00.000Z",
        focus: "overview",
        asOf: "2026-04-02T00:00:00.000Z",
        currentDate: "2026-04-02",
        previousDate: "2026-04-01",
        revenueDeltaAmount: 50,
        ordersDelta: 1,
        lowStockDelta: -1,
        outOfStockDelta: 0,
        newIssueTitles: ["1 watched variant is out of stock."],
        resolvedIssueTitles: [],
      },
    });
  });

  it("allows shopify.get and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.get": {
          decision: "allow",
          reason: "Allow owner detail reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner detail reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Order #1001 as of 2026-04-02T00:00:00.000Z",
          query: "#1001",
          requestedResource: "order",
          resolvedResource: "order",
          asOf: "2026-04-02T00:00:00.000Z",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.get",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { query: "#1001", resource: "order", first: 3 },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.get",
      message: "Allow owner detail reads",
      result: {
        ok: true,
        text: "Order #1001 as of 2026-04-02T00:00:00.000Z",
        query: "#1001",
        requestedResource: "order",
        resolvedResource: "order",
        asOf: "2026-04-02T00:00:00.000Z",
      },
    });
  });

  it("allows shopify.orders and returns the rendered text", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.orders": {
          decision: "allow",
          reason: "Allow owner order reads",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "allow",
        reason: "Allow owner order reads",
        forwarded: true,
        resultOk: true,
        result: {
          ok: true,
          text: "Orders as of 2026-04-01T00:00:00.000Z\n\n1. #1001 — $45.00 — Unfulfilled — 2 items — customer Ava",
          orders: [
            {
              name: "#1001",
              createdAt: "2026-04-01T00:00:00.000Z",
              totalPriceText: "$45.00",
              customerFirstName: "Ava",
              fulfillmentStatus: "UNFULFILLED",
              lineItemCount: 2,
              lineItems: ["Green Hoodie (Small) x1", "Daily Greens x1"],
            },
          ],
          hasMore: false,
          asOf: "2026-04-01T00:00:00.000Z",
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.orders",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { first: 5, status: "open", query: "name:#1001" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "allow",
      operation: "shopify.orders",
      message: "Allow owner order reads",
      result: {
        ok: true,
        text: "Orders as of 2026-04-01T00:00:00.000Z\n\n1. #1001 — $45.00 — Unfulfilled — 2 items — customer Ava",
        orders: [
          {
            name: "#1001",
            createdAt: "2026-04-01T00:00:00.000Z",
            totalPriceText: "$45.00",
            customerFirstName: "Ava",
            fulfillmentStatus: "UNFULFILLED",
            lineItemCount: 2,
            lineItems: ["Green Hoodie (Small) x1", "Daily Greens x1"],
          },
        ],
        hasMore: false,
        asOf: "2026-04-01T00:00:00.000Z",
      },
    });
  });

  it("returns pending for a gated write path", async () => {
    const config: PolicyBrokerConfig = {
      auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
      operations: {
        "shopify.syncNow": {
          decision: "pending",
          reason: "Manual refresh requires workflow mediation",
          allowedChannels: ["telegram"],
          allowedSubjects: ["owner"],
        },
      },
    };

    const server = createPolicyBrokerServer({
      loadConfig: async () => config,
      executeRequest: async () => ({
        decision: "pending",
        reason: "Manual refresh accepted and handed to the durable workflow",
        forwarded: true,
        resultOk: true,
        result: {
          accepted: true,
          workflowId: "owner-refresh-and-brief:test",
          runId: "run-1",
          progress: {
            workflowId: "owner-refresh-and-brief:test",
            runId: "run-1",
            status: "running",
            stage: "queued",
            message: "Owner refresh accepted and queued.",
            startedAt: "2026-03-31T03:10:00.000Z",
            updatedAt: "2026-03-31T03:10:00.000Z",
          },
        },
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "shopify.syncNow",
        actor: { runtime: "hermes", channel: "telegram", subject: "owner" },
        input: { triggeredBy: "manual" },
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      decision: "pending",
      operation: "shopify.syncNow",
      message: "Manual refresh accepted and handed to the durable workflow",
      result: {
        accepted: true,
        workflowId: "owner-refresh-and-brief:test",
        runId: "run-1",
        progress: {
          workflowId: "owner-refresh-and-brief:test",
          runId: "run-1",
          status: "running",
          stage: "queued",
          message: "Owner refresh accepted and queued.",
          startedAt: "2026-03-31T03:10:00.000Z",
          updatedAt: "2026-03-31T03:10:00.000Z",
        },
      },
    });
  });

  it("rejects an invalid request body", async () => {
    const server = createPolicyBrokerServer({
      loadConfig: async () => ({
        auditDir: await mkdtemp(path.join(os.tmpdir(), "policy-broker-audit-")),
        operations: {},
      }),
      executeRequest: async () => ({
        decision: "deny",
        reason: "not reached",
        forwarded: false,
      }),
    });
    const handle = await listen(server);
    closers.push(handle.close);

    const response = await fetch(`${handle.baseUrl}/v1/policy/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actor: {} }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "operation is required",
    });
  });
});
