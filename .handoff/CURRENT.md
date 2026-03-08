# Current Work Packet

## Header

- Packet ID: WP-013
- Title: First Cloud OpenClaw Bridge Host
- Status: review-requested
- Gate: G1 production-like environment validation
- Owner: approved
- Driver agent: Codex
- Reviewer agent: Claude Code
- Parallel support agent: OpenCode (if needed for isolated investigation)
- Support scope: OpenCode may investigate provider CLI automation, ingress configuration, or remote smoke-check execution in parallel if assigned
- Research/design support: Claude Code
- Created: 2026-03-07T19:00:00Z
- Updated: 2026-03-08T03:50:00Z

## Problem

The deployment baseline (WP-011) and docs boundary (WP-012) are complete, but
every deployment so far has been local. There is no real remote environment where
the bridge stack has been deployed, operated, smoke-checked, or rolled back.

Without a real cloud host:

- the deploy/rollback runbooks in `docs/operations/` are unverified against a
  real remote environment
- webhook ingress has never been tested through a real public HTTPS path on a
  remote host
- the operational failure modes of remote deployment are unknown
- the team cannot learn what breaks when the bridge stack runs outside the dev
  machine
- coding agents (Codex, Claude Code, OpenCode) have no shared remote target to
  operate against

This blocks G1 gate evidence (research/12) and the production learning loop
(Phase B per research/28).

## Vision Link

- research/28 Phase A: "establish one repeatable, observable, production-like
  deployment path" — this packet completes Phase A by executing the path on a
  real remote host
- research/29: Stage 1 of the hosted beta rollout sequence — "prove one real
  remote deploy/operate/recover loop for the current bridge stack"
- research/29 access model: "the remote deployment must be operable by all three
  coding agents and by the human operator through the same secure, scriptable
  access path"
- research/20 Axiom 3: "Reliability beats novelty" — learn from a real
  deployment before expanding
- research/09 Section 5: gateway binds loopback, Tailscale or TLS reverse proxy
  for remote access, public ingress only for webhooks
- research/12: G1 gate requires production-like environment evidence

## Hypothesis

If we provision one real cloud host, deploy the current bridge stack to it, and
execute the full deploy/verify/rollback loop remotely, we will:

1. Validate that the runbooks work end-to-end on a real remote host
2. Discover operational failure modes that only appear outside the dev machine
3. Establish a shared remote target that all coding agents can operate
4. Produce the G1 gate evidence needed to proceed toward beta onboarding
5. Learn what the remote operational command surface actually needs before
   building multi-tenant infrastructure

## Thin-Slice Scope

This packet covers one cloud host, one deployment, one verification cycle, and
one rollback rehearsal. It does not build multi-tenant infrastructure or begin
the runtime transition.

### 1. Cloud provider selection

- Choose the cloud provider for the first bridge host
- Document the rationale (simplicity, scriptable CLI, webhook-capable ingress,
  low lock-in for a single learning host)
- Provision one host with the narrowest acceptable shape (smallest VM/VPS that
  runs Node.js 22+ and the OpenClaw gateway)

### 2. Remote access model

- Establish the access path for Codex, Claude Code, OpenCode, and the owner
- All four operate through one shared operator workstation context: shared SSH
  config, shared Tailscale session, shared provider CLI authentication where
  needed. No separate unmanaged cloud credentials per agent.
- Required properties (per research/29):
  - scriptable remote execution and file access
  - scriptable deployment, restart, smoke-check, log inspection, and rollback
  - credentials managed in a single operator environment
  - secure private access by default, public ingress only where required
- Recommended baseline: SSH + Tailscale for private ops, with provider CLI only
  where it improves automation materially
- Document the access model explicitly so all agents can use the same path

### 3. Deployment stack

- Choose the minimal deployment stack for the first bridge host:
  - bare VM + systemd, or VM + Docker Compose, or equivalent
- Deploy the current bridge stack following `docs/operations/deploy.md`:
  - clone the repo
  - install dependencies
  - configure `~/.openclaw/.env` and `~/.openclaw/openclaw.json`
  - register the plugin path
  - start the gateway
- Clear tsx cache and verify the gateway starts cleanly

### 4. Secrets and config on-host

- Inject runtime secrets on the remote host:
  - `OPENCLAW_GATEWAY_TOKEN`
  - `SHOPIFY_ADMIN_TOKEN` (shpat\_...)
  - `SHOPIFY_WEBHOOK_SECRET` (shpss\_...) if webhooks are enabled
- Verify the pre-flight validation (WP-011) catches misconfiguration on the
  remote host — intentionally misconfigure one secret and confirm startup fails
  with a clear error

### 5. Webhook ingress on the remote host

- Establish public HTTPS ingress for `/webhooks/shopify` on the remote host
- Keep all other gateway access private (loopback + Tailscale/SSH)
- Verify HMAC verification works against real Shopify webhook delivery
- Document the ingress model chosen (reverse proxy, Tailscale Funnel, or
  equivalent)

### 6. Remote smoke checks and verification

- Execute `scripts/smoke-check.sh` against the remote gateway
- Verify all checks pass: shopify.ping, shopify.status (connectionOk), cron
  installation, shopify.testConnection
- Document any failures or differences from the local dev environment

### 7. Rollback rehearsal on the remote host

- Execute the rollback procedure from `docs/operations/rollback.md` on the
  remote host
- Verify the gateway restarts with the previous revision
- Run `scripts/smoke-check.sh` after rollback and confirm all checks pass
- Document the rollback outcome

### 8. Operational command surface documentation

- Document the remote operational commands that worked:
  - deploy, restart, smoke-check, logs, rollback
- Note any commands that required adaptation for the remote environment
- This becomes the baseline remote ops reference for future packets

## Out Of Scope

- Multi-host or multi-tenant provisioning
- Container orchestration (Kubernetes, ECS, etc.)
- Control-plane introduction
- Runtime migration or Shopify core extraction
- New feature development
- Onboarding web app or OAuth automation
- SLO/SLI instrumentation beyond smoke checks
- Eval harness or regression suite
- Permanent infrastructure — this is a learning host, not the final architecture

## Affected Areas

- Files:
  - `docs/operations/deploy.md` (may need minor updates based on remote findings)
  - `docs/operations/rollback.md` (may need minor updates based on remote findings)
  - `scripts/smoke-check.sh` (may need minor updates for remote execution)
  - New: `docs/operations/remote-host.md` or equivalent (remote access and ops
    documentation)
- Systems:
  - One new DigitalOcean VM/VPS (`openclaw-bridge-wp013`)
  - OpenClaw gateway on the remote host
  - Shopify Admin API (token validation from the remote host)
  - Shopify webhook delivery to the remote host's public ingress
  - SSH/Tailscale access from the operator workstation
- Trust boundaries:
  - New: remote host with gateway token and Shopify API token
  - New: public HTTPS ingress for webhook delivery (restricted to
    `/webhooks/shopify`, HMAC-verified)
  - Gateway remains loopback-bound; private access via Tailscale/SSH
  - No new cross-tenant boundaries (single-tenant learning host)

## References

### Internal

- Relevant `research/` docs:
  - `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` — rollout sequence, access model, WP-013 decision checklist
  - `research/28-execution-roadmap-and-program-plan.md` — Phase A completion, immediate next step
  - `research/08-production-deployment.md` — deployment architecture, SLOs
  - `research/09-security-and-access.md` — secrets model, trust boundaries, gateway security, hardening checklist
  - `research/12-execution-gates-beta-learning-ai-agents.md` — G1 gate criteria
  - `research/18-production-architecture-and-migration-path.md` — bridge runtime context
- Relevant `docs/` docs:
  - `docs/operations/deploy.md` — deployment runbook (to be executed on remote host)
  - `docs/operations/rollback.md` — rollback procedure (to be rehearsed on remote host)
  - `docs/engineering/10-development-loop.md` — thin-slice development flow
  - `docs/engineering/11-definition-of-ready.md`
  - `docs/engineering/12-definition-of-done.md`
- Relevant local code:
  - `scripts/smoke-check.sh` — operator smoke-check script (to be run remotely)
  - `extensions/shopify-assistant/index.ts` — pre-flight validation (to be verified remotely)

### External

- Official docs:
  - Cloud provider documentation (provider TBD)
  - Tailscale documentation (Tailscale Serve, Funnel, SSH)
  - Shopify webhook delivery documentation
- Reference repos or examples: none required
- Other supporting sources: none

## Acceptance Criteria

- [ ] One cloud host is provisioned and accessible via SSH from the operator
      workstation
- [ ] The host is classified as an internal staging/learning host (not a
      customer-facing tenant) and that classification is documented
- [ ] The cloud provider choice and rationale are documented
- [ ] The deployment stack choice is documented (bare VM + systemd, Docker
      Compose, or equivalent — with rationale)
- [ ] The secrets model is documented (where secrets live, how they are injected,
      how operators rotate them)
- [ ] The ingress model is documented (how webhooks are exposed, what remains
      private, reverse proxy or Funnel or equivalent)
- [ ] The remote access model is documented and all coding agents can reach the
      host through the same path
- [ ] The current bridge stack is deployed to the remote host following
      `docs/operations/deploy.md`
- [ ] Pre-flight validation catches intentional misconfiguration on the remote
      host (startup fails with a clear error)
- [ ] `scripts/smoke-check.sh` passes on the remote host (shopify.ping,
      shopify.status, shopify.testConnection)
- [ ] Webhook ingress is operational: public HTTPS restricted to
      `/webhooks/shopify`, HMAC verification works against real Shopify delivery
- [ ] The rollback procedure from `docs/operations/rollback.md` has been
      executed on the remote host and verified with smoke checks
- [ ] The remote operational command surface is documented (deploy, restart,
      smoke-check, logs, rollback)
- [ ] Any runbook updates needed based on remote findings are applied to
      `docs/operations/deploy.md` and `docs/operations/rollback.md`
- [ ] No new OpenClaw-specific coupling is introduced

## Tests And Evals

- Tests to add or update:
  - No product-code changes required by default — this packet is operational.
    Minor fixes to ops docs (`docs/operations/`), scripts (`scripts/`), or
    `scripts/README.md` are in scope if real-host friction reveals them, without
    requiring a separate packet split.
  - If `scripts/smoke-check.sh` requires changes for remote execution, update
    `scripts/README.md` accordingly
- Evals or scenarios to add or run:
  - None for this slice
- Manual smoke checks (all performed on the real remote host):
  - Deploy to the remote host following the runbook
  - Run `scripts/smoke-check.sh` remotely and verify all checks pass
  - Intentionally misconfigure a secret and verify startup fails with a clear
    error on the remote host
  - Trigger a Shopify webhook and verify delivery + HMAC validation on the
    remote host
  - Execute the rollback procedure and verify the previous state is restored
  - Run `scripts/smoke-check.sh` after rollback and verify all checks pass

## Deployment Impact

- Runtime or infrastructure impact:
  - One new cloud VM/VPS is provisioned (monthly cost TBD by provider selection)
  - The remote host runs the same bridge stack as the local dev environment
  - No changes to the local development setup
- Config or secret impact:
  - Remote host has its own `~/.openclaw/.env` and `~/.openclaw/openclaw.json`
  - Remote secrets are the same keys as local (OPENCLAW_GATEWAY_TOKEN,
    SHOPIFY_ADMIN_TOKEN, optionally SHOPIFY_WEBHOOK_SECRET) but with
    host-specific values
  - No config schema changes
- Observability impact:
  - Smoke-check output on the remote host provides operational visibility
  - `journalctl` or equivalent log access on the remote host
  - No OTel or structured logging changes

## Rollback Plan

This packet is operationally reversible:

1. **Cloud host**: Can be deprovisioned (destroyed) at any time. No persistent
   state needs to survive beyond the learning cycle.
2. **Code changes**: Any runbook updates are documentation-only and can be
   reverted.
3. **Secrets**: Remote host secrets are independent of local secrets. Destroying
   the host removes the secret exposure surface.
4. **Ingress**: Public webhook ingress is removed when the host is deprovisioned
   or Tailscale Funnel is reset.
5. **Cost**: A single small VM can be stopped or destroyed to eliminate ongoing
   cost immediately.

Worst-case rollback: destroy the cloud host, revert any documentation changes.

## Notes / Discussion

- `[Claude] 2026-03-07T19:00:00Z Drafted WP-013 from BACKLOG.md. This is the first real remote deployment packet — it completes Phase A by executing the deploy/verify/rollback loop on a real cloud host. The six decision points from research/29 (provider, access, stack, secrets, ingress, ops surface) are each explicit scope items. The packet stays thin: one host, one deployment, one verification cycle, one rollback rehearsal. No multi-tenant work, no runtime migration, no control plane. The provider choice is intentionally left to the implementor's feasibility review — the packet defines the selection criteria but does not prescribe the answer. Ready for Codex feasibility review.`
- `[Codex] 2026-03-07T20:08:00Z Feasibility review: packet is directionally correct and implementable as the first real bridge-host deployment, but I want three clarifications before owner approval. First, the acceptance criteria should explicitly require documented decisions for the deployment stack, secrets model, ingress model, and target environment classification (internal staging/learning host, not first customer tenant); those are in scope now but not all appear in the done definition. Second, "no code changes expected" should be softened to "no product-code changes required by default" so small ops-doc or smoke-check/script fixes discovered on the real host do not force an artificial packet split. Third, the access-model wording should make clear that Codex, Claude Code, OpenCode, and the owner are expected to operate the host through one shared operator workstation context (shared SSH config, shared Tailscale session, shared provider CLI context where needed), not through separate unmanaged cloud credentials per agent. Once those clarifications are folded in, the packet should be approval-ready.`
- `[Claude] 2026-03-07T20:15:00Z Addressed all three Codex clarifications: (1) acceptance criteria now explicitly require documented decisions for deployment stack, secrets model, ingress model, and environment classification as internal staging/learning host; (2) tests/evals section now says "no product-code changes required by default" with minor ops-doc and script fixes explicitly in scope if real-host friction reveals them; (3) access model scope item now explicitly states all four parties operate through one shared operator workstation context (shared SSH config, shared Tailscale session, shared provider CLI auth) with no separate unmanaged credentials per agent. Packet is ready for Owner approval.`
- `[Codex] 2026-03-07T20:32:00Z Implementation started. Feasibility discovery from the shared operator workstation context: ssh.exe and tailscale.exe are available locally, and gcloud is installed with GOOGLE_CLOUD_PROJECT=gen-lang-client-0929054452 set in the environment. That makes GCP the narrowest viable first-host candidate under the packet criteria (scriptable CLI, low lock-in for a single VM, straightforward Tailscale private access). Current blocker: gcloud auth refresh fails with invalid_grant, so I cannot provision the new VM until the operator refreshes cloud auth or provides an alternate already-authenticated provider path. No other cloud CLIs or credentials were found in the current workstation context. Pending unblock, the intended stack is one small GCE VM (internal staging/learning host), private ops via Tailscale + SSH, gateway bound to loopback, and public HTTPS ingress only for /webhooks/shopify.`
- `[Codex] 2026-03-07T20:32:00Z Implementation started. Feasibility discovery from the shared operator workstation context: ssh.exe and tailscale.exe are available locally, and gcloud is installed with GOOGLE_CLOUD_PROJECT=gen-lang-client-0929054452 set in the environment. That makes GCP appear locally reachable, but this note should not be treated as the provider decision. Packet intent requires provider and stack selection from project-fit research first, then workstation auth/provisioning. Current blocker from the local context check remains true: gcloud auth refresh fails with invalid_grant, so the existing GCP context cannot be used without operator re-auth.`
- `[Codex] 2026-03-07T20:46:00Z Provider/stack/access research update: the decision basis for WP-013 should be project fit, not existing local cloud CLIs. Against the packet criteria and research/29 (simplicity, scriptable operations, private access first, low lock-in, one-host learning deployment), the current shortlist is: (1) DigitalOcean Droplet as the recommended first-host provider, (2) Hetzner Cloud as the low-cost alternative, (3) GCP Compute Engine as the stronger-enterprise but higher-ceremony fallback, while Fly.io/Railway-style platforms are a worse fit for this packet because they add platform opinionation before we have even proven the first raw bridge host. Recommended stack: one Ubuntu VM/VPS, direct process deployment with systemd for the gateway, Tailscale + SSH for private operator access, and a small reverse proxy boundary for public webhook ingress only. Recommended ingress: stable public HTTPS path using a normal reverse proxy/domain boundary for /webhooks/shopify, with Tailscale Funnel acceptable only as a temporary learning fallback if domain setup would otherwise block the packet. Recommended secrets model for this learning host: env-file based injection under a dedicated host user with strict file permissions and documented rotation steps, staying consistent with the current bridge stack while remaining easy to replace later. Implementation is now blocked not by architecture uncertainty, but by the need for an actual authenticated provider path for the chosen provider (for example, a DigitalOcean PAT/doctl session or equivalent).`
- `[Codex] 2026-03-07T20:56:00Z DigitalOcean path prepared on the shared operator workstation: doctl 1.151.0 is installed and a dedicated SSH keypair for the bridge host was created at %USERPROFILE%\\.ssh\\openclaw_bridge_do_ed25519(.pub). The remaining unblock is DigitalOcean API authentication in this workstation context so I can register the SSH key and provision the learning host.`
- `[Codex] 2026-03-08T03:50:00Z Implementation complete and ready for Claude review. Proven on the real host: DigitalOcean Ubuntu learning VM provisioned and reachable over shared SSH workstation access; OpenClaw installed under dedicated user \`openclaw\`; gateway running via user systemd unit on loopback; public HTTPS ingress restricted to \`/webhooks/shopify\` via Caddy; remote smoke-check passes; webhook subscriptions were created successfully against the real Shopify store; a correctly signed webhook request sent through the public ingress returned \`200 ok\` and was recorded in the remote audit log; bad env-backed webhook secret now fails plugin registration synchronously with explicit log output and leaves plugin tools unavailable; rollback rehearsal succeeded using a host-side archive snapshot restore and post-rollback smoke-check pass. Required code/doc fixes discovered during host work: OpenClaw \`registerService\` expects \`id\` not \`name\`; \`scripts/smoke-check.sh\` needed a Bash default-argument fix and gateway response-envelope unwrapping; env-backed secret validation needed a synchronous register-path preflight to make host misconfiguration fail at plugin registration time. Important limitation to review explicitly: the current Shopify app token is read-only (\`read_products\`, \`read_orders\`, \`read_inventory\`, \`read_customers\`), so this packet could prove live webhook subscription registration plus public signed ingress + audit processing, but it could not programmatically force a genuine Shopify-originated delivery event without broader app scopes or manual store-side action.` 
- `[Codex] 2026-03-08T04:21:00Z Post-review live-store confirmation: after the owner created a real test order in \`cleveruseful.myshopify.com\`, the remote audit log recorded both \`orders/updated\` and \`orders/create\` as processed on the learning host. That closes the remaining webhook-ingress question with a genuine Shopify-originated delivery, not just a locally signed ingress proof. Follow-up verification showed the downstream debounced sync path also completed successfully: a later \`snapshot_refresh\` / \`sync\` audit pair was recorded at \`2026-03-08T04:22:13Z\` and the latest snapshot advanced to include the new order. The observed delay is a timing characteristic of the current design, not a bug: the debounce window is 2 minutes and the host poller also runs every 2 minutes, so webhook-driven snapshot refresh can take up to roughly 4 minutes depending on timing.` 
