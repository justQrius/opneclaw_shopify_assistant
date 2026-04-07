import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";

import { describe, expect, it } from "vitest";

import {
  parseManagedUserContent,
  preferenceConfirm,
  preferenceContext,
  renderManagedUserContent,
} from "./memory-tools.js";

describe("memory tools", () => {
  it("returns confirmed preferences and observed patterns from workspace memory", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "memory-tools-"));
    await fs.writeFile(
      path.join(workspaceDir, "USER.md"),
      renderManagedUserContent({
        bookkeeping: [
          {
            statement: "Always start with outstanding bookkeeping issues first.",
            source: "explicit",
            updatedAt: "2026-04-06T08:00:00.000Z",
          },
        ],
        followups: [],
        supplier: [],
        general: [],
        rejectedPatterns: {
          bookkeeping: [],
          followups: [],
          supplier: [],
          general: [],
        },
      }),
      "utf-8",
    );
    await fs.mkdir(path.join(workspaceDir, "memory", "session"), { recursive: true });
    await fs.writeFile(
      path.join(workspaceDir, "memory", "session", "s1.md"),
      "bookkeeping review what should i have in front of me for bookkeeping review this time",
      "utf-8",
    );
    await fs.writeFile(
      path.join(workspaceDir, "memory", "session", "s2.md"),
      "prepare my bookkeeping review and what follow-ups am i probably forgetting again",
      "utf-8",
    );

    const result = await preferenceContext(
      { focus: "bookkeeping" },
      undefined,
      { env: { OPENCLAW_WORKSPACE_DIR: workspaceDir } as NodeJS.ProcessEnv },
    );

    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.preferenceContext",
    });
    expect(result.content[0]?.text).toContain("Always start with outstanding bookkeeping issues first.");
    expect(result.content[0]?.text).toContain("Observed repeated patterns to confirm:");
  });

  it("persists confirmed patterns into the managed user file", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "memory-confirm-"));
    const env = { OPENCLAW_WORKSPACE_DIR: workspaceDir } as NodeJS.ProcessEnv;

    const result = await preferenceConfirm(
      {
        focus: "followups",
        statement: "You often want a direct reminder of likely forgotten follow-ups rather than only a status summary.",
        kind: "pattern",
        action: "confirm",
      },
      undefined,
      { env, now: new Date("2026-04-06T08:30:00.000Z") },
    );

    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.preferenceConfirm",
      action: "confirm",
      kind: "pattern",
    });

    const userContent = await fs.readFile(path.join(workspaceDir, "USER.md"), "utf-8");
    const parsed = parseManagedUserContent(userContent);
    expect(parsed.followups[0]?.statement).toContain("forgotten follow-ups");
    expect(parsed.followups[0]?.source).toBe("confirmed-pattern");
  });

  it("records rejected patterns without promoting them to confirmed preferences", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "memory-reject-"));
    const env = { OPENCLAW_WORKSPACE_DIR: workspaceDir } as NodeJS.ProcessEnv;

    await preferenceConfirm(
      {
        focus: "bookkeeping",
        statement: "You usually want bookkeeping review prep centered on the packet you should bring into the conversation.",
        kind: "pattern",
        action: "reject",
      },
      undefined,
      { env, now: new Date("2026-04-06T08:35:00.000Z") },
    );

    const userContent = await fs.readFile(path.join(workspaceDir, "USER.md"), "utf-8");
    const parsed = parseManagedUserContent(userContent);
    expect(parsed.bookkeeping).toHaveLength(0);
    expect(parsed.rejectedPatterns.bookkeeping[0]?.statement).toContain("packet you should bring");
  });
});
