# Shopify Personal Assistant (OpenClaw) — Self-Hosted MVP Plan

## TL;DR
> **Summary**: Implement a self-hosted, single-store Shopify assistant as an OpenClaw extension: scheduled brief + alerting + NL queries grounded in snapshots, delivered to Telegram, with a strict “suggest (text) only” MVP posture and strong security primitives (SecretRef, rate limiting, audit log, body limits).
> **Deliverables**:
> - `extensions/shopify-assistant/` OpenClaw plugin with config UI, Shopify client, snapshot store, cron jobs, Telegram UX
> - Deterministic query handlers (10 supported NL intents) with “data as-of” timestamps
> - Optional webhook receiver (HMAC verified + replay guard) for event freshness (disabled by default)
> - Unit + e2e tests using OpenClaw’s Vitest patterns
> **Effort**: Large
> **Parallel**: YES - 4 waves
> **Critical Path**: Plugin skeleton → Shopify client + snapshot store → cron brief/alerts → NL query router → tests/evidence

## Context
### Original Request
- Create a solid implementation plan for `research/shopify-personal-assistant-concept.md`, grounded in OpenClaw patterns from `Reference/openclaw/`.

### Interview Summary
- MVP operating model selected: self-hosted single-store (merchant supplies Shopify custom-app Admin API token; no OAuth install in MVP).
- Default channel: Telegram (WhatsApp optional later).

### Shopify App vs OpenClaw Extension (MVP decision)
- MVP builds the OpenClaw extension only.
- Shopify app (OAuth install + token custody + uninstall lifecycle + webhooks) is explicitly deferred to Phase 2/3 because it materially increases infra, auth, and compliance scope.
- Phase 2 trigger: if we need multi-merchant onboarding at scale, hosted token custody (no token paste), or reliable webhooks/lifecycle handling.

### Deployment Strategy (for this MVP)
- Default: deploy OpenClaw Gateway to a remote sandbox (VPS or VM) and operate it via Control UI over a secure tunnel/tailnet.
  - Rationale: avoids installing/running OpenClaw on the local workstation while keeping configuration ergonomic.
- Recommended secure posture:
  - Keep Gateway bound to loopback and access it via SSH port-forwarding (`docs/gateway/remote.md`) or Tailscale Serve (`docs/web/control-ui.md`).
  - Persist state/workspace on the sandbox host (`OPENCLAW_STATE_DIR`), and back it up.
- Supported deployment paths in the OpenClaw repo:
  - Docker (throwaway/isolated gateway): `Reference/openclaw/docs/install/docker.md` (uses `./docker-setup.sh`, Control UI on the gateway port)
  - Fly.io (persistent volume + HTTPS; includes private hardened template): `Reference/openclaw/docs/install/fly.md`
  - VPS hub + provider guides: `Reference/openclaw/docs/vps.md` (Hetzner, GCP, Oracle, exe.dev, etc.)

### Remote Sandbox Checklist (decision-complete)
- Control UI is bundled and served on the same port as the Gateway WebSocket (`docs/web/control-ui.md`);
  default URL is `http://<host>:18789/` but we **do not** expose it publicly.
- Use these Gateway settings for sandbox remote operation (loopback-only + tunnel):
  - `gateway.bind: "loopback"` and `gateway.port: 18789` (or CLI `openclaw gateway run --bind loopback --port 18789`)
  - `gateway.auth.mode: "token"` and token sourced from `OPENCLAW_GATEWAY_TOKEN`
  - Keep `gateway.controlUi.dangerouslyDisableDeviceAuth: false` (never enable outside break-glass)
- Device pairing is required for non-loopback access:
  - Approve Control UI browser device via `openclaw devices list` + `openclaw devices approve <requestId>` (`docs/web/control-ui.md`)
- If using Control UI dev server locally against remote gateway, allowlist origin:
  - `gateway.controlUi.allowedOrigins: ["http://localhost:5173"]` (`docs/web/control-ui.md`)
- Built-in safety limits exist and should remain enabled:
  - Auth brute-force limiter: `Reference/openclaw/src/gateway/auth-rate-limit.ts`
  - Control-plane write limiter (config.apply/config.patch/update.run): `Reference/openclaw/src/gateway/control-plane-rate-limit.ts`

### Sandbox Guardrails (Oracle)
- Use a dedicated sandbox boundary: separate host/account/project + separate domain + separate Shopify dev store + separate credentials.
- Put Control UI behind VPN/IAP (Tailscale/SSH tunnel preferred); avoid public exposure.
- Inject secrets via env/SecretRef; never commit `.env` or store plaintext tokens in config.
- Add a sandbox-mode denylist to block production hostnames/keys from being accepted.

### Shopify Tooling (where it fits)
- Shopify Dev MCP (`/docs/apps/build/devmcp`) is a development-time accelerator for this plan: use it to introspect schemas and validate our Admin GraphQL queries so we don’t ship hallucinated fields.
- Shopify CLI for apps (`/docs/apps/build/cli-for-apps`) is optional for this MVP (we’re not building a Shopify app install/OAuth flow). It becomes primary if/when we move to a managed app model.
- Storefront MCP (`/docs/apps/build/storefront-mcp`) and Customer accounts MCP (`/docs/apps/build/storefront-mcp/servers/customer-account`) are **not used in the owner-facing MVP extension**:
  - They target a customer-facing storefront chat agent where your backend is an MCP client and the UI is a theme extension.
  - Customer accounts MCP requires customer OAuth + protected customer data requirements; it materially changes auth/security scope.
  - We treat “MCP client inside the OpenClaw extension” as a future architecture option, not an MVP dependency.

### Metis Review (gaps addressed)
- Decision-complete scope boundaries added: exact MVP briefing metrics, exact supported NL query intents, snapshot refresh cadence, retention policy, PII minimization, and webhook optionality.

## Work Objectives
### Core Objective
Deliver an OpenClaw extension that can:
1) sync Shopify data into local snapshots,
2) produce a daily Telegram briefing + proactive alerts,
3) answer a limited set of business questions with grounded outputs,
4) never execute Shopify write actions in Phase 1.

### Deliverables
- OpenClaw extension: `Reference/openclaw/extensions/shopify-assistant/` (new)
- Config UI via plugin manifest (`openclaw.plugin.json`) with `configSchema` + `uiHints`
- Snapshot persistence under OpenClaw state dir (`~/.openclaw` or `OPENCLAW_STATE_DIR`)
- Cron jobs (isolated agent turns) for:
  - snapshot refresh (every 6h)
  - daily brief (09:00 local)
  - alert evaluation (hourly)
- Telegram interaction UX:
  - “Daily brief” message format
  - “Details” requests for specific sections
  - “Supported questions” help response
- Tests:
  - unit tests for Shopify client wrappers, snapshot transforms, query routing
  - e2e tests for cron tool integration + delivery resolution (mocked)

### Definition of Done (verifiable conditions with commands)
- `pnpm -C Reference/openclaw test:fast` passes.
- `pnpm -C Reference/openclaw test:e2e` passes.
- Running a local gateway with the extension enabled can:
  - (1) create snapshots in state dir,
  - (2) run cron job that delivers a Telegram message to a configured chat,
  - (3) answer supported NL questions with correct “data as-of” timestamp.

### Must Have
- Strict token handling: all Shopify secrets via SecretRef; redact secrets in logs and audit.
- Rate limiting + retries for Shopify API; graceful degradation on throttling/outage.
- PII minimization: MVP stores only aggregates + product identifiers; no customer email/name/address.
- Evidence artifacts produced by the executor for each task under `.sisyphus/evidence/`.

### Must NOT Have (guardrails)
- No OAuth install flow in MVP.
- No multi-tenant / multi-store within one deployment.
- No Shopify write operations in Phase 1.
- No dynamic query generation from arbitrary NL; only the 10 supported intents.
- No “live query on every question”; answer from snapshots unless user explicitly requests refresh.
- No Storefront MCP / Customer accounts MCP integration in MVP.
- No requirement to run the gateway on the local workstation.
- No Shopify OAuth app install flow in MVP.

## Verification Strategy
> ZERO HUMAN INTERVENTION — all verification is agent-executed.
- Test decision: tests-after; framework: Vitest (`Reference/openclaw/vitest.*.ts`, scripts in `Reference/openclaw/package.json`).
- QA policy: Every task includes an agent-executed happy + failure scenario with evidence.
- Evidence location: `.sisyphus/evidence/task-{N}-{slug}.{ext}` (logs, screenshots, JSON exports).

## Execution Strategy
### Parallel Execution Waves
Wave 1: extension skeleton + config UI + storage primitives + Shopify client wrapper
Wave 2: snapshot schema + refresh pipeline + cron jobs + Telegram message formatter
Wave 3: NL query router (10 intents) + alert rules engine + audit logging
Wave 4: optional webhook receiver + hardening + full test/e2e coverage + docs polish

### Dependency Matrix (full, all tasks)
- Wave 1 tasks block everything else.
- Wave 2 depends on Wave 1.
- Wave 3 depends on Wave 2.
- Wave 4 depends on Wave 2 (webhook) and Wave 3 (hardening/tests).

### Agent Dispatch Summary
- Wave 1: 6 tasks (quick + unspecified-low)
- Wave 2: 6 tasks (unspecified-high)
- Wave 3: 6 tasks (unspecified-high)
- Wave 4: 6 tasks (deep + unspecified-high)

## TODOs
> Implementation + Test = ONE task.
> EVERY task MUST have: Agent Profile + Parallelization + QA Scenarios.

- [x] 1. Create `shopify-assistant` Extension Skeleton

  **What to do**:
  - Create new extension folder `Reference/openclaw/extensions/shopify-assistant/`.
  - Add `package.json` for the extension (follow the pattern in `Reference/openclaw/extensions/voice-call/package.json`).
  - Add `openclaw.plugin.json` with plugin id `shopify-assistant` and minimal `configSchema` placeholder.
  - Add `index.ts` that registers at least one trivial tool (e.g., `shopify.ping`) so the plugin loader path is exercised.
  - Ensure the extension builds/loads in the OpenClaw workspace.

  **Must NOT do**:
  - Don’t add OAuth install flow.
  - Don’t hardcode secrets.

  **Recommended Agent Profile**:
  - Category: `quick` — Reason: straightforward scaffold following existing extension patterns
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 7-24 | Blocked By: none

  **References**:
  - Pattern: `Reference/openclaw/extensions/voice-call/openclaw.plugin.json` — manifest structure
  - Pattern: `Reference/openclaw/extensions/voice-call/package.json` — extension package metadata + runtime deps
  - Pattern: `Reference/openclaw/extensions/voice-call/index.ts` — plugin entrypoint registration
  - Pattern: `Reference/openclaw/src/plugins/voice-call.plugin.test.ts` — unit test pattern for plugin registration + tool calls
  - Loader: `Reference/openclaw/src/plugins/loader.ts` — how manifests are discovered/loaded

  **Acceptance Criteria**:
  - [ ] `pnpm -C Reference/openclaw test:fast` passes

  **QA Scenarios**:
  ```
  Scenario: Plugin registers gateway methods/tools in unit test
    Tool: Bash
    Steps:
      1) Add a unit test `Reference/openclaw/src/plugins/shopify-assistant.plugin.test.ts` following `voice-call.plugin.test.ts`
      2) Run: pnpm -C Reference/openclaw test:fast
    Expected: test asserts at least one tool registered and calling `shopify.ping` returns “pong”
    Evidence: .sisyphus/evidence/task-1-plugin-load.txt

  Scenario: Misconfigured plugin manifest fails safely
    Tool: Bash
    Steps:
      1) Add a unit test that loads/parses `openclaw.plugin.json` and asserts schema validation fails when `id` missing
      2) Run: pnpm -C Reference/openclaw test:fast
    Expected: test fails with clear validation error; no process crash
    Evidence: .sisyphus/evidence/task-1-plugin-bad-manifest.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): scaffold OpenClaw extension` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 2. Define Plugin Config Schema + Control UI Hints

  **What to do**:
  - Expand `openclaw.plugin.json` with a decision-complete `configSchema` and `uiHints` so Control UI renders onboarding.
  - Add a runtime `validateConfig()` helper (in extension code) that enforces:
    - `storeDomain` ends with `.myshopify.com` (or is a valid hostname)
    - `timezone` is a valid IANA timezone (`Intl.DateTimeFormat(undefined, { timeZone }).format()` does not throw)
    - `brief.atLocalTime` matches `/^\d{2}:\d{2}$/` and hours/minutes are in range
    - `refresh.everyHours` is within [1, 24]
  - Config fields (Phase 1):
    - `storeDomain` (string, required; e.g. `example.myshopify.com`)
    - `adminApiVersion` (string, default `2026-01`)
    - `adminApiToken` (SecretRef object, required): `{ source: "env"|"file"|"exec", provider: string, id: string }` (see `Reference/openclaw/src/config/types.secrets.ts`)
    - `telegram.to` (string, required; chat id)
    - `timezone` (string, required; IANA TZ)
    - `refresh.everyHours` (number, default 6)
    - `brief.atLocalTime` (string `HH:MM`, default `09:00`)
    - `alerts.enabled` (boolean, default true)
    - `alerts.lowStockThreshold` (number, default 5)
  - Mark secret fields as sensitive via `uiHints`.

  **Must NOT do**:
  - Don’t embed tokens directly in config; SecretRef only.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: schema/hints wiring is mostly data + reference matching
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 10-12,14 | Blocked By: 1

  **References**:
  - Merge logic: `Reference/openclaw/src/config/schema.ts` (`buildConfigSchema`, `applyPluginSchemas`, `applyPluginHints`)
  - Endpoint: `Reference/openclaw/src/gateway/server-methods/config.ts` (`config.schema`)
  - UI renderer: `Reference/openclaw/ui/src/ui/views/config-form.render.ts` (`hintForPath`)

  **Acceptance Criteria**:
  - [ ] `config.schema` response includes merged schema + uiHints entries for `shopify-assistant`

  **QA Scenarios**:
  ```
  Scenario: Config schema merge includes plugin schema and hints
    Tool: Bash
    Steps:
      1) Add an e2e or unit test that calls the `config.schema` gateway method
      2) Assert the response contains schema paths under `plugins.entries.shopify-assistant.config.*`
      3) Assert uiHints include `sensitive: true` for the token path
    Expected: schema/hints present and correct; token path marked sensitive
    Evidence: .sisyphus/evidence/task-2-config-schema.json

  Scenario: Invalid timezone rejected by runtime validation
    Tool: Bash
    Steps:
      1) Add a unit test that calls plugin config validation helper with `timezone="Not/AZone"`
    Expected: returns ok=false with clear message; config not applied
    Evidence: .sisyphus/evidence/task-2-schema-invalid-timezone.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add config schema and UI hints` | Files: `Reference/openclaw/extensions/shopify-assistant/openclaw.plugin.json`

- [x] 3. Implement Extension State Storage Layout + Locking

  **What to do**:
  - Define a storage layout under the OpenClaw state dir: `{stateDir}/shopify-assistant/{storeKey}/...`.
  - Implement helper functions in the extension to:
    - resolve state dir (`OPENCLAW_STATE_DIR` aware)
    - read/write JSON atomically for snapshots and config-derived state
    - take a file lock for multi-process safety for any write
  - Define retention defaults:
    - snapshots: keep 30 days of daily rollups
    - audit logs: keep 90 days (or max size cap)

  **Must NOT do**:
  - Don’t store raw webhook bodies long-term.
  - Don’t store customer PII fields in snapshots.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: reuse existing JSON store + file lock helpers
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 7-24 | Blocked By: 1

  **References**:
  - State dir: `Reference/openclaw/src/config/paths.ts`
  - Atomic JSON: `Reference/openclaw/src/plugin-sdk/json-store.ts`
  - File lock: `Reference/openclaw/src/plugin-sdk/file-lock.ts`
  - Example: `Reference/openclaw/extensions/msteams/src/conversation-store-fs.ts`

  **Acceptance Criteria**:
  - [ ] A unit test demonstrates concurrent writers do not corrupt snapshot files

  **QA Scenarios**:
  ```
  Scenario: Atomic write produces valid JSON
    Tool: Bash
    Steps:
      1) Run unit test that writes snapshot JSON repeatedly
      2) Kill the process mid-write (simulated)
      3) Re-run and load file
    Expected: snapshot file remains parseable JSON; no partial writes
    Evidence: .sisyphus/evidence/task-3-atomic-json.txt

  Scenario: File lock prevents concurrent corruption
    Tool: Bash
    Steps:
      1) Spawn two parallel writers in a test
    Expected: one writer blocks; resulting file contains both updates deterministically
    Evidence: .sisyphus/evidence/task-3-file-lock.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add state storage helpers` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 4. Resolve Shopify Admin API Token via SecretRef

  **What to do**:
  - Implement SecretRef resolution for `adminApiToken` using the existing OpenClaw secrets mechanism.
  - Document the exact JSON shape accepted in plugin config, for example:
    - env: `{ "source": "env", "provider": "default", "id": "SHOPIFY_ADMIN_TOKEN" }`
    - file-json: `{ "source": "file", "provider": "mounted-json", "id": "/providers/shopify/adminApiToken" }`
  - Ensure logs and audit redaction never include token content.
  - Provide a “connection test” tool `shopify.testConnection` that:
    - validates config present
    - makes a minimal Admin API call
    - returns structured status (ok, errorCode, advice)

  **Must NOT do**:
  - Don’t accept plaintext token in non-secret config fields.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: integrate with existing secrets resolution + robust error paths
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 5-24 | Blocked By: 2

  **References**:
  - Docs: `Reference/openclaw/docs/gateway/secrets.md`
  - Types: `Reference/openclaw/src/config/types.secrets.ts`

  **Acceptance Criteria**:
  - [ ] Unit test proves SecretRef loads token from a test secret provider and redacts it in logs

  **QA Scenarios**:
  ```
  Scenario: Connection test succeeds with valid token
    Tool: Bash
    Steps:
      1) Configure SecretRef with a test token (in test harness)
      2) Call shopify.testConnection
    Expected: returns ok=true and shop domain matches config
    Evidence: .sisyphus/evidence/task-4-connection-ok.json

  Scenario: Connection test fails safely when token missing
    Tool: Bash
    Steps:
      1) Omit SecretRef
      2) Call shopify.testConnection
    Expected: returns ok=false with actionable error; no stack trace leak
    Evidence: .sisyphus/evidence/task-4-connection-missing.json
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): resolve admin token via SecretRef` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 5. Build Shopify GraphQL Client Wrapper (Pinned Version, Retry, Throttle-Aware)

  **What to do**:
  - Implement a single GraphQL request helper that:
    - targets `https://{storeDomain}/admin/api/{adminApiVersion}/graphql.json`
    - sets required headers (`X-Shopify-Access-Token`)
    - parses `extensions.cost.throttleStatus`
    - retries transient failures (429/5xx) with exponential backoff
    - enforces a per-request timeout and max concurrency (per store)
  - Provide a test harness that mocks fetch and returns throttling payloads.

  **Must NOT do**:
  - Don’t issue multi-entity heavy queries in MVP.
  - Don’t ignore throttleStatus.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: correctness + reliability work with nuanced retry behavior
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 7-24 | Blocked By: 4

  **References**:
  - Retry utility: `Reference/openclaw/src/infra/retry.ts`
  - Rate limit primitive (for coarse caps): `Reference/openclaw/src/infra/fixed-window-rate-limit.ts`
  - Shopify limits: https://shopify.dev/docs/api/usage/limits

  **Acceptance Criteria**:
  - [ ] Unit tests cover: success, GraphQL userErrors, 429 throttle, 5xx retry, timeout

  **QA Scenarios**:
  ```
  Scenario: Throttle handling backs off and succeeds
    Tool: Bash
    Steps:
      1) Run unit test with mocked responses: THROTTLED then OK
    Expected: client waits/backoffs; final result OK; retry count within bounds
    Evidence: .sisyphus/evidence/task-5-throttle.txt

  Scenario: Persistent 5xx opens circuit and reports degraded status
    Tool: Bash
    Steps:
      1) Mock 5xx for all attempts
    Expected: returns structured failure; schedules next retry window; no unbounded loop
    Evidence: .sisyphus/evidence/task-5-5xx.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add throttle-aware GraphQL client` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 6. Add Audit Log (JSONL) + Redaction Policy

  **What to do**:
  - Implement append-only audit logging for:
    - snapshot refresh attempts (start/end/duration/result)
    - cron job runs (job id, schedule kind)
    - user query invocations (intent, params, snapshot as-of)
  - Log to `{stateDir}/shopify-assistant/{storeKey}/audit.jsonl`.
  - Redact secrets and avoid PII; include only aggregates.

  **Must NOT do**:
  - Don’t log raw Shopify responses.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: mostly plumbing; correctness is in redaction
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 10-18 | Blocked By: 3

  **References**:
  - Storage patterns: `Reference/openclaw/extensions/msteams/src/conversation-store-fs.ts`

  **Acceptance Criteria**:
  - [ ] Unit test verifies audit line written and secrets are redacted

  **QA Scenarios**:
  ```
  Scenario: Audit lines are appended and parseable
    Tool: Bash
    Steps:
      1) Run unit test that writes multiple audit events
      2) Parse JSONL file and validate schema
    Expected: every line parses; required fields present; no tokens present
    Evidence: .sisyphus/evidence/task-6-audit.jsonl

  Scenario: Oversize audit file is pruned/capped
    Tool: Bash
    Steps:
      1) Generate >N lines
    Expected: file capped to configured size/lines without corruption
    Evidence: .sisyphus/evidence/task-6-audit-cap.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add audit logging` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 7. Define Snapshot Data Model (No PII) + Retention

  **What to do**:
  - Define the persisted snapshot shapes and file names (TypeScript types + JSON schema docs in comments):
    - `daily_kpis.json` (array of last 30 days): date, revenueAmount, currencyCode, orders, aovAmount, updatedAt
    - `top_products.json` (last 7 days): productId, title, unitsSold, revenueAmount, currencyCode, updatedAt
    - `inventory_watch.json` (current, bounded): variants for products sold in last 14 days only; variantId, productId, productTitle, variantTitle, onHand, updatedAt
    - `meta.json` (single): lastRefreshAt, lastRefreshOk, lastError, asOf
  - Explicitly exclude customer fields (name/email/address/phone) from snapshots.
  - Implement retention pruning as part of snapshot write (keep 30 daily entries).

  **Must NOT do**:
  - Don’t store raw order line items beyond what’s needed for aggregates.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: types must match all downstream computations and tests
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 2 | Blocks: 8-18 | Blocked By: 3,5

  **References**:
  - Storage layout: `Reference/openclaw/src/plugin-sdk/json-store.ts`

  **Acceptance Criteria**:
  - [ ] Unit tests validate snapshots omit any PII keys and retention pruning keeps 30 days

  **QA Scenarios**:
  ```
  Scenario: Snapshot shapes are stable and PII-free
    Tool: Bash
    Steps:
      1) Run unit tests that write snapshots
      2) Inspect generated JSON keys
    Expected: no keys matching email/name/address/phone appear
    Evidence: .sisyphus/evidence/task-7-snapshot-keys.json

  Scenario: Retention pruning works
    Tool: Bash
    Steps:
      1) Seed 60 days of daily_kpis
      2) Run prune
    Expected: resulting array length=30 with most recent dates preserved
    Evidence: .sisyphus/evidence/task-7-retention.json
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): define snapshot model and retention` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 8. Implement Snapshot Refresh Pipeline (Full Refresh MVP)

  **What to do**:
  - Implement `shopify.syncNow` tool that:
    - uses Shopify GraphQL client to fetch minimal datasets
    - computes aggregates and writes snapshot files atomically
    - updates `meta.json` and writes audit events
  - Exact data fetched (MVP, decision-complete):
    - Orders (14d): fetch order id, createdAt, total revenue, and line items sufficient to compute top products + sold-product set.
    - Inventory (sold products only): fetch variants + inventory quantities for the product ids observed in the 14d orders window.
  - Hard bounds (MVP):
    - Only consider up to 500 orders/day and up to 100 distinct products across the window; if exceeded, set `meta.lastError` to `"MVP_LIMIT_EXCEEDED"` and produce partial results with a warning.
  - Implement staleness:
    - snapshot considered stale if `now - meta.asOf > (refresh.everyHours * 2)`; all query tools must warn on stale

  **Must NOT do**:
  - Don’t fetch customer objects.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: correctness of aggregation + reliable writes
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 9-18 | Blocked By: 7

  **References**:
  - Shopify GraphQL Admin API: https://shopify.dev/docs/api/admin-graphql/latest
  - Shopify limits: https://shopify.dev/docs/api/usage/limits
  - Shopify Dev MCP (GraphQL validation): https://shopify.dev/docs/apps/build/devmcp

  **GraphQL Queries (executor must implement exactly)**:
  - Test connection:
    ```graphql
    query ShopifyAssistant_TestConnection {
      shop { id name myshopifyDomain }
    }
    ```
  - Orders (paged):
    ```graphql
    query ShopifyAssistant_Orders14d($first: Int!, $after: String, $query: String!) {
      orders(first: $first, after: $after, query: $query, sortKey: CREATED_AT) {
        pageInfo { hasNextPage endCursor }
        edges {
          node {
            id
            createdAt
            totalPriceSet { shopMoney { amount currencyCode } }
            lineItems(first: 50) {
              edges {
                node {
                  quantity
                  product { id title }
                }
              }
            }
          }
        }
      }
    }
    ```
    - The `$query` must be `created_at:>={ISO_14D}`.
  - Products by id (paged in chunks of 50 ids):
    ```graphql
    query ShopifyAssistant_ProductsById($ids: [ID!]!) {
      nodes(ids: $ids) {
        ... on Product {
          id
          title
          variants(first: 100) {
            edges {
              node {
                id
                title
                inventoryQuantity
              }
            }
          }
        }
      }
    }
    ```

  **Dev MCP Validation (required before implementation)**:
  - Use Shopify Dev MCP to validate the 3 GraphQL operations above against the Admin schema:
    - Call `shopify-dev-mcp_learn_shopify_api(api: "admin")` to obtain `conversationId`
    - Call `shopify-dev-mcp_validate_graphql_codeblocks(api: "admin", codeblocks: [...])`
  - If validation fails, update the queries in this plan (not ad-hoc in code) and re-validate.

  **Acceptance Criteria**:
  - [ ] Unit tests with mocked Shopify responses produce correct daily KPIs and inventory watch outputs

  **QA Scenarios**:
  ```
  Scenario: Sync produces expected snapshot files
    Tool: Bash
    Steps:
      1) Run unit test that calls shopify.syncNow with mocked GraphQL responses
    Expected: all snapshot files written; meta.lastRefreshOk=true; audit written
    Evidence: .sisyphus/evidence/task-8-sync-snapshots.txt

  Scenario: Sync fails safely on throttling
    Tool: Bash
    Steps:
      1) Mock THROTTLED response
    Expected: sync returns ok=false; meta.lastRefreshOk=false; no partial file corruption
    Evidence: .sisyphus/evidence/task-8-sync-throttled.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add snapshot sync pipeline` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 9. Add Cron Jobs for Refresh + Daily Brief + Alerts (Isolated Agent Turns)

  **What to do**:
  - Implement an installer tool `shopify.installCron` that creates/updates cron jobs via the cron service:
    - refresh job: every `refresh.everyHours` hours
    - daily brief job: at `brief.atLocalTime` in `timezone`
    - alert job: hourly
  - Jobs must use `sessionTarget: "isolated"` and `delivery.mode: "announce"` to Telegram.
  - Ensure idempotency: running installer twice updates existing jobs instead of creating duplicates.

  **Must NOT do**:
  - Don’t assume the cron store path; use OpenClaw’s existing cron store.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: cron types + delivery targeting correctness
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 10-18 | Blocked By: 8

  **References**:
  - Tool: `Reference/openclaw/src/agents/tools/cron-tool.ts`
  - Types: `Reference/openclaw/src/cron/types.ts`
  - Delivery: `Reference/openclaw/src/cron/isolated-agent/delivery-dispatch.ts`

  **Acceptance Criteria**:
  - [ ] E2E test creates cron jobs and lists them via `cron.list` with expected schedules and delivery

  **QA Scenarios**:
  ```
  Scenario: Cron installer creates idempotent jobs
    Tool: Bash
    Steps:
      1) Add an e2e test using `Reference/openclaw/test/helpers/gateway-e2e-harness.ts` that calls `shopify.installCron` twice
      2) Assert `cron.list` returns exactly 3 jobs for shopify-assistant with stable ids
      3) Run: pnpm -C Reference/openclaw test:e2e
    Expected: e2e test passes; jobs are idempotent
    Evidence: .sisyphus/evidence/task-9-cron-list.json

  Scenario: Missing Telegram target blocks cron install
    Tool: Bash
    Steps:
      1) In the same e2e suite, omit telegram.to in plugin config
      2) Call shopify.installCron
    Expected: returns ok=false with actionable error
    Evidence: .sisyphus/evidence/task-9-cron-missing-target.json
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): schedule refresh/brief/alert cron jobs` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 10. Implement Daily Brief Generator (MVP Metrics + Formatting)

  **What to do**:
  - Implement `shopify.dailyBrief` tool that reads snapshots and emits:
    - Revenue yesterday (vs same weekday last week)
    - Orders yesterday (vs same weekday last week)
    - AOV yesterday
    - Top 3 products yesterday (units)
    - Low stock list (<= threshold, top 5)
  - All outputs include: `Data as of: <meta.asOf>`.
  - Implement `shopify.briefDetails` tool that returns details for a requested section (1-5).

  **Must NOT do**:
  - Don’t fabricate metrics when data missing; respond with explicit “not enough data yet”.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: core user-facing behavior + correctness
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 13-18 | Blocked By: 8

  **References**:
  - Concept format: `research/shopify-personal-assistant-concept.md` (Morning briefing example)

  **Acceptance Criteria**:
  - [ ] Unit test renders a brief that contains all 5 sections and “Data as of” line

  **QA Scenarios**:
  ```
  Scenario: Daily brief uses snapshot values
    Tool: Bash
    Steps:
      1) Seed snapshot fixtures
      2) Call shopify.dailyBrief
    Expected: output contains expected numbers and section ordering
    Evidence: .sisyphus/evidence/task-10-brief.txt

  Scenario: Missing data handled safely
    Tool: Bash
    Steps:
      1) Delete daily_kpis.json
      2) Call shopify.dailyBrief
    Expected: returns ok=false with “not enough data” message
    Evidence: .sisyphus/evidence/task-10-brief-missing.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add daily brief tools` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 11. Implement Proactive Alerts (2 Rules) + Delivery

  **What to do**:
  - Implement `shopify.evaluateAlerts` tool that checks snapshots and returns an array of alerts.
  - MVP alert rules (exact):
    - Low stock: any variant with `onHand <= lowStockThreshold` → alert listing up to 5 variants
    - Sales drop: yesterday revenue < (avg revenue of same weekday over last 4 weeks) * 0.7 → alert
  - The hourly cron job calls this tool and announces alerts to Telegram if any.

  **Must NOT do**:
  - Don’t alert more than once per 12h for the same rule (dedupe using state file).

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: correct business logic + anti-spam dedupe
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 13-18 | Blocked By: 8,9

  **References**:
  - Storage + lock: `Reference/openclaw/src/plugin-sdk/file-lock.ts`

  **Acceptance Criteria**:
  - [ ] Unit tests cover both rules and dedupe window

  **QA Scenarios**:
  ```
  Scenario: Low stock alert triggers and dedupes
    Tool: Bash
    Steps:
      1) Seed inventory_watch with low stock
      2) Call shopify.evaluateAlerts twice
    Expected: first call returns alert; second call returns none (within dedupe window)
    Evidence: .sisyphus/evidence/task-11-alert-dedupe.txt

  Scenario: Sales drop rule triggers
    Tool: Bash
    Steps:
      1) Seed daily_kpis with weekday history
      2) Set yesterday revenue to 60% of weekday avg
    Expected: alert triggers with computed baseline
    Evidence: .sisyphus/evidence/task-11-sales-drop.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add low-stock and sales-drop alerts` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 12. Telegram Delivery Wiring for Cron Announcements

  **What to do**:
  - Ensure cron jobs created in task 9 deliver to Telegram with `delivery.mode=announce` and proper `to` value.
  - Add a tool `shopify.sendTestMessage` that sends a deterministic message to configured Telegram target.
  - Implement a “safe markdown” formatter (avoid broken formatting; keep to plain text in MVP).

  **Must NOT do**:
  - Don’t send partial/streaming messages.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: delivery correctness is core UX
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 13-18 | Blocked By: 9,10,11

  **References**:
  - Cron delivery dispatch: `Reference/openclaw/src/cron/isolated-agent/delivery-dispatch.ts`
  - Telegram channel docs: `Reference/openclaw/docs/channels/telegram.md`

  **Acceptance Criteria**:
  - [ ] E2E test proves a cron job run results in a Telegram announce call to the configured target (mocked)

  **QA Scenarios**:
  ```
  Scenario: Test message tool sends to Telegram target
    Tool: Bash
    Steps:
      1) Add a unit test that registers the plugin with a mocked Telegram channel sender
      2) Call shopify.sendTestMessage via the registered tool
      3) Assert send invoked with correct chat id and message
    Expected: mocked send called once with deterministic payload
    Evidence: .sisyphus/evidence/task-12-telegram-send.json

  Scenario: Missing Telegram target prevents send
    Tool: Bash
    Steps:
      1) Register plugin with missing telegram.to
      2) Call shopify.sendTestMessage
    Expected: ok=false with clear configuration error
    Evidence: .sisyphus/evidence/task-12-telegram-send-missing.json
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): wire Telegram delivery for cron outputs` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 13. Implement Deterministic NL Query Router (10 Supported Intents)

  **What to do**:
  - Implement a tool `shopify.query` that accepts `{ question: string }` and returns `{ ok, intent, answerText, asOf, warnings[] }`.
  - Use deterministic parsing (regex/keyword) to map to exactly these 10 intents:
    1) `compare_yesterday_vs_lastweek`
    2) `yesterday_kpis`
    3) `week_to_date_kpis`
    4) `top_products_yesterday`
    5) `top_products_7d`
    6) `restock_suggestions`
    7) `show_alerts`
    8) `last_refresh_status`
    9) `sync_now_instructions` (returns “call shopify.syncNow” guidance; does not sync directly)
    10) `help_supported_questions`
  - Any non-matching input returns `ok=false` with the help intent output.

  **Must NOT do**:
  - Don’t call Shopify API from `shopify.query`; it is snapshot-only.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: correctness + user experience + strict scope boundaries
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 3 | Blocks: 14-18 | Blocked By: 10,11

  **References**:
  - Test patterns: `Reference/openclaw/test/setup.ts`, `Reference/openclaw/src/gateway/test-helpers.mocks.ts`

  **Acceptance Criteria**:
  - [ ] Unit tests cover all 10 intents and the unsupported fallback

  **QA Scenarios**:
  ```
  Scenario: Supported intent routes correctly
    Tool: Bash
    Steps:
      1) Seed snapshots
      2) Call shopify.query with “How did yesterday compare to last week?”
    Expected: ok=true, intent=compare_yesterday_vs_lastweek, answer includes revenue + % diff
    Evidence: .sisyphus/evidence/task-13-intent-compare.txt

  Scenario: Unsupported question returns help
    Tool: Bash
    Steps:
      1) Call shopify.query with “What is my favorite color?”
    Expected: ok=false; answer lists supported questions
    Evidence: .sisyphus/evidence/task-13-unsupported.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add deterministic query router` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 14. Add "Data As Of" + Staleness Warnings Everywhere

  **What to do**:
  - Centralize rendering helpers so every user-facing output includes:
    - `Data as of: <ISO timestamp>`
    - warnings when stale or last refresh failed
  - Staleness rules (decision-complete):
    - stale if `now - meta.asOf > refresh.everyHours * 2` hours
    - degraded if `meta.lastRefreshOk=false`

  **Must NOT do**:
  - Don’t hide staleness; always show.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: mostly refactor + consistent UX
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 3 | Blocks: 15-18 | Blocked By: 13

  **References**:
  - Snapshot meta: task 7 outputs

  **Acceptance Criteria**:
  - [ ] Unit tests show stale and degraded warnings appear when meta indicates so

  **QA Scenarios**:
  ```
  Scenario: Stale warning is shown
    Tool: Bash
    Steps:
      1) Set meta.asOf to 3x refresh interval ago
      2) Call shopify.dailyBrief
    Expected: output includes “STALE” warning and suggests running sync
    Evidence: .sisyphus/evidence/task-14-stale.txt

  Scenario: Degraded warning on last refresh failure
    Tool: Bash
    Steps:
      1) Set meta.lastRefreshOk=false
      2) Call shopify.query yesterday_kpis
    Expected: output includes “Last refresh failed” warning
    Evidence: .sisyphus/evidence/task-14-degraded.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add as-of timestamps and staleness warnings` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 15. Add Minimal "Refresh Now" UX (Safe, Explicit)

  **What to do**:
  - Keep sync behind explicit user intent:
    - `shopify.syncNow` remains callable
    - `shopify.query` intent `sync_now_instructions` returns: what it does, expected duration, and the exact command/tool to invoke
  - Add guardrails:
    - don’t allow sync if another sync is in progress (lock file)
    - rate-limit sync to once per 15 minutes

  **Must NOT do**:
  - Don’t auto-trigger sync from arbitrary questions.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: prevents “live query per question” regressions
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 3 | Blocks: 16-18 | Blocked By: 8,13

  **References**:
  - File locking: `Reference/openclaw/src/plugin-sdk/file-lock.ts`
  - Retry/backoff: `Reference/openclaw/src/infra/retry.ts`

  **Acceptance Criteria**:
  - [ ] Unit tests enforce single-flight + cooldown behavior

  **QA Scenarios**:
  ```
  Scenario: Single-flight sync
    Tool: Bash
    Steps:
      1) Start sync in test (promise not resolved)
      2) Call shopify.syncNow again
    Expected: second call returns ok=false with “sync already in progress”
    Evidence: .sisyphus/evidence/task-15-single-flight.txt

  Scenario: Cooldown prevents hammering
    Tool: Bash
    Steps:
      1) Run sync
      2) Immediately run sync again
    Expected: second call blocked with cooldown message
    Evidence: .sisyphus/evidence/task-15-cooldown.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add safe refresh-now UX` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 16. Create Skill Documentation + Setup Runbook (Self-Hosted)

  **What to do**:
  - Add `Reference/openclaw/skills/shopify-assistant/SKILL.md` that documents:
    - creating a Shopify custom app and required scopes (read_orders, read_products, read_inventory)
    - adding Admin API token as SecretRef
    - configuring plugin fields in Control UI
    - running `shopify.testConnection`, `shopify.syncNow`, `shopify.installCron`
    - supported questions list (the 10 intents)
    - privacy statement: no customer PII stored in MVP
  - Add an "Optional: Shopify CLI" section explaining it’s not required for MVP but is used when migrating to an OAuth-installed Shopify app:
    - Reference docs: https://shopify.dev/docs/apps/build/cli-for-apps

  - Add a "Remote sandbox deployment (recommended)" section showing how to run OpenClaw off the local workstation while keeping configuration easy:
    - Docker on VPS: follow `Reference/openclaw/docs/install/docker.md` and keep Control UI access via SSH tunnel (`Reference/openclaw/docs/gateway/remote.md`) or Tailscale Serve (`Reference/openclaw/docs/web/control-ui.md`).
    - Fly.io: follow `Reference/openclaw/docs/install/fly.md` (volume + `OPENCLAW_STATE_DIR=/data`) and prefer the private hardened template; access Control UI via `fly proxy` or WireGuard.

  **Must NOT do**:
  - Don’t include real tokens/domains/phone numbers; use placeholders.
  - Don’t imply Storefront MCP/Customer accounts MCP are part of this MVP; mention them only as future options.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: clear operator runbook + prevents support churn
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 3 | Blocks: 18 | Blocked By: 2,13

  **References**:
  - Skill doc pattern: `Reference/openclaw/skills/notion/SKILL.md`

  **Acceptance Criteria**:
  - [ ] Docs lint passes: `pnpm -C Reference/openclaw check:docs`

  **QA Scenarios**:
  ```
  Scenario: Setup steps are executable
    Tool: Bash
    Steps:
      1) Follow runbook in a clean test env (use placeholders)
      2) Ensure commands referenced exist
    Expected: no broken command references; doc links pass audit
    Evidence: .sisyphus/evidence/task-16-docs-check.txt

  Scenario: Security redaction in docs
    Tool: Bash
    Steps:
      1) Grep docs for “Access-Token” examples
    Expected: only placeholders appear; no real-looking tokens
    Evidence: .sisyphus/evidence/task-16-docs-redaction.txt
  ```

  **Commit**: YES | Message: `docs(shopify-assistant): add self-hosted setup runbook` | Files: `Reference/openclaw/skills/shopify-assistant/SKILL.md`

- [x] 17. Add Comprehensive Unit Test Coverage for Core Behaviors

  **What to do**:
  - Add tests for:
    - query router (all intents)
    - snapshot aggregation correctness
    - throttling retry logic
    - staleness warnings
    - alert dedupe
    - SecretRef resolution redaction
  - Use `vi.mock()` patterns consistent with OpenClaw tests.

  **Must NOT do**:
  - Don’t require live Shopify credentials for unit tests.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: tests ensure long-term reliability
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 3 | Blocks: 18 | Blocked By: 5,8,13

  **References**:
  - Unit test config: `Reference/openclaw/vitest.unit.config.ts`
  - Test harness: `Reference/openclaw/test/test-env.ts`, `Reference/openclaw/src/test-utils/channel-plugins.ts`

  **Acceptance Criteria**:
  - [ ] `pnpm -C Reference/openclaw test:fast` passes with new tests included

  **QA Scenarios**:
  ```
  Scenario: All unit tests pass
    Tool: Bash
    Steps:
      1) Run pnpm -C Reference/openclaw test:fast
    Expected: green run; no flakiness; coverage thresholds maintained
    Evidence: .sisyphus/evidence/task-17-unit-tests.txt

  Scenario: Negative tests for unsupported queries
    Tool: Bash
    Steps:
      1) Run a focused test suite for query router
    Expected: unsupported questions always return help output
    Evidence: .sisyphus/evidence/task-17-unsupported.txt
  ```

  **Commit**: YES | Message: `test(shopify-assistant): cover query/sync/alerts reliability` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 18. Add E2E Harness Coverage for Cron + Delivery Integration

  **What to do**:
  - Add e2e tests that:
    - start gateway in test harness mode
    - install cron jobs
    - force-run a job
    - verify delivery target resolution and announcement calls
  - Use existing gateway e2e harness patterns.

  **Must NOT do**:
  - Don’t require a real Telegram token; mock channel send.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: ensures cron/delivery works end-to-end
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 3 | Blocks: 19-24 | Blocked By: 9,12

  **References**:
  - E2E harness: `Reference/openclaw/test/helpers/gateway-e2e-harness.ts`
  - Cron tests: `Reference/openclaw/src/agents/tools/cron-tool.test.ts`

  **Acceptance Criteria**:
  - [ ] `pnpm -C Reference/openclaw test:e2e` passes

  **QA Scenarios**:
  ```
  Scenario: Force-run brief cron sends announcement
    Tool: Bash
    Steps:
      1) Run pnpm -C Reference/openclaw test:e2e
    Expected: shopify-assistant e2e test validates announcement call payload
    Evidence: .sisyphus/evidence/task-18-e2e.txt

  Scenario: Delivery disabled skips send
    Tool: Bash
    Steps:
      1) Configure delivery.mode=none in test config
      2) Force-run job
    Expected: job runs and writes audit but no channel send invoked
    Evidence: .sisyphus/evidence/task-18-delivery-none.txt
  ```

  **Commit**: YES | Message: `test(shopify-assistant): add cron and delivery e2e coverage` | Files: `Reference/openclaw/test/**`, `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 19. Implement Optional Shopify Webhook Receiver (HMAC Verified, Disabled by Default)

  **What to do**:
  - Add HTTP route `POST /webhooks/shopify` (configurable path) that:
    - enforces body limits: `maxBytes=1_048_576`, `timeoutMs=4000` using `installRequestBodyLimitGuard`
    - reads raw body (string) and verifies Shopify HMAC signature
    - validates required headers: topic, shop domain
    - writes a minimal ingest event record (no payload persistence) and schedules a near-term sync
  - Add config fields:
    - `webhooks.enabled` (default false)
    - `webhooks.secret` (SecretRef object; required if enabled)
    - `webhooks.path` (default `/webhooks/shopify`)
  - Shopify HMAC verification rule (decision-complete):
    - header: `X-Shopify-Hmac-Sha256`
    - expected: `base64(hmac_sha256(webhookSecret, rawBodyBytes))` where `webhookSecret` is the Shopify app/client secret for the custom app
    - compare using timing-safe equality

  - Webhook response SLA (Shopify HTTPS delivery): respond within 5 seconds; configure body read timeout to 4000ms.

  **Must NOT do**:
  - Don’t process webhook events synchronously beyond verification + enqueue; return 200 fast.
  - Don’t store raw body beyond short-term debugging (MVP: store none).

  **Recommended Agent Profile**:
  - Category: `deep` — Reason: security-sensitive HTTP surface + replay/timeout considerations
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 4 | Blocks: 20-24 | Blocked By: 3,5,8

  **References**:
  - Body limits: `Reference/openclaw/src/infra/http-body.ts`
  - Webhook security patterns: `Reference/openclaw/extensions/voice-call/src/webhook-security.ts`
  - Shopify HTTPS webhook guidance (timeout + HMAC): https://shopify.dev/docs/apps/build/webhooks/configuration/configure-https-endpoints

  **Acceptance Criteria**:
  - [ ] Unit tests validate: valid HMAC accepted; invalid HMAC rejected with 401; body-too-large returns 413

  **QA Scenarios**:
  ```
  Scenario: Valid webhook request accepted
    Tool: Bash
    Steps:
      1) Add a unit test that invokes the webhook handler function with a fake req/res and known raw body
      2) Provide correct `X-Shopify-Hmac-Sha256` header
    Expected: handler returns 200; ingest record written; audit line appended
    Evidence: .sisyphus/evidence/task-19-webhook-ok.txt

  Scenario: Invalid signature rejected
    Tool: Bash
    Steps:
      1) Invoke handler with incorrect signature
    Expected: 401 response; no ingest record written
    Evidence: .sisyphus/evidence/task-19-webhook-bad-sig.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add optional verified webhook receiver` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 20. Add Webhook Replay Protection + Dedupe

  **What to do**:
  - Use a derived replay key: `sha256(topic + "\n" + shopDomain + "\n" + rawBody)`.
  - Store recently seen ids in `{stateDir}/shopify-assistant/{storeKey}/webhook-replay.json` with TTL 10 minutes.
  - If replay detected, return 200 but do not schedule sync (idempotent safe behavior).

  **Must NOT do**:
  - Don’t grow replay store unbounded; prune on write.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: subtle correctness/security behavior
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 4 | Blocks: 21-24 | Blocked By: 19

  **References**:
  - Replay cache pattern: `Reference/openclaw/extensions/voice-call/src/webhook-security.ts` (`markReplay`, caches, window)

  **Acceptance Criteria**:
  - [ ] Unit test proves duplicate webhook id is detected and does not re-trigger work

  **QA Scenarios**:
  ```
  Scenario: Replay is ignored
    Tool: Bash
    Steps:
      1) POST identical webhook (same topic/shop/body) twice
    Expected: both return 200; only first schedules sync/records ingest
    Evidence: .sisyphus/evidence/task-20-replay.txt

  Scenario: Replay store prunes correctly
    Tool: Bash
    Steps:
      1) Insert many webhook ids with old timestamps
      2) Run prune
    Expected: only ids within TTL remain
    Evidence: .sisyphus/evidence/task-20-prune.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): dedupe webhook deliveries` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 21. Debounced "Sync Soon" Scheduler for Webhook Bursts

  **What to do**:
  - Implement a debouncer so many webhook events trigger at most one sync within a 2-minute window.
  - Store next-scheduled sync time in state and enforce via lock.
  - Prefer using existing cron wake/run paths where appropriate; otherwise schedule via timer in the plugin service.

  **Must NOT do**:
  - Don’t start multiple overlapping sync runs.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: concurrency + idempotency edge cases
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 4 | Blocks: 22-24 | Blocked By: 20

  **References**:
  - Cron wake concept: `Reference/openclaw/src/agents/tools/cron-tool.ts` (wake)

  **Acceptance Criteria**:
  - [ ] Unit test simulates 50 webhook events and proves exactly one sync is scheduled/run

  **QA Scenarios**:
  ```
  Scenario: Burst events schedule only one sync
    Tool: Bash
    Steps:
      1) Emit 50 ingest events in a test
    Expected: debouncer schedules single sync; audit shows one sync run
    Evidence: .sisyphus/evidence/task-21-debounce.txt

  Scenario: Debouncer survives restart
    Tool: Bash
    Steps:
      1) Schedule sync soon
      2) Restart gateway
    Expected: pending sync is re-scheduled or safely dropped with clear status
    Evidence: .sisyphus/evidence/task-21-restart.txt
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): debounce webhook-driven sync` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 22. Add `shopify.status` Tool (Operator Observability)

  **What to do**:
  - Implement `shopify.status` tool returning structured JSON:
    - config sanity (redacted)
    - lastRefreshAt/asOf
    - lastRefreshOk/lastError
    - stale/degraded flags
    - cron job ids installed
    - last alerts triggered
  - Ensure `shopify.status` never reveals tokens.

  **Must NOT do**:
  - Don’t dump full snapshots; only summary.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: mostly reading existing state + formatting
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 4 | Blocks: 23-24 | Blocked By: 8,9

  **References**:
  - Cron list/runs: `Reference/openclaw/src/gateway/server-methods/cron.ts`

  **Acceptance Criteria**:
  - [ ] Unit test verifies tokens are not present in `shopify.status` output

  **QA Scenarios**:
  ```
  Scenario: Status reports healthy state
    Tool: Bash
    Steps:
      1) Seed meta.json with lastRefreshOk=true
      2) Call shopify.status
    Expected: ok=true; stale=false; cron ids present after installCron
    Evidence: .sisyphus/evidence/task-22-status.json

  Scenario: Status reports degraded/stale
    Tool: Bash
    Steps:
      1) Seed meta.json with lastRefreshOk=false and old asOf
      2) Call shopify.status
    Expected: stale=true; degraded=true; lastError present
    Evidence: .sisyphus/evidence/task-22-status-degraded.json
  ```

  **Commit**: YES | Message: `feat(shopify-assistant): add status tool for operators` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 23. Security Hardening Pass (HTTP + Secrets + PII)

  **What to do**:
  - Enforce body limits on webhook route via `installRequestBodyLimitGuard`.
  - Ensure all comparisons for signatures use timing-safe equality.
  - Ensure all logs/audit redact SecretRef values.
  - Add an explicit “PII keys denylist” test that fails if snapshots start storing customer fields.

  **Must NOT do**:
  - Don’t relax security behavior for convenience.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: security-sensitive details
  - Skills: []

  **Parallelization**: Can Parallel: YES | Wave 4 | Blocks: 24 | Blocked By: 19

  **References**:
  - Body limits: `Reference/openclaw/src/infra/http-body.ts`
  - Timing safe pattern: `Reference/openclaw/extensions/voice-call/src/webhook-security.ts`

  **Acceptance Criteria**:
  - [ ] Unit tests cover 413 payload-too-large and denylist PII failures

  **QA Scenarios**:
  ```
  Scenario: Oversize webhook body rejected
    Tool: Bash
    Steps:
      1) Invoke webhook handler with body larger than `maxBytes`
    Expected: 413 response and no ingest side effects
    Evidence: .sisyphus/evidence/task-23-413.txt

  Scenario: PII denylist test catches regression
    Tool: Bash
    Steps:
      1) Run unit test suite
    Expected: test fails if snapshot includes “email” key
    Evidence: .sisyphus/evidence/task-23-pii-denylist.txt
  ```

  **Commit**: YES | Message: `test(shopify-assistant): enforce security and PII guardrails` | Files: `Reference/openclaw/extensions/shopify-assistant/**`

- [x] 24. End-to-End Demo Script + Final Polish

  **What to do**:
  - Add a short demo section to `Reference/openclaw/skills/shopify-assistant/SKILL.md` showing:
    - run gateway (`pnpm -C Reference/openclaw gateway:dev`)
    - configure plugin in Control UI
    - run `shopify.testConnection`, `shopify.syncNow`, `shopify.installCron`
    - example Telegram questions and expected answers
  - Run `pnpm -C Reference/openclaw check` and fix issues introduced by the extension.

  **Must NOT do**:
  - Don’t expand feature scope.

  **Recommended Agent Profile**:
  - Category: `writing` — Reason: operator-facing demo clarity
  - Skills: []

  **Parallelization**: Can Parallel: NO | Wave 4 | Blocks: none | Blocked By: 16-23

  **References**:
  - Dev command: `Reference/openclaw/package.json` (`gateway:dev`)

  **Acceptance Criteria**:
  - [ ] `pnpm -C Reference/openclaw check` passes
  - [ ] `pnpm -C Reference/openclaw test` passes

  **QA Scenarios**:
  ```
  Scenario: Full suite passes
    Tool: Bash
    Steps:
      1) Run pnpm -C Reference/openclaw check
      2) Run pnpm -C Reference/openclaw test
    Expected: green runs
    Evidence: .sisyphus/evidence/task-24-check-test.txt

  Scenario: Demo commands exist and are accurate
    Tool: Bash
    Steps:
      1) Grep SKILL.md for commands
      2) Execute the non-secret commands in a clean env
    Expected: commands run or fail with expected “missing config” errors
    Evidence: .sisyphus/evidence/task-24-demo-commands.txt
  ```

  **Commit**: YES | Message: `docs(shopify-assistant): add end-to-end demo steps` | Files: `Reference/openclaw/skills/shopify-assistant/SKILL.md`

## Final Verification Wave (4 parallel agents, ALL must APPROVE)
- [x] F1. Plan Compliance Audit — oracle
- [x] F2. Code Quality Review — unspecified-high
- [x] F3. Real Manual QA (Telegram flow) — unspecified-high (+ playwright if UI)
- [x] F4. Scope Fidelity Check — deep

## Commit Strategy
- Prefer atomic commits per wave (or per 2-3 tasks) to keep reviewable history.

## Success Criteria
- Daily brief arrives on schedule and matches MVP format.
- Snapshot refresh and query responses are deterministic and testable.
- All outputs cite snapshot timestamps and fail safely on missing/stale data.
