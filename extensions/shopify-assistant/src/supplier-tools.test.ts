import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { renderManagedUserContent } from "./memory-tools.js";
import { renderOpenLoopsContent } from "./followup-tools.js";
import { parseSuppliersContent, supplierContext, supplierUpsert } from "./supplier-tools.js";

describe("supplier tools", () => {
  const baseEnv: NodeJS.ProcessEnv = {
    GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE: "/srv/tenant/.config/gws/credentials.json",
    OPENCLAW_GWS_BIN_DIR: "/opt/openclaw_assistant_business/runtime/openclaw/bin",
  };

  it("saves supplier context and composes supplier follow-ups plus artifacts", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "supplier-tools-"));
    const env = {
      ...baseEnv,
      OPENCLAW_WORKSPACE_DIR: workspaceDir,
    };
    await fs.writeFile(
      path.join(workspaceDir, "USER.md"),
      renderManagedUserContent({
        bookkeeping: [],
        followups: [],
        supplier: [
          {
            statement: "Start supplier prep with anything blocked or overdue first.",
            source: "explicit",
            updatedAt: "2026-04-06T08:00:00.000Z",
          },
        ],
        general: [],
        rejectedPatterns: { bookkeeping: [], followups: [], supplier: [], general: [] },
      }),
      "utf-8",
    );
    await fs.writeFile(
      path.join(workspaceDir, "OPEN_LOOPS.md"),
      renderOpenLoopsContent({
        items: [
          {
            id: "sup-1",
            title: "Follow up with Acme Supply about delayed inventory ETA.",
            focus: "supplier",
            status: "open",
            dueDate: "2026-04-08",
            source: "gmail",
            updatedAt: "2026-04-06T10:00:00.000Z",
          },
        ],
      }),
      "utf-8",
    );

    const saveResult = await supplierUpsert(
      {
        name: "Acme Supply",
        contactEmail: "ops@acme.test",
        cadence: "weekly",
        note: "Track delayed replenishment closely.",
      },
      undefined,
      { env, now: new Date("2026-04-06T08:30:00.000Z") },
    );

    expect(saveResult.details).toMatchObject({
      ok: true,
      operation: "operator.supplierUpsert",
    });

    const runner = vi.fn().mockResolvedValue({
      stdout: JSON.stringify({
        items: [
          {
            id: "doc-1",
            name: "Acme Supply Notes",
            kind: "document",
            modifiedTime: "2026-04-06T11:00:00.000Z",
            webViewLink: "https://docs.google.com/document/d/doc-1",
          },
        ],
      }),
      stderr: "",
    });

    const result = await supplierContext(
      { name: "Acme", maxArtifacts: 3 },
      undefined,
      { env, runner },
    );

    expect(runner).toHaveBeenCalledWith(
      expect.stringMatching(/oc-gws-drive-search$/),
      ["--max", "3", "--focus", "supplier", "--query", "acme"],
      expect.objectContaining({ env }),
    );
    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.supplierContext",
    });
    expect(result.content[0]?.text).toContain("Confirmed supplier preference");
    expect(result.content[0]?.text).toContain("Acme Supply");
    expect(result.content[0]?.text).toContain("Follow up with Acme Supply");
    expect(result.content[0]?.text).toContain("Acme Supply Notes");
  });

  it("requires a supplier name when saving supplier context", async () => {
    const result = await supplierUpsert({ name: "" });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.supplierUpsert",
      error: "name is required",
    });
  });

  it("persists supplier records into the managed suppliers file", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "supplier-save-"));
    const env = { OPENCLAW_WORKSPACE_DIR: workspaceDir } as NodeJS.ProcessEnv;

    await supplierUpsert(
      {
        name: "Northwind Parts",
        cadence: "monthly",
        note: "Review minimum order quantity before committing.",
      },
      undefined,
      { env, now: new Date("2026-04-06T09:00:00.000Z") },
    );

    const parsed = parseSuppliersContent(await fs.readFile(path.join(workspaceDir, "SUPPLIERS.md"), "utf-8"));
    expect(parsed.suppliers[0]?.name).toBe("Northwind Parts");
    expect(parsed.suppliers[0]?.notes[0]).toContain("minimum order quantity");
  });
});
