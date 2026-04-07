import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";

import { describe, expect, it, vi } from "vitest";

import {
  reviewArtifactSearch,
  reviewDocumentRead,
  reviewPacketPrep,
  reviewSheetRead,
} from "./review-tools.js";
import { renderManagedUserContent } from "./memory-tools.js";

describe("review packet tools", () => {
  const baseEnv: NodeJS.ProcessEnv = {
    GOOGLE_WORKSPACE_CLI_CREDENTIALS_FILE: "/srv/tenant/.config/gws/credentials.json",
    OPENCLAW_GWS_BIN_DIR: "/opt/openclaw_assistant_business/runtime/openclaw/bin",
  };

  it("requires a focus or query for review artifact search", async () => {
    const result = await reviewArtifactSearch({}, undefined, { env: baseEnv });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.reviewArtifactSearch",
      error: "focus or query is required",
    });
  });

  it("requires a file id for review document reads", async () => {
    const result = await reviewDocumentRead({ id: "" }, undefined, { env: baseEnv });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.reviewDocumentRead",
      error: "id is required",
    });
  });

  it("requires a file id for review sheet reads", async () => {
    const result = await reviewSheetRead({ id: "" }, undefined, { env: baseEnv });
    expect(result.details).toMatchObject({
      ok: false,
      operation: "operator.reviewSheetRead",
      error: "id is required",
    });
  });

  it("runs the review packet prep through the workspace wrappers and finance lane", async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), "review-tools-"));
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
      path.join(workspaceDir, "memory", "session", "recent-1.md"),
      "bookkeeping review payout review what should i have in front of me",
      "utf-8",
    );
    await fs.writeFile(
      path.join(workspaceDir, "memory", "session", "recent-2.md"),
      "prepare my bookkeeping review what follow-ups am i probably forgetting again",
      "utf-8",
    );

    const env = {
      ...baseEnv,
      OPENCLAW_WORKSPACE_DIR: workspaceDir,
    };
    const runner = vi
      .fn()
      .mockResolvedValueOnce({
        stdout: JSON.stringify({
          items: [
            {
              id: "doc-1",
              name: "Bookkeeper Notes",
              mimeType: "application/vnd.google-apps.document",
              kind: "document",
              modifiedTime: "2026-04-06T02:00:00.000Z",
              webViewLink: "https://docs.google.com/document/d/doc-1",
            },
            {
              id: "sheet-1",
              name: "Payout Review",
              mimeType: "application/vnd.google-apps.spreadsheet",
              kind: "spreadsheet",
              modifiedTime: "2026-04-05T20:00:00.000Z",
              webViewLink: "https://docs.google.com/spreadsheets/d/sheet-1",
            },
          ],
        }),
        stderr: "",
      })
      .mockResolvedValueOnce({
        stdout: JSON.stringify({
          id: "doc-1",
          name: "Bookkeeper Notes",
          mimeType: "application/vnd.google-apps.document",
          previewText: "Refunds and payout timing still need reconciliation.",
          webViewLink: "https://docs.google.com/document/d/doc-1",
        }),
        stderr: "",
      })
      .mockResolvedValueOnce({
        stdout: JSON.stringify({
          id: "sheet-1",
          name: "Payout Review",
          range: "Sheet1!A1:H12",
          rows: [
            ["Date", "Net", "Status"],
            ["2026-04-05", "120.00", "Pending"],
          ],
          webViewLink: "https://docs.google.com/spreadsheets/d/sheet-1",
        }),
        stderr: "",
      });

    const financePrepImpl = vi.fn().mockResolvedValue({
      content: [{ type: "text", text: "finance prep" }],
      details: {
        ok: true,
        operation: "operator.financePrep",
        report: {
          openingLine: "Finance review needs a quick prep pass.",
          overviewLine: "1 finance-related follow-up stands out.",
          snapshotLine: "",
          refundLine: "",
          paymentFollowups: [],
          reviewPacket: ["Bring the refund summary."],
          unknowns: ["External accounting-ledger state is not connected yet."],
          warnings: [],
          asOfText: "2026-04-06 02:30",
        },
      },
    });

    const result = await reviewPacketPrep(
      { focus: "bookkeeping", maxFiles: 5 },
      { pluginConfig: { storeDomain: "test.myshopify.com", adminApiToken: { source: "env", id: "TOKEN" }, timezone: "America/Toronto" } },
      {
        env,
        runner,
        financePrepImpl,
      },
    );

    expect(runner).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/oc-gws-drive-search$/),
      ["--max", "5", "--focus", "bookkeeping"],
      expect.objectContaining({ env }),
    );
    expect(runner).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/oc-gws-doc-read$/),
      ["--id", "doc-1", "--chars", "3000"],
      expect.objectContaining({ env }),
    );
    expect(runner).toHaveBeenNthCalledWith(
      3,
      expect.stringMatching(/oc-gws-sheet-read$/),
      ["--id", "sheet-1", "--rows", "12"],
      expect.objectContaining({ env }),
    );
    expect(financePrepImpl).toHaveBeenCalled();
    expect(result.details).toMatchObject({
      ok: true,
      operation: "operator.reviewPacketPrep",
    });
    expect(result.content[0]?.text).toContain("Bookkeeper review packet");
    expect(result.content[0]?.text).toContain("Confirmed owner preferences");
    expect(result.content[0]?.text).toContain("Always start with outstanding bookkeeping issues first.");
    expect(result.content[0]?.text).toContain("Observed repeated pattern to confirm");
    expect(result.content[0]?.text).toContain("Bookkeeper Notes");
    expect(result.content[0]?.text).toContain("Payout Review");
    expect(result.content[0]?.text).toContain("Bring the refund summary.");
  });
});
