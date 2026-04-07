import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";

import { describe, expect, it } from "vitest";

import {
  followupList,
  followupResolve,
  followupUpsert,
  parseOpenLoopsContent,
  renderOpenLoopsContent,
} from "./followup-tools.js";
import { renderManagedUserContent } from "./memory-tools.js";

describe("followup tools", () => {
  it("lists durable open loops with follow-up preference context", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "followup-list-"));
    await fs.writeFile(
      path.join(workspaceDir, "USER.md"),
      renderManagedUserContent({
        bookkeeping: [],
        followups: [
          {
            statement: "Start with likely forgotten follow-ups before the rest of the status summary.",
            source: "explicit",
            updatedAt: "2026-04-06T08:00:00.000Z",
          },
        ],
        supplier: [],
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
            id: "supplier-1",
            title: "Follow up with primary supplier about delayed replenishment.",
            focus: "supplier",
            status: "open",
            dueDate: "2026-04-08",
            source: "email",
            updatedAt: "2026-04-06T10:00:00.000Z",
          },
          {
            id: "ops-1",
            title: "Review weekly operator priorities.",
            focus: "operations",
            status: "open",
            updatedAt: "2026-03-20T10:00:00.000Z",
          },
        ],
      }),
      "utf-8",
    );

    const result = await followupList(
      { dueWithinDays: 7 },
      undefined,
      { env: { OPENCLAW_WORKSPACE_DIR: workspaceDir } as NodeJS.ProcessEnv, now: new Date("2026-04-06T12:00:00.000Z") },
    );

    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.followupList",
    });
    expect(result.content[0]?.text).toContain("Confirmed owner follow-up preference");
    expect(result.content[0]?.text).toContain("Follow up with primary supplier");
    expect(result.content[0]?.text).toContain("Review weekly operator priorities.");
  });

  it("saves and resolves durable follow-up items", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "followup-save-"));
    const env = { OPENCLAW_WORKSPACE_DIR: workspaceDir } as NodeJS.ProcessEnv;

    const saveResult = await followupUpsert(
      {
        title: "Check competitor pricing note for Friday review.",
        focus: "strategy",
        dueDate: "2026-04-10",
        source: "owner-chat",
      },
      undefined,
      { env, now: new Date("2026-04-06T08:30:00.000Z") },
    );

    expect(saveResult.details).toMatchObject({
      ok: true,
      operation: "operator.followupUpsert",
    });
    const id = (saveResult.details as { item: { id: string } }).item.id;

    const resolveResult = await followupResolve(
      { id, resolutionNote: "Handled during Friday review." },
      undefined,
      { env, now: new Date("2026-04-10T12:00:00.000Z") },
    );

    expect(resolveResult.details).toMatchObject({
      ok: true,
      operation: "operator.followupResolve",
    });

    const parsed = parseOpenLoopsContent(await fs.readFile(path.join(workspaceDir, "OPEN_LOOPS.md"), "utf-8"));
    expect(parsed.items[0]?.status).toBe("resolved");
    expect(parsed.items[0]?.resolutionNote).toContain("Handled during Friday review.");
  });

  it("rejects invalid due dates on follow-up save", async () => {
    const result = await followupUpsert({ title: "Bad", dueDate: "04-10-2026" });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.followupUpsert",
      error: "invalid dueDate",
    });
  });
});
