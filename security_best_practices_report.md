# Security Best Practices Report

Date: 2026-03-05
Scope: `extensions/shopify-assistant/` TypeScript plugin code

## Executive Summary

I found 4 security issues:

- 2 High severity
- 1 Medium severity
- 1 Low severity

The highest-risk issues are:

1. Webhook requests are not bound to the configured store domain, which can allow cross-store event confusion and destructive actions (`app/uninstalled`) to run for the wrong tenant.
2. `storeDomain` validation is too weak and can permit malformed host strings, creating a credential exfiltration/SSRF path for the Shopify Admin API token.

---

## High Severity

### SBP-001: Missing webhook shop-domain binding check enables cross-tenant event confusion

- Severity: High
- Rule: Validate trusted webhook identity and tenant boundary
- Location:
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\webhook.ts:126`
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\webhook.ts:130`
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\webhook.ts:218`

Evidence:

```ts
const shopDomain = getHeader(req.headers, "x-shopify-shop-domain");
...
if (!topic || !shopDomain) {
  res.statusCode = 400;
  res.end("Missing required Shopify headers");
  return true;
}
...
if (normalizedTopic === "app/uninstalled") {
  await handleUninstall(storeKey, logger);
}
```

Impact: A validly signed webhook for another store (or a misrouted webhook) can still trigger processing for the configured tenant, including uninstall cleanup.

Fix:

- After HMAC verification, enforce `shopDomain` equality with configured `storeDomain` (case-insensitive exact match).
- Reject mismatches with `401`/`403` and log as suspicious.

Mitigation (if immediate fix is delayed):

- Restrict webhook ingress at edge (IP allowlist + path isolation).
- Use distinct callback endpoints per store where possible.

False-positive notes:

- If infrastructure guarantees single-tenant callback isolation, exploitability is lower, but app-level domain binding is still recommended defense-in-depth.

---

### SBP-002: Weak `storeDomain` validation allows malformed host injection and token exfiltration risk

- Severity: High
- Rule: Strict input validation for outbound request destinations (SSRF prevention)
- Location:
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\index.ts:135`
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\sync.ts:87`
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\query.ts:75`
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\client.ts:106`

Evidence:

```ts
if (!c.storeDomain.endsWith(".myshopify.com")) {
  return { ok: false, error: "storeDomain must end with .myshopify.com" };
}
...
const baseUrl = `https://${storeDomain}/admin/api/${adminApiVersion}/graphql.json`;
```

Impact: Malformed values like path-containing host strings can bypass suffix checks and redirect authenticated requests (with `X-Shopify-Access-Token`) to unintended hosts.

Fix:

- Replace suffix-only checks with strict host validation, e.g. `^[a-z0-9][a-z0-9-]*\.myshopify\.com$` (lowercased, trimmed).
- Parse with `new URL()` and validate `hostname` exactly; reject any value containing `/`, `\`, `@`, `?`, `#`, or `:`.

Mitigation:

- On startup, resolve and display normalized host used for API calls.
- Alert on any config value that differs from canonical `*.myshopify.com`.

False-positive notes:

- If config is always manually curated and immutable, risk is reduced; still a high-impact hardening gap.

---

## Medium Severity

### SBP-003: SecretRef `exec` source permits arbitrary shell execution from config

- Severity: Medium
- Rule: Avoid command execution from data/config unless strongly constrained
- Location:
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\secrets.ts:131`
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\openclaw.plugin.json:26`

Evidence:

```ts
const { stdout, stderr } = await exec(id, {
  timeout: 10_000,
  windowsHide: true,
  maxBuffer: 10 * 1024 * 1024,
});
```

Impact: Any party that can alter plugin config can execute arbitrary OS commands as the gateway user.

Fix:

- Disable `exec` source by default in schema and runtime.
- If retained, enforce an allowlist of fixed commands/paths and arguments (no free-form shell string).

Mitigation:

- Restrict write access to OpenClaw config and secret refs.
- Monitor/audit use of `source: "exec"` and alert on changes.

False-positive notes:

- If `exec` is an intentional operator-only feature, this is still a privileged-RCE tradeoff that should be explicitly documented and gated.

---

## Low Severity

### SBP-004: Webhook error path reflects raw internal error messages to clients

- Severity: Low
- Rule: Avoid leaking internal error detail in HTTP responses
- Location:
  - `D:\Projects\openclaw_assistant_business\extensions\shopify-assistant\src\webhook.ts:154`

Evidence:

```ts
res.statusCode = 400;
res.end(error instanceof Error ? error.message : String(error));
```

Impact: Attackers can collect parser/runtime details that aid reconnaissance and tuning of abuse payloads.

Fix:

- Return generic error text to client and log sanitized internals server-side.

Mitigation:

- Ensure ingress/gateway logs do not expose full request payloads alongside these errors.

False-positive notes:

- If route is fully private and shielded from internet exposure, external exploitability is lower.

---

## Recommended Remediation Order

1. SBP-001 (tenant-binding check for webhooks)
2. SBP-002 (strict domain validation)
3. SBP-003 (disable or constrain `exec` secret source)
4. SBP-004 (generic webhook error responses)
