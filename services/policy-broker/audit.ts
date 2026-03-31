import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

import type { PolicyActor, PolicyDecision } from "../../shared/contracts/policy-broker.js";

export type PolicyAuditEvent = {
  ts: string;
  operation: string;
  decision: PolicyDecision;
  reason: string;
  actor: PolicyActor;
  forwarded: boolean;
  resultOk?: boolean;
};

export async function writePolicyAuditEvent(auditDir: string, event: PolicyAuditEvent): Promise<void> {
  const dateKey = event.ts.slice(0, 10);
  const filePath = path.join(auditDir, `policy-${dateKey}.jsonl`);
  await mkdir(auditDir, { recursive: true, mode: 0o700 });
  await appendFile(filePath, `${JSON.stringify(event)}\n`, { encoding: "utf8" });
}
