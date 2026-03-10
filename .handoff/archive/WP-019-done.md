# Current Work Packet

## Header

- Packet ID: `WP-019`
- Title: Customer Onboarding / Store Connection MVP
- Status: done
- Gate: `research/29` Stage 3 — Onboarding and Provisioning MVP
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional — Shopify OAuth investigation,
  reverse proxy setup, or end-to-end flow testing if useful)
- Support scope: isolated investigation only; does not own the main code path
- Research/design support: `Claude Code`
- Created: `2026-03-09T10:15:00Z`
- Updated: `2026-03-10T04:10:00Z`

## Problem

WP-018 made tenant provisioning operator-repeatable from the workstation, but
connecting a merchant's Shopify store still requires:

1. the merchant to manually create a Custom App in their Shopify store admin
2. the merchant to copy-paste a raw `shpat_` API token
3. out-of-band secret exchange between merchant and operator (email, chat, etc.)

This manual process does not scale to beta merchants, exposes the raw token to
the merchant, and requires developer-level Shopify knowledge from every store
owner.

## Vision Link

- `research/29` Stage 3: "Onboarding and Provisioning MVP — make tenant creation
  and store connection operationally repeatable"
- `research/08`: automate token acquisition — "Connect Shopify button" replaces
  "Manual OAuth via browser + curl"
- `research/28`: Phase A (production baseline) → Phase B (production learning
  loop) — this packet closes the last manual gap in the onboarding chain
- `research/05`: "every merchant is a real user from day one"
- `research/20` § privacy model: the hosted model must keep merchant secrets
  server-side; merchants should never need to handle raw API tokens

## Hypothesis

If we automate Shopify OAuth token exchange via a minimal onboarding web service
while keeping tenant provisioning operator-mediated, we can onboard beta
merchants repeatably without exposing raw API tokens or requiring technical
Shopify knowledge from merchants.

## Thin-Slice Scope

### 1. Shopify Partners App (Operator Prerequisite)

The operator creates a Shopify Partners app (not a per-store Custom App) that
supports OAuth installation across multiple stores:

- App created in the Shopify Partner dashboard
- Allowed redirection URL configured to match the onboarding callback endpoint
- Requested scopes: `read_orders`, `read_products`, `read_inventory`,
  `read_customers` (read-only, matching current plugin capabilities)
- Client ID and Client Secret noted and staged as secrets on the hardened host

This is an operator setup task, not code. The onboarding service reads these
credentials from environment variables or a secret file.

### 2. Minimal Onboarding Web Service

A small Node.js HTTP service that handles the Shopify OAuth flow:

- Three customer-facing endpoints:
  - `GET /onboard` — HTML form: "Enter your Shopify store URL" + submit button
  - `GET /onboard/auth?shop=...` — Validates store domain format, generates a
    random `state` token for CSRF protection, redirects to Shopify OAuth URL
    with `grant_options[]=offline` for a permanent access token
  - `GET /onboard/callback?code=...&hmac=...&shop=...&state=...` — Validates
    HMAC (signed with app client secret) and `state` token, exchanges
    authorization code for `shpat_` access token via server-to-server POST,
    verifies the token before storing (see subsection 2a below), shows merchant
    a success or error page

- One operator-facing endpoint (localhost-only):
  - `GET /onboard/pending` — Lists pending connections with store domain and
    timestamp. This endpoint binds to `127.0.0.1` only and is not publicly
    reachable. The operator accesses it via SSH tunnel
    (`ssh -L 19801:127.0.0.1:19801 root@host`) or direct on-host `curl`.
    There is no product reason to expose the operator queue publicly at this
    stage

#### 2a. Post-Exchange Token Verification

Before writing a pending token to disk, the callback handler verifies the token
is usable:

1. **Scope check** — the Shopify token exchange response includes the granted
   scope set. The handler confirms that all required scopes are present:
   `read_orders`, `read_products`, `read_inventory`, `read_customers`. If any
   are missing, the handler shows the merchant an error asking them to
   re-authorize with full permissions.
2. **Shop identity call** — the handler makes one minimal API call (e.g.,
   `GET /admin/api/2024-01/shop.json`) using the new token to confirm that the
   token actually works and belongs to the expected shop domain. If the call
   fails or returns a different shop, the handler shows an error and does not
   store the token.

Only after both checks pass does the handler write the token and metadata to
the pending directory. This prevents storing unusable or mis-scoped tokens that
would only fail later during provisioning.

- Implementation constraints:
  - No frontend framework — plain HTML responses
  - No database — filesystem-based storage
  - State tokens held in memory (acceptable for MVP; pending OAuth flows
    invalidate on service restart)
  - ~100–200 lines of application code

### 3. Secure Token Storage

Tokens are stored on the hardened host filesystem under a restricted directory:

```
/srv/openclaw-onboarding/
├── pending/
│   └── <sanitized-store-domain>/
│       ├── shopify-token.txt     # shpat_... access token (0600)
│       └── metadata.json         # store domain, scopes, timestamp (0600)
└── provisioned/                  # moved here after operator provisions
```

- Directory permissions: `0700`, owned by the onboarding service user
- File permissions: `0600`
- Token is never logged, never passed as a CLI argument, never served back to
  the merchant or included in any HTML response
- The store domain is sanitized to a safe filename (lowercase, alphanumeric +
  hyphens only)

### 4. Operator Handoff to Validated Provisioning Path

After a merchant completes OAuth, the operator provisions using the existing
WP-018 flow. The token stays server-side throughout — it is never copied to the
workstation. This requires one minimal additive change to `provision.ps1`: a new
`-RemoteShopifyTokenPath` parameter that tells the wrapper to use a host-side
token file directly instead of SCP-ing a local file to the host.

This change is ~5 lines of additive code in the `create` action block: when
`-RemoteShopifyTokenPath` is provided, skip the `Stage-SecretFile` call for the
Shopify token and pass the remote path directly to `tenant-create.sh`. All other
`provision.ps1` behavior remains unchanged. No host-local scripts are modified.

Operator flow:

1. Operator discovers pending connections via SSH tunnel to the localhost-only
   `/onboard/pending` endpoint, or by listing the pending directory on-host:
   ```bash
   ssh root@143.110.219.117 "ls /srv/openclaw-onboarding/pending/"
   ```
2. Operator collects remaining info from merchant (delivery channel preference,
   Telegram chat ID) via normal communication
3. Operator runs the provisioning command with the host-side token path:
   ```powershell
   pwsh -NoProfile -File ops/provision.ps1 `
     -Action create `
     -Tenant <tenant> `
     -StoreDomain <store>.myshopify.com `
     -RemoteShopifyTokenPath /srv/openclaw-onboarding/pending/<store>/shopify-token.txt `
     -DeliveryChannel telegram `
     -DeliveryTo <chat-id>
   ```
4. Operator runs smoke check:
   ```powershell
   pwsh -NoProfile -File ops/provision.ps1 -Action smoke -Tenant <tenant>
   ```
5. After success, operator moves the pending entry on the host:
   ```bash
   ssh root@143.110.219.117 "mv /srv/openclaw-onboarding/pending/<store> /srv/openclaw-onboarding/provisioned/<store>"
   ```
6. Operator notifies merchant that their assistant is ready

The merchant's `shpat_` token never leaves the hardened host. It moves from the
onboarding pending directory → `tenant-create.sh` reads it → tenant `.env` file
on the host. This aligns with the server-side secret handling model in
`research/20` and `research/09`.

### 5. HTTPS Termination

The OAuth callback URL must be publicly reachable over HTTPS (Shopify
requirement). The hardened host needs a reverse proxy that:

- Terminates HTTPS for the onboarding endpoints (`/onboard/*`)
- Returns 404 for all other public paths
- Uses auto-provisioned certificates (Caddy + Let's Encrypt, or equivalent)
- Runs as a separate Docker container on the hardened host
- Does not share networks with tenant containers

The callback URL format depends on the HTTPS setup (e.g.,
`https://<host-ip>.sslip.io/onboard/callback` for MVP, or a real domain if
available). The Shopify Partners app redirect URL must match exactly.

### 6. Documentation

- New "Customer Onboarding / Store Connection (`WP-019`)" section in
  `docs/operations/tenant-template.md` with:
  - Exact customer-facing steps (visit → enter store → authorize → done)
  - Exact operator-mediated steps (review pending via SSH → collect delivery
    info → provision with `-RemoteShopifyTokenPath` → smoke → notify)
  - Prerequisites (Partners app, HTTPS, secrets)
  - Onboarding service container setup
- Updated `docs/operations/remote-host.md` with onboarding service shape on the
  hardened host

## Out Of Scope

- Self-service signup or registration without operator review
- Automated provisioning trigger from the OAuth callback (operator must still
  run `provision.ps1`)
- Billing, payment, or subscription management
- Full customer portal, dashboard, or login system
- Multi-store per merchant
- Write scopes or Shopify store mutations
- Automated delivery channel capture (Telegram bot `/start` → chat ID
  auto-detection)
- Custom domain for onboarding (sslip.io or equivalent is acceptable for MVP)
- Database backend (filesystem storage is sufficient for MVP scale)
- Full observability, monitoring, or alerting stack
- Broad changes to `provision.ps1` beyond the single additive
  `-RemoteShopifyTokenPath` parameter
- Any modifications to host-local provisioning scripts (`tenant-create.sh`,
  `tenant-update.sh`, `tenant-remove.sh`, `tenant-smoke.sh`)
- Shopify app uninstall/offboarding webhook handling
- Merchant account management, login, or session system
- Rate limiting or abuse prevention (operator-approved beta cohort only)

## Affected Areas

- Files:
  - New: `ops/onboarding/` — onboarding web service source and Dockerfile
  - New: reverse proxy config for onboarding HTTPS on hardened host
  - Modified: `ops/provision.ps1` — additive `-RemoteShopifyTokenPath` parameter
    (~5 lines in the `create` action block)
  - Modified: `docs/operations/tenant-template.md` — onboarding flow section
  - Modified: `docs/operations/remote-host.md` — onboarding service on hardened
    host
- Systems:
  - hardened host: new Docker container for onboarding service
  - hardened host: new Docker container for HTTPS reverse proxy (if not already
    present)
  - Shopify Partners dashboard: new app with OAuth redirect URL
- Trust boundaries:
  - OAuth callback endpoint is publicly reachable over HTTPS
  - Token storage directory on the hardened host is a new secret-holding path
  - The onboarding service has access to Shopify app client credentials

## References

### Internal

- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` —
  Stage 3: Onboarding and Provisioning MVP
- `research/08-production-deployment.md` — OAuth flow, token types, onboarding
  UX target, provisioning service requirements
- `research/09-security-and-access.md` — secret handling invariants, per-tenant
  isolation, scope minimization, tool deny list
- `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md` —
  privacy model, hosted model trust boundaries
- `research/22-reference-architecture-for-a-private-personal-assistant-platform.md` —
  platform layers, control plane positioning
- `research/28-execution-roadmap-and-program-plan.md` — Phase A→B transition
- `docs/operations/tenant-template.md` — WP-018 provisioning interface and
  operator commands
- `docs/operations/remote-host.md` — hardened host shape, validated outcomes
- `docs/operations/deploy.md` — deployment baseline
- `docs/operations/rollback.md` — rollback procedures
- `.handoff/DECISIONS.md` — D007 container-per-tenant boundary
- `.handoff/REVIEWS.md` — R001–R004, especially R004 WP-018 provisioning review

### External

- Shopify OAuth documentation (authorization code grant flow, HMAC validation,
  offline access tokens)
- Shopify Partners app creation and distribution (unlisted custom app)

## Acceptance Criteria

1. A minimal onboarding web service exists with OAuth redirect, callback, and
   localhost-only pending-listing endpoints
2. A merchant can visit the onboarding page, enter their store URL, and complete
   Shopify OAuth authorization without operator assistance
3. The OAuth callback validates the HMAC signature from Shopify using the app
   client secret to prevent request tampering
4. The OAuth callback validates the `state` token to prevent CSRF
5. The callback exchanges the authorization code for a `shpat_` access token via
   a server-to-server POST to Shopify (the merchant never sees the token)
6. After token exchange, the callback verifies the token before storing: (a)
   confirms the returned scope set includes all four required `read_*` scopes,
   and (b) makes one minimal shop identity API call to confirm the token works
   and belongs to the expected shop domain. Tokens that fail either check are
   not stored.
7. The access token is stored in a per-merchant file with restrictive permissions
   (`0600` file, `0700` directory) — never logged, never in CLI arguments, never
   served back to the merchant, never copied to the operator workstation
8. The merchant sees a clear status page after connecting: success message
   ("Connected — an operator will complete setup shortly") or actionable error
   without internal details
9. The `/onboard/pending` endpoint binds to `127.0.0.1` only and is not publicly
   reachable; the operator accesses it via SSH tunnel or direct on-host `curl`
10. The operator can discover pending connections via the localhost-only listing
    endpoint or by listing the pending directory on the host
11. `provision.ps1` accepts a new `-RemoteShopifyTokenPath` parameter that
    passes a host-side token file path directly to `tenant-create.sh` without
    SCP-ing the token to the workstation. The token stays server-side throughout.
12. End-to-end flow works: merchant completes OAuth → token verified and stored
    on host → operator provisions via `provision.ps1 -RemoteShopifyTokenPath` →
    tenant smoke passes → merchant receives first Telegram message
13. The onboarding service runs on the hardened host as a Docker container
    without modifying existing tenant containers or host-local provisioning
    scripts
14. HTTPS termination is configured so the OAuth callback URL is publicly
    reachable over HTTPS and the Shopify Partners app redirect URL matches
15. The onboarding docs in `docs/operations/tenant-template.md` describe the
    exact MVP flow: customer-facing steps and operator-mediated steps
16. Rollback: stopping the onboarding container makes the OAuth flow unavailable
    but does not affect existing tenants; removing a pending entry does not
    affect other merchants or the onboarding service
17. No OpenClaw plugin or host-local provisioning script changes are required;
    the only existing-script change is the additive `-RemoteShopifyTokenPath`
    parameter in `provision.ps1`
18. Security invariants from `research/09` remain intact: per-tenant isolation,
    scope minimization (`read_*` only), secret handling, tool deny list

## Tests And Evals

- Tests to add or update: none (no plugin code changes)
- Evals or scenarios to add or run: none
- Manual smoke checks:
  - Merchant completes OAuth flow with a real Shopify development store
  - Callback verifies token scopes and shop identity before storing
  - Callback stores token at the expected path with correct permissions
  - Callback rejects a token with missing scopes (shows merchant an error)
  - Callback rejects a token whose shop identity call fails (shows merchant
    an error)
  - Operator lists pending connections via SSH tunnel or on-host curl
  - `/onboard/pending` is not reachable from outside the host
  - Operator provisions using `-RemoteShopifyTokenPath` (token never leaves
    the hardened host)
  - Provisioned tenant passes smoke check
  - Provisioned tenant sends first Telegram message
  - Callback rejects request with invalid HMAC
  - Callback rejects request with invalid or missing state token
  - Callback rejects request without a valid authorization code
  - Stopping the onboarding container does not affect running tenant containers
  - The merchant success page does not expose the token or any internal details

## Deployment Impact

- Runtime or infrastructure impact:
  - New Docker container on hardened host for onboarding web service
  - New Docker container on hardened host for HTTPS reverse proxy (Caddy or
    equivalent) unless one is already present
  - New mounted volume for token storage at `/srv/openclaw-onboarding/`
- Config or secret impact:
  - Shopify Partners app must be created with correct redirect URL and scopes
  - OAuth client credentials (Client ID + Client Secret) provisioned as secrets
    for the onboarding service container
- Observability impact:
  - Onboarding service container logs are the primary observability mechanism
    for MVP (no structured metrics or alerting yet)

## Rollback Plan

- Stop the onboarding service container — the OAuth flow becomes unavailable;
  merchants who have not yet completed OAuth are told to wait
- Existing tenants are unaffected — they do not depend on the onboarding service
  and their containers continue running independently
- Pending connections can be cleaned up by removing entries from the pending
  directory on the hardened host
- Shopify app authorization can be revoked from the Shopify Partner dashboard
  (operator action) or from the merchant's Shopify admin (merchant action)
- If the HTTPS reverse proxy was newly introduced, revert the proxy config to
  remove onboarding routes; tenant containers remain unaffected
- If the Shopify Partners app itself needs to be removed, uninstall it from the
  Partner dashboard; existing `shpat_` tokens that were already provisioned into
  tenant containers will continue working until Shopify revokes them or the
  merchant uninstalls the app from their store

## Notes / Discussion

- `[Claude] 2026-03-09T10:15:00Z` Initial draft. This packet targets
  `research/29` Stage 3 — the first customer-facing step in the onboarding
  chain. The key design choice is to automate only the Shopify OAuth token
  exchange (the hardest manual step and the one that exposes raw secrets) while
  keeping tenant provisioning operator-mediated via the validated WP-018 path.
  This means no modifications to `provision.ps1` or the host-local scripts —
  the onboarding service is a new, isolated component that stores tokens for the
  operator to pick up. The operator still controls who gets provisioned, when,
  and with what delivery configuration. The trade-off is that time-to-first-value
  includes operator response time, but for a small beta cohort this is
  acceptable and avoids introducing a public provisioning trigger. Important
  prerequisite: the operator must create a Shopify Partners app (not a per-store
  Custom App) that supports OAuth across multiple stores. The app is unlisted /
  not on the Shopify App Store. Delivery channel capture (automatic Telegram
  `/start` → chat ID detection) is deferred to keep this slice thin; the
  operator collects the chat ID from the merchant directly for now.
- `[Claude] 2026-03-09T10:45:00Z` Folded all three Codex feasibility
  clarifications into the packet body. (1) Token trust boundary: chose option
  (a) — a minimal additive `-RemoteShopifyTokenPath` parameter in
  `provision.ps1` (~5 lines) so the token stays server-side throughout. The
  operator never downloads the `shpat_` token to the workstation. This aligns
  with the hosted privacy model in `research/20` and the server-side secret
  handling direction in `research/08`/`research/09`. Updated Section 4, Out Of
  Scope, Affected Areas, and acceptance criteria 7/11/12/17 accordingly.
  (2) Pending endpoint: `/onboard/pending` is now explicitly localhost-only
  (`127.0.0.1`), reached via SSH tunnel or direct on-host `curl`. Removed the
  shared-secret-header option entirely. Updated Section 2, acceptance criterion
  9, tests, and deployment impact. (3) Post-exchange token verification: added
  subsection 2a requiring scope-set validation and a minimal shop identity API
  call before writing the pending token. Tokens that fail either check are not
  stored and the merchant sees an actionable error. Updated acceptance criterion
  6 and added two new test scenarios. Total acceptance criteria moved from 16 to
  18 to cover the new invariants.
- `[Codex] 2026-03-09T10:32:00Z` Feasibility review: direction is right, but I want three clarifications before approval. (1) Tighten the token trust boundary. The current handoff path says the operator downloads the stored `shpat_` token from the hardened host to the workstation and then feeds it into `provision.ps1`. That creates a second persistent secret copy on the workstation, which cuts against the hosted privacy model in `research/20` and the server-side secret handling direction in `research/08`/`research/09`. The packet should either (a) explicitly allow a minimal change to the provisioning path so a host-side token file can be consumed without copying it to the workstation, or (b) explicitly justify the workstation copy as a temporary beta exception and require deletion of the local token file immediately after provisioning. Right now that boundary is too loose. (2) Remove the idea of a publicly reachable operator pending endpoint protected only by a shared header. For this MVP, `/onboard/pending` should be localhost-only on the hardened host and reached via SSH tunnel or direct host access; there is no product reason to expose an operator queue endpoint publicly at this stage. (3) Add a post-exchange verification step before writing a pending token: after OAuth token exchange, the onboarding service should immediately verify the token against the expected shop and required read-only scopes (for example by checking the returned scope set and making one minimal shop identity call). Otherwise the packet can store unusable or mis-scoped tokens and only discover that later during provisioning. With those clarifications, it should be approval-ready.`
- `[Owner] 2026-03-09T13:18:00Z` Approved.`
- `[Codex] 2026-03-09T13:20:00Z` Starting implementation. Plan: add a minimal Node-based onboarding service under \`ops/onboarding/\`, keep OAuth token storage server-side on the hardened host, add the additive \`-RemoteShopifyTokenPath\` path to \`ops/provision.ps1\`, then prove the full callback -> pending -> provision flow on the hardened host with the existing workstation wrapper.`
- `[Codex] 2026-03-10T03:55:00Z` Implementation complete. Added a minimal onboarding service under `ops/onboarding/` with public `/onboard`, `/onboard/auth`, `/onboard/callback`, and host-loopback-only `/onboard/pending` paths, plus a dedicated Caddy config for HTTPS termination on the hardened host. Added the minimal `-RemoteShopifyTokenPath` parameter to `ops/provision.ps1` so the Shopify token can stay on the hardened host throughout provisioning. Live proof completed on the hardened host: OAuth redirect generated correctly, Shopify callback stored a verified pending token for `cleveruseful.myshopify.com` with all four required `read_*` scopes, provisioning created tenant `cleveruseful-beta` from `/srv/openclaw-onboarding/pending/cleveruseful-myshopify-com/shopify-token.txt`, smoke passed on `127.0.0.1:19790`, the pending entry was moved into `provisioned/`, and the first Telegram message was delivered from the new tenant (`messageId 28`). Safety checks also passed: `proof-owner` on the hardened host remained healthy, the real owner host remained healthy, and public `/onboard/pending` remained blocked while host-local `/onboard/pending` returned the operator queue. Important real issues found: Shopify OAuth failed until the new redirect URI was released in the Partners app, Docker loopback publishing made the original remote-address check on `/onboard/pending` too strict, and the PowerShell tar-over-pipeline sync in `provision.ps1` corrupted the working-tree archive on the real path so the wrapper now uses a temporary tar file plus `scp` instead.`
- `[Codex] 2026-03-10T04:05:00Z` Addressed the final non-blocking review follow-up by adding `grant_options[]=offline` explicitly to the Shopify authorize URL in `ops/onboarding/server.mjs`, then rebuilt and restarted the onboarding container on the hardened host. Verified the live redirect now includes the offline grant parameter.`
- `[Owner] 2026-03-10T04:10:00Z` Final approval granted. Close and archive WP-019.`
