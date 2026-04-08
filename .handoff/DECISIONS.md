# Decision Log

Append-only. Once a decision is recorded here, it stands unless the owner
explicitly reopens it. Format: date, decision, rationale, participants.

---

## Decisions

### D001 — Collaboration process established (2026-03-03)

**Decision:** Adopt the three-party consensus workflow (Claude Code + Codex + Owner)
with `.handoff/` as the shared coordination layer.

**Rationale:** Clear role separation (planner/reviewer vs implementor/reviewer vs approver),
filesystem-based handoff works for both agents, consensus requirement prevents
misaligned work.

**Participants:** Claude Code, Owner

**Status:** Historical. Superseded in part by D003, which formalizes the current
four-party workflow with OpenCode included explicitly.

### D002 — Engineering operating system established (2026-03-06)

**Decision:** Use a lightweight file-based engineering system with three layers:
`research/` for strategy and doctrine, `docs/engineering/` for working rules,
and `.handoff/` for active coordination, reviews, releases, and work packets.

**Rationale:** The project now has enough research and multiple coding agents
working in the same repo. A small operating system is needed so development stays
aligned with the vision, uses external sources deliberately, ships thin slices,
and preserves review, deployment, and release discipline without creating heavy
process overhead.

**Participants:** Codex, Owner

### D011 — WP-022 treats webhook cleanup as app-owned API inventory first and uses a 14-day standby soak gate for learning-host disposition (2026-03-10)

**Decision:** For the post-migration stabilization phase, treat Shopify webhook
cleanup as an app-owned Admin API operation: inventory the current app-visible
subscriptions first, verify active topic coverage, then delete only the stale
subscriptions owned by the current app credentials. In parallel, treat the
learning host as rollback standby with explicit exit criteria rather than
indefinite retention: a 14-day soak beginning on `2026-03-10`, with
decommission-planning eligibility only if the hardened host remains stable
through the full soak.

**Rationale:** `WP-022` proved that the current owner app token could both list
and delete its own stale webhook subscriptions even with only the current
read-oriented commerce scopes. That allowed the noisy Tailscale and
learning-host subscriptions to be removed cleanly without changing host runtime
state. Separately, the learning host had become a fuzzy rollback artifact with
no decision gate. Making the soak period and criteria explicit turns standby
retention into a deliberate operator decision rather than drift.

**Participants:** Codex, Owner

### D012 — Harness retrofit adds implementation-phase doctrine and the first repo-local enforcement layer (2026-03-25)

**Decision:** Extend the existing engineering operating system with three new
docs (`15-implementation-development-principles`, `16-first-principles-and-design-thinking`,
`17-mechanical-enforcement`), retrofit the shared work-packet template to
capture user job / UX constraint / root constraint / assumptions / smallest
learning slice, and adopt a first enforcement layer of repo-local Python checks
plus a GitHub Actions workflow.

**Rationale:** The repo already had strong doctrine and durable logs, but the
implementation-era expectations were still partly implicit. The missing docs and
checks created a gap between "the repo says packets matter" and "the repo can
guide and validate packet quality consistently." The retrofit closes that gap
without replacing the established OpenClaw / Shopify operating truth or the
existing four-party workflow. The enforcement layer is intentionally lightweight:
it validates structure and obvious hygiene, allows the valid idle state of "No
active work packet.", and leaves nuanced architecture judgment to review.

**Participants:** Codex, Owner

### D003 — Formal four-party development workflow established (2026-03-06)

**Decision:** Use a four-party repo-level workflow with Claude Code as the
default planner/reviewer, Codex as the default implementor/integrator, OpenCode
as the default parallel execution/investigation lane, and Owner as final approver.
OpenCode may use its own internal agent system, but those subagents do not count
as separate repo-level participants.

**Rationale:** The project now uses multiple coding agents in the same repo and
must be resilient across fresh sessions. The repo-level ownership model needs to
be explicit in files, not only in conversation memory. This keeps planning,
implementation, review, and parallel support clear while preserving the rule
that only one agent owns the main code path at a time.

**Participants:** Codex, Owner

### D004 — WP-013 first bridge host provider and access model established (2026-03-07)

**Decision:** Use DigitalOcean as the provider for the first cloud OpenClaw
bridge host in WP-013. The host shape is one small Ubuntu VM/Droplet, deployed
as a direct process with `systemd`, operated privately through Tailscale + SSH,
with the OpenClaw gateway bound to loopback and public HTTPS ingress exposed
only for `/webhooks/shopify`.

**Rationale:** WP-013 is a bridge-host learning packet, not the final hosted
platform. The first host should therefore optimize for low ceremony, scriptable
CLI/API operations, low lock-in, and a plain VM trust boundary that keeps the
current OpenClaw bridge stack understandable. DigitalOcean is the narrowest fit
for those criteria in this stage. Hetzner remains the low-cost fallback, and
more opinionated platforms like Fly.io or Railway are intentionally deferred
until the first raw bridge-host loop is proven.

**Participants:** Codex, Owner

### D005 — WP-013 learning host deployment model validated (2026-03-08)

**Decision:** The first cloud learning host runs on a DigitalOcean Ubuntu VM as
an internal staging environment, with the OpenClaw gateway managed by a user
`systemd` unit, the repo deployed by operator-pushed archive sync, public HTTPS
exposed only for `/webhooks/shopify` through Caddy, and rollback performed by
restoring host-side release snapshots.

**Rationale:** This is the simplest deployment shape that was actually proven on
the shared operator workstation path. The host can be operated consistently by
all agents through the same SSH-based access path, the bridge stack remains
understandable, and the rollback mechanism matches the real private-repo
deployment method used on the host. Tailscale remains the intended longer-term
private-ops path, but direct SSH is the currently validated fallback for this
learning environment.

**Participants:** Codex, Owner

### D006 — WP-015 tenant template uses OpenClaw profile + user service on the current host (2026-03-08)

**Decision:** For the current DigitalOcean learning host, the repeatable
tenant template uses one OpenClaw named profile per tenant, one tenant-specific
app copy, one tenant-specific user `systemd` service, one loopback port per
tenant, and one tenant-specific env/config/state path. The owner tenant remains
on the existing default profile; the disposable `WP-015` test tenant was
created and removed on this template without migrating the owner tenant.

**Rationale:** The current host could not support the stronger isolation options
cleanly in this packet: no passwordless `sudo`, no existing Docker/Podman
runtime, unsupported user-service mount namespacing, and failed rootless
`unshare --map-root-user` remapping. The chosen profile-plus-service boundary
was therefore the narrowest repeatable option that still produced distinct
gateway processes, ports, gateway tokens, env/config paths, and state paths
without degrading the owner tenant on the small `s-1vcpu-2gb` host. This is a
bridge-stage hosted template, not the final production isolation model.

**Participants:** Codex, Owner

### D007 — WP-016 proves the stronger tenant boundary on a separate hardened Docker host (2026-03-08)

**Decision:** Use a separate hardened DigitalOcean host with Docker as the
first proven host-level tenant isolation boundary. On that host, each tenant
runs in its own container, on its own Docker network, with its own mounted
tenant home, env file, gateway token, and published loopback port. The current
owner host remains untouched in this packet.

**Rationale:** WP-015 documented that the current owner host could not cleanly
support a stronger host-level boundary. The strongest practical next step that
could be proven on a real host without risking the working owner tenant was
therefore a separate hardened host. This matches the research/09 north-star
more closely than the profile-based template: the disposable `proof-test`
tenant could not read `proof-owner` files from inside its boundary, could not
see `proof-owner` processes in its PID namespace, and could not reach the
other tenant directly over the network because the tenants were placed on
separate Docker networks. The owner tenant on the original learning host
continued to pass smoke checks and Telegram delivery while the hardened proof
ran.

**Participants:** Codex, Owner

### D008 — WP-019 keeps Shopify OAuth tokens server-side on the hardened host (2026-03-10)

**Decision:** Use a minimal onboarding service on the hardened host to perform
Shopify OAuth, verify the returned token and scopes, store the resulting
`shpat_` token only on the hardened host under
`/srv/openclaw-onboarding/pending/<store>/`, and hand it off into the existing
provisioning flow through a host-side `-RemoteShopifyTokenPath` parameter in
`ops/provision.ps1`. The operator queue endpoint `/onboard/pending` is exposed
only on host loopback and remains inaccessible from the public internet.

**Rationale:** This is the thinnest onboarding slice that productizes store
connection without weakening the hosted privacy model. Merchants no longer need
to create Custom Apps or handle raw admin tokens, and the operator no longer
needs to copy the token back to the workstation before provisioning. The token
stays server-side from OAuth callback -> pending storage -> tenant `.env`
generation, while tenant provisioning and merchant notification remain
operator-mediated through the already validated hardened-host workflow.

**Participants:** Codex, Owner

### D009 — WP-020 uses explicit loopback allowedOrigins for hardened-host Control UI (2026-03-10)

**Decision:** Replace
`gateway.controlUi.dangerouslyAllowHostHeaderOriginFallback=true` on the
hardened host with explicit per-tenant
`gateway.controlUi.allowedOrigins = ["http://127.0.0.1:<port>", "http://localhost:<port>"]`,
where `<port>` is the tenant's published loopback port on the hardened host.

**Rationale:** This closes the last documented bridge-stage security workaround
on the hardened host while preserving operator Control UI access over SSH
tunnel. The real host proved that OpenClaw accepts explicit allowed origins for
non-loopback Control UI, that existing tenants remain healthy after config
regeneration, and that a newly provisioned disposable tenant receives the safe
model automatically. Host-header fallback is no longer required on active
hardened-host tenants.

**Participants:** Codex, Owner

### D010 — WP-021 reuses `proof-owner` as the live hardened-host owner tenant and keeps the learning host on standby (2026-03-10)

**Decision:** Complete owner migration by updating the existing hardened-host
`proof-owner` tenant in place with the real owner store/config/secrets, exposing
owner webhook ingress through the repo-managed `ops/onboarding/Caddyfile`,
moving the learning host into stopped-gateway standby, and keeping that learning
host available only as a rollback target. The managed owner bot identity is
rotated to the replacement owner bot so the managed hosts no longer compete for
the original token.

**Rationale:** `proof-owner` already matched the real owner Shopify store and
token, so reusing it avoided allocating a second owner port/container and kept
the cutover narrow. The hardened host is now the validated target boundary for
managed beta: container-per-tenant isolation, repo-managed ingress, scripted
tenant lifecycle, onboarding, and explicit loopback Control UI origins are all
on the same operational shape. The learning host is still retained because it
provides a fast rollback path, but it no longer needs to be the active owner
runtime. During execution, the Shopify token's read-only scopes prevented a
programmatic real-store mutation to force a webhook event, so webhook-path proof
used a valid HMAC-signed synthetic Shopify callback after the hardened-host
subscriptions were registered.

**Participants:** Codex, Owner

### D013 — Shopify onboarding uses developer-owned app OAuth as the mainline path; merchant-created custom-app credentials are fallback-only for constrained pilots (2026-03-26)

**Decision:** Keep the long-term onboarding architecture centered on a
developer-owned Shopify app identity (custom-distribution in constrained cases,
public-distribution after review for broader merchant installs) with backend-held
`client_id` / `client_secret` and normal install/OAuth continuation. Do not make
merchant-pasted app credentials the primary product flow. Allow a separate,
high-touch fallback lane where a constrained design partner creates a custom app
in their own store and provides credentials manually, but treat that only as a
temporary pilot tactic.

**Rationale:** The product vision is website-first onboarding with Shopify as a
permission/trust gateway, not a setup wizard that teaches each merchant to build
their own app integration. In the scalable path, the merchant should click
install/connect, Shopify should launch or return with the store context, and the
backend should continue OAuth using our app identity automatically. That keeps
the UX coherent and matches the long-term public-beta shape. The custom-app
credential lane is still useful for founder dogfooding, technical design
partners, and tiny constrained pilots, but it is operationally heavy, easy to
misconfigure, and not a valid substitute for the real distribution strategy.

**Participants:** Codex, Owner

### D014 — Adopt composite runtime architecture with Hermes as primary runtime surface (2026-03-30)

**Decision:** Adopt the composite runtime architecture defined in research/35.
Hermes Agent is the primary runtime surface. OpenClaw is retained as a reference
baseline and rollback target, not as a parallel implementation. Every new
infrastructure layer (policy broker, Temporal workflows, PydanticAI tool
contracts, audit/event model) must be runtime-neutral by design. Shopify app
distribution work (WP-029, WP-030) is paused until the composite architecture
is tested end-to-end as a personal product on the cloud instance.

Key rules:
- One primary runtime (Hermes)
- One compatibility target (OpenClaw — reference only, no new feature work)
- Zero duplicated business logic
- All infrastructure layers connect through typed service boundaries, not runtime internals
- OpenClaw feature work is frozen except critical fixes

**Rationale:** The three runtime evaluations (research/33, 34, 35) converged on
a composition model: keep the best product surface (Hermes — 15+ messaging
platforms, built-in cron/webhooks, skills system, MIT license, OpenClaw migration
path) and build the missing trust/durability/control layers around it. Building
on Hermes rather than OpenClaw better validates that the infrastructure layers
are truly runtime-agnostic, and Hermes provides a richer personal product surface
for end-to-end self-testing. Two parallel full implementations were rejected as
doubling integration work, debugging surface, and ambiguity without proportional
value. The composite architecture makes a future runtime swap a bounded adapter
problem, not a second product build.

**Participants:** Claude Code, Codex, Owner

### D015 — Hermes and OpenClaw run on separate hosts; current hardened host paused during Hermes proof (2026-03-30)

**Decision:** Hermes must be deployed on a dedicated host, not co-located with
the existing OpenClaw hardened host. The current hardened host should be shut
down temporarily (not destroyed) while Hermes proof work runs on the new host.
The two runtimes must not share a host during the WP-032 proof phase.

Operational implications:
- Provision a new host for Hermes + Temporal proof work
- Stop (not destroy) the current hardened host's containers/services
- Keep the hardened host's droplet/VM intact for rollback
- The runtime-neutral contract seam between Hermes and TypeScript domain logic
  is validated on the Hermes host, not cross-host to OpenClaw
- Rollback means: stop Hermes host, restart hardened host services

**Rationale:** Co-locating Hermes with OpenClaw on a host that already fails
the memory headroom check (1.1 GiB available of 3.8 GiB total, five live
containers, ~1.76 GiB consumed by paused non-owner tenants) would compromise
both the proof and the existing baseline. Separate hosts ensure the Hermes
proof is clean, the OpenClaw rollback path stays intact without entanglement,
and the runtime-neutral seam is genuinely network-separable rather than
accidentally localhost-coupled. The hardened host is paused, not destroyed,
preserving the validated rollback target required by D014.

**Participants:** Claude Code, Owner

### D016 — Hermes surface should use broad capability families and tiered runtime power, not one narrow tool per question or permission (2026-04-01)

**Decision:** The owner-facing Hermes surface should move away from a
point-tool model (`one question -> one tiny tool`) toward a small set of broad,
composable capability families that Hermes can chain agentically during normal
conversation. Shopify permissions are backend authority constraints, not the
unit of surface design. New read-only store access should therefore be exposed
through brokered capability families such as search, list, get, metrics,
changes, attention, and later approval-gated action, rather than through a
separate thin tool for every permission or user phrasing.

Hermes should also be allowed to use more of its native agentic runtime
strengths through tiered tool profiles:

- `store_read`: brokered Shopify/domain reads only
- `workspace_research`: repo/docs/files with no store-secret authority
- `web_research`: sandboxed browser/search for external context
- `operator_execute`: approval-gated durable actions through the broker and
  Temporal

Key rules:
- do not give Hermes raw Shopify tokens or arbitrary raw GraphQL authority
- do not design the product surface around one tool per permission
- keep backend execution deterministic and allowlisted even when the surface is
  flexible
- keep writes, approvals, and long-running side effects outside the Hermes
  process
- use broad safe primitives plus broker policy, not runtime neutering, as the
  main way to preserve trust boundaries

**Rationale:** WP-032 through WP-034 proved the trust architecture, but live
owner use during WP-035 showed that a narrow brokered tool surface still feels
like a careful query bot rather than an agentic operator. The product needs to
feel like Hermes is investigating the store, preparing next steps, and using
its runtime strengths, while the actual data access and side effects remain
constrained by the broker/domain/workflow layers. The right pattern is
"agentic at the surface, deterministic at the boundary," implemented through
broad capability families and tiered runtime power rather than a proliferation
of tiny tools.

**Participants:** Codex, Owner

### D017 — Operator product program shape and sequencing for WP-036 through WP-039 (2026-04-01)

**Decision:** Lock the following program shape for the operator product phase
that follows WP-035. Each packet has one primary unlock and a clear success
test. The sequence prioritizes continuity and voice (what makes the product
feel alive) over raw capability breadth (what makes the product cover more
questions).

| Packet | Focus | Primary unlock |
|--------|-------|----------------|
| WP-036 | Operator voice, proactive brief, cross-session continuity | "Ownerbot remembers what it told me and follows up" |
| WP-037 | Broad read-surface expansion (metrics, changes, get) + tool routing eval | "I can ask about anything in the store" |
| WP-038 | Tiered runtime power (workspace + web research) with per-tier threat models | "Ownerbot can research beyond the store" |
| WP-039 | First approval-gated action loop through broker + Temporal | "Ownerbot prepares actions and waits for my go" |

Key sequencing rules:

1. **Continuity before breadth.** Cross-session state and brief-to-chat
   handoff come before adding new read families. The partner feeling depends
   more on the assistant remembering what it said than on covering more
   Shopify endpoints.

2. **Voice before tools.** SOUL template refinement with affirmative operator
   personality is the first milestone of WP-036, not a side effect of later
   work. The ecomclaw.co competitive gap is voice and initiative, not tool
   count.

3. **Brief as proactive investigation.** The daily brief should evolve from a
   formatted report into the output of a multi-tool investigation the
   assistant already ran. This is the highest-leverage surface for the
   "already working for you" feeling.

4. **Threat models before tier expansion.** Each new runtime tier
   (workspace_research, web_research) requires a 1-page practical threat
   model before shipping: what can go wrong, what's the blast radius, what
   mitigates it. Prompt injection from web content and accidental secret
   exposure from workspace files are the two specific risks that must be
   addressed.

5. **Concrete interaction scenarios replace fuzzy "alive" metrics.** Each
   packet defines 5-7 specific owner interaction scenarios that constitute
   success. "Feels more alive" is the direction, not the acceptance test.

6. **Tool routing eval before family expansion.** Before WP-037 adds new
   capability families, a lightweight eval (10-15 natural owner prompts,
   check whether Hermes picks the right tool(s)) must confirm that routing
   accuracy is above ~80%. If not, consolidate before expanding.

7. **One packet at a time.** The program shape is a plan, not a commitment.
   Each packet is approved individually. Later packets can be resequenced or
   replaced if earlier packets change the picture.

**Rationale:** The post-WP-035 direction discussion between Owner and Claude
Code identified that the biggest gap in the operator surface is not capability
breadth but continuity, voice, and proactive behavior. A well-voiced assistant
with cross-session memory and a strong brief feels more like a partner with 7
tools than a neutral bot with 12. The sequencing therefore pulls personality
and continuity forward (WP-036) and pushes broader data expansion and tier
widening back (WP-037/038). This also respects the trust boundary: each tier
expansion gets a threat model before it ships, and the approval-gated action
loop (WP-039) only lands after the read surface and research tiers are proven.

**Participants:** Claude Code, Owner

### D018 — Broader research freedom now takes priority over the first action loop (2026-04-02)

**Decision:** After the live `WP-038` dogfood rounds, the next program
priority shifts from "first approval-gated action loop" to "broader read and
investigation freedom." The owner-facing runtime is still too constrained and
does not yet feel agentic enough, even with the current store-read families,
workspace research, shallow web research, and bounded public-browser proof.

The sequence after `WP-038` is therefore updated:

| Packet | Focus | Primary unlock |
|--------|-------|----------------|
| WP-039 | Research freedom expansion across workspace + web + public browser | "Ownerbot can investigate broadly without feeling neutered" |
| WP-040 | First approval-gated action loop through broker + Temporal | "Ownerbot prepares actions and waits for my go" |

Program rules added by this decision:

1. **Research freedom before action authority.** The product should first feel
   genuinely capable at reading, browsing, comparing, and synthesizing before
   it is expanded into more write-path authority.

2. **Read autonomy can widen faster than execution autonomy.** The runtime may
   gain much more freedom to inspect the workspace, public web, and public
   pages while store writes, durable actions, and external side effects remain
   tightly brokered and approval-gated.

3. **Shallow search and deeper browser investigation are separate tiers.**
   Search/research lookup, direct public-page inspection, and later broader
   public-browser investigation should not be collapsed into one ambiguous
   "web" lane.

4. **The owner should not have to think in tool shapes.** Future surface work
   should bias toward a higher-level investigative lane that composes bounded
   reads more freely rather than exposing many narrow explicit tools.

**Rationale:** `WP-038` confirmed the architectural direction but also exposed a
product truth: the assistant still feels too constrained. The owner's
complaint was not about the trust boundary being wrong; it was that the
surface still cannot do enough. That means the next leverage point is broader
read/investigation autonomy, not early action-taking. The architecture remains
"agentic at the surface, deterministic at the boundary," but the surface now
needs more room to actually investigate before we ask it to execute.

**Participants:** Codex, Owner

### D019 — Capability freedom is general and dynamic; policy should constrain authority, not merchant question shapes or fixed source recipes (2026-04-02)

**Decision:** Reframe the post-`WP-038` product direction from a
research-specific widening effort to a general capability-freedom model across
all integrations and tool families. The owner-facing agent must be able to
handle arbitrary merchant questions and choose dynamically among whatever broad
read/investigation capabilities are relevant, rather than being limited to
predefined question classes, narrow scenario wrappers, or fixed source recipes.

The system should therefore be designed around two planes:

- **Read / investigate plane:** broad, dynamic, and agentic across allowed
  capability families (store reads, workspace/docs/code reads, public web
  lookup, public browser inspection, future analytics/support/CRM reads, etc.)
- **Action / authority plane:** narrow, explicit, brokered, approval-gated,
  and durable for anything that changes business state, uses authenticated
  third-party power, or creates side effects

Program rules added by this decision:

1. **Do not shape the product around prompt categories.** Merchants may ask
   any kind of question. The agent should decide how to investigate within its
   allowed capability classes instead of relying on one wrapper per scenario.

2. **Do not hardcode source recipes per prompt.** The controller may impose
   budgets, provenance rules, escalation rules, and stop conditions, but it
   should not require a fixed source list for each merchant question in
   advance.

3. **Security should constrain authority, not curiosity.** The safe boundary
   is achieved by controlling secrets, authenticated sessions, writes,
   side effects, and durable actions, not by making the owner-facing agent
   unable to read, compare, browse, or synthesize broadly.

4. **Capability families remain broad and composable.** Tool and integration
   design should continue to favor families such as `store_read`,
   `workspace_read`, `web_research`, `browser_research`, and later
   `action_request`, rather than a proliferation of narrow question-specific
   helpers.

5. **General orchestration policy is about budgets and provenance.** Step
   limits, time/cost budgets, source labeling, uncertainty handling, and
   escalation from shallow to deep inspection are valid policy controls. Fixed
   prompt-to-source mappings are not the intended long-term control surface.

**Rationale:** Live owner dogfood during `WP-038` showed a deeper product truth
than "the research lane is too narrow." The issue is broader: merchants will
ask arbitrary questions across the whole business, and the agent should not
feel limited to scenario-shaped prompts or predesigned source combinations. The
correct trust model is therefore not "limit what kinds of questions the agent
can pursue," but "let the agent investigate widely while tightly constraining
what authority it can exercise." This preserves the architecture principle
"agentic at the surface, deterministic at the boundary" while making the
surface meaningfully more capable.

**Participants:** Codex, Owner

### D020 — Dual-runtime parity is now a product requirement, with runtime-neutral core and adapter-specific parity tracking (2026-04-03)

**Decision:** The product should no longer be planned as Hermes-primary with
OpenClaw merely retained as a passive rollback/reference runtime. The durable
goal is now dual-runtime parity: Hermes and OpenClaw should both be able to run
the same core business capabilities through the shared broker/domain/workflow
layers, with runtime-specific behavior isolated to adapter layers.

This does **not** mean building two unrelated products. It means:

- one capability model
- one runtime-neutral core
- one parity matrix for Hermes and OpenClaw adapters
- one explicit record of what is implemented where

Program rules added by this decision:

1. **Classify every major capability by layer.** Future capability work should
   identify:
   - runtime-neutral core
   - Hermes adapter status
   - OpenClaw adapter status
   - parity gaps

2. **Do not bury runtime-specific behavior inside core business logic.** Any
   runtime-specific routing, memory/session behavior, plugin registration, or
   UX shaping should stay adapter-local.

3. **Packets should describe parity implications.** Even if implementation is
   still single-runtime for a thin slice, the packet should say whether it is:
   - runtime-neutral only
   - Hermes-only adapter work
   - OpenClaw-only adapter work
   - or parity-closing work

4. **Rollback remains valid but is no longer the only OpenClaw role.**
   OpenClaw is still a rollback path today, but parity work is now part of the
   forward product plan, not just a future contingency.

**Rationale:** The recent product reset and runtime research made two things
clear. First, the durable value of the project lives above any one runtime.
Second, the owner explicitly wants both Hermes and OpenClaw implemented with
the full capability model rather than treating one runtime as the only serious
surface. Formalizing parity as a product requirement prevents the repo from
drifting back into runtime-specific product design while preserving the
"agentic at the surface, deterministic at the boundary" architecture.

**Participants:** Codex, Owner

### D021 — Track latest stable Hermes and OpenClaw releases continuously, and treat changelog analysis as part of engineering doctrine (2026-04-03)

**Decision:** The repo should track the latest stable Hermes and OpenClaw
versions continuously. Release/changelog review is now part of normal
engineering doctrine, not ad hoc research.

Program rules added by this decision:

1. **Use latest stable by default.** New packets and implementations should
   assume the latest stable runtime versions unless a packet explicitly pins an
   older version for a justified reason.

2. **Review changelogs regularly.** Hermes and OpenClaw changelogs/releases
   should be reviewed on an ongoing cadence and summarized in repo docs when
   they materially affect:
   - security
   - capability surface
   - migration/deprecation risk
   - runtime parity implications
   - packet feasibility

3. **Security-relevant runtime updates are urgent.** Security fixes and
   supply-chain hardening in either runtime should be applied with priority over
   non-critical feature work.

4. **Packets should mention runtime version assumptions.** Future packet drafts
   should note the runtime versions they assume or the runtime changes that make
   the packet more/less attractive now.

**Rationale:** Both Hermes and OpenClaw are evolving quickly, and recent work
already benefited from newer capabilities and fixes. The owner explicitly wants
the product to take advantage of runtime improvements rather than designing
around stale snapshots. Making runtime freshness a standing rule reduces drift
between product ambition and actual runtime capability.

**Participants:** Codex, Owner

### D022 — Official capability sourcing is mandatory in packet drafting and implementation planning (2026-04-03)

**Decision:** For any new capability or integration, the repo should evaluate
implementation options in this default order:

1. official built-in runtime capability
2. official plugin
3. official skill
4. official MCP server
5. official CLI
6. custom wrapper or custom integration

This sourcing ladder is now part of packet drafting and implementation planning.

Program rules added by this decision:

1. **Packets should state the chosen implementation method.** New capability
   packets should say why the chosen method is built-in, plugin, skill, MCP,
   CLI, or custom.

2. **Official sources come first.** The burden of proof is on custom work when
   a viable official option already exists.

3. **Runtime-specific official options still count.** A runtime-native built-in,
   plugin, or skill may be the right answer for one adapter even when the core
   capability remains runtime-neutral.

4. **Custom remains valid, but last in the ladder.** Domain-specific logic or
   missing ecosystem support may still require custom implementation; this
   decision simply makes the evaluation order explicit.

**Rationale:** Recent WP-038 work and adjacent runtime research showed that the
repo was not consistently checking official runtime capabilities, official
skills, MCP servers, or trusted CLIs before building custom wrappers. The owner
explicitly wants this evaluation to be part of research, packet drafting, and
implementation, so the repo can move faster while staying aligned with official
ecosystem improvements.

**Participants:** Codex, Owner

### D023 — Vision and user experience come first, with no artificial cap on ambition (2026-04-03)

**Decision:** The repo now explicitly reasons from the ideal operator product
surface downward. Vision, taste, merchant demand, and target user experience
come before architecture, control primitives, and implementation convenience.
There is no artificial cap on the product vision because of the current packet
shape, current implementation, or traditional software habits.

Program rules added by this decision:

1. **Start from the best operator experience we can justify.** Packet framing,
   research, and implementation should begin with the ideal merchant workflow
   and target product feel.

2. **Reduce implementation scope, not product imagination.** Thin slices are
   still required, but they should preserve ambitious end-state direction
   instead of shrinking the vision itself.

3. **Architecture follows the product, not the reverse.** Control layers,
   policy, workflow, observability, and privacy/security primitives should be
   justified by the product surface and exposed authority, not treated as the
   mandatory starting point for every packet.

4. **Merchant workflow beats tool-category planning.** Future packet planning,
   research, and reviews should be organized around operator workflows and
   merchant outcomes first, then map capabilities and integrations beneath
   that.

**Rationale:** Recent owner direction made the core problem explicit: the repo
was often thinking architecture-first, which produced a careful but limited
surface despite the strength of Hermes, OpenClaw, and the current agentic
ecosystem. The project should now work from the ideal operator product down to
the required implementation, not the other way around.

**Participants:** Codex, Owner

### D024 — Runtime-native first; custom architecture should be thin and added by proven need (2026-04-03)

**Decision:** Hermes and OpenClaw, plus their official ecosystem and adjacent
open-source building blocks, are now the default product operating system. The
repo should first use the full native capability surface of the runtimes and
existing official/OSS options, then add custom architecture only where the
product proves a real need for authority control, durability, privacy, or
reliability.

Program rules added by this decision:

1. **Use the runtime and ecosystem broadly first.** Built-ins, official
   plugins, official skills, official MCP servers, official CLIs, and proven
   OSS layers are the default path for new capability work.

2. **Custom architecture is for the authority plane.** The main reasons to add
   bespoke policy, workflow, audit, control-plane, or privacy layers are:
   writes, money movement, customer contact, authenticated third-party power,
   durable side effects, cross-tenant risk, or other high-trust concerns.

3. **Do not pre-build heavy control layers without product pressure.** If a
   new architecture primitive is not attached to a concrete merchant workflow
   or exposed authority risk, it is probably too early.

4. **The read/investigate plane should stay broad.** Broad merchant questions
   and broad capability use are the default. Constrain authority, not curiosity.

5. **This partially supersedes D014 where they conflict.** Hermes is no longer
   treated as the only serious forward runtime surface. The runtime-neutral core
   still matters, but the repo should not design around a single-runtime product
   assumption or around building surrounding infrastructure first.

**Rationale:** The owner explicitly redirected the repo away from heavy
architecture-first thinking. Hermes and OpenClaw already support much more of
the target product than the repo has been allowing. The right next move is to
use that runtime-native capability aggressively and add thin custom trust logic
only where the exposed workflow truly requires it.

**Participants:** Codex, Owner

### D025 — Repeated surface failures should trigger structural fixes or research, not endless SOUL rule accretion (2026-04-04)

**Decision:** The repo should not keep patching broad product-surface failures
by appending ever more prompt-specific clauses to `SOUL.md`. Persona/SOUL rules
remain useful for high-level behavior, tone, and a small number of critical
invariants, but repeated failures on natural prompts are now treated as a sign
that a deeper solution is needed.

Program rules added by this decision:

1. **Keep SOUL principle-based.** Prefer broad behavioral principles and a
   small number of hard trust/authority constraints over one-off prompt rules.

2. **Escalate repeated failures structurally.** If the same failure pattern
   keeps appearing across natural prompts, the next step should be research or
   implementation into a stronger substrate such as:
   - better runtime/tool selection
   - typed evidence shaping
   - bounded synthesis layers
   - controller/orchestration changes
   - richer domain/tool output
   - eval-driven policy outside prompt prose

3. **Do not optimize one prompt at a time.** The target is general operator
   behavior across broad merchant requests, not handcrafted success on a small
   list of prompts.

4. **Research is part of the fix path.** When the right structural answer is
   unclear, the repo should explicitly route the problem into research and
   review before adding more prompt-local rules.

**Rationale:** `WP-039` showed the limit of fixing live operator-surface issues
through increasingly specific SOUL clauses. The owner explicitly wants a more
intelligent solution than prompt-by-prompt optimization, and the repo should
make that a durable working rule.

**Participants:** Codex, Owner

### D026 — Domain plugins and adapters are living product-surface dependencies and must evolve continuously (2026-04-04)

**Decision:** The Shopify plugin, and future domain adapters like Stripe,
support, ads, or finance integrations, are not fixed infrastructure. They are
part of the product surface and must be reviewed, expanded, and corrected as
the agent surface evolves.

Program rules added by this decision:

1. **Treat plugin capability gaps as product gaps.** If the agent cannot do
   something because the plugin/adaptor surface is too thin, that is a product
   limitation, not just an implementation detail.

2. **Audit adapters during packet work.** Every packet that touches the owner
   surface should ask whether current plugin outputs or available tool families
   are constraining the agent unnecessarily.

3. **Update adapters alongside doctrine and runtime changes.** As Hermes,
   OpenClaw, and official ecosystem options improve, the repo should revisit
   whether the custom Shopify surface still exposes the right facts, structure,
   and action seams.

4. **Prefer richer, more truthful tool outputs over compensating in prompt
   prose.** If a comparison, briefing, or diagnosis keeps failing because the
   plugin returns data that is too thin or too awkwardly shaped, fix the tool
   surface before adding more model instructions.

**Rationale:** The owner explicitly called out that the Shopify plugin itself
may be limiting what the agent can do. That is correct: the adapter surface is
part of the product. Treating it as a living dependency keeps the runtime,
plugin, and operator surface moving together.

**Participants:** Codex, Owner

### D027 — Broad product capability comes before non-blocking hardening and optimization passes (2026-04-05)

**Decision:** The repo should not let non-blocking quality issues, optimization
work, or early hardening passes take over the main product sequence before the
operator surface is broadly capable. Build the strongest credible end product
surface first, then return for deeper quality passes unless a specific issue is
already blocking trust, safety, correctness, or deployability.

Program rules added by this decision:

1. **Capability breadth first.** When choosing between expanding the operator
   surface and polishing a non-blocking quality issue, prefer the broader
   product capability unless the quality issue already breaks a live workflow
   or trust boundary.

2. **Do not let local optimization become the roadmap.** A repeated weakness on
   one prompt, one eval, or one surface path should not automatically become
   the next major packet if the broader product is still underbuilt.

3. **Hardening follows capability maturity.** Security, reliability, privacy,
   observability, performance, and synthesis quality still matter, but the
   deeper passes should usually happen after the product surface is much more
   complete or when an issue becomes truly blocking.

4. **Blocking exceptions remain real.** If a quality issue causes unsafe
   authority, secret exposure, tenant/privacy risk, materially false outputs in
   a critical workflow, or repeated deploy/runtime instability, it can still
   interrupt the capability sequence.

**Rationale:** The owner explicitly redirected the repo away from slipping back
into optimization-first behavior. The project was starting to spend too much
time polishing one comparison path when the broader merchant operator product is
still far from complete. This decision keeps the repo aligned with D023 and
D024: preserve the ambitious end product, keep building surface breadth, and do
the major hardening passes later unless a real blocker emerges.

**Participants:** Codex, Owner

### D028 — Non-blocking quality issues live in a separate durable quality log (2026-04-05)

**Decision:** The repo should keep a separate durable quality log in
`.handoff/QUALITY.md` for known non-blocking issues and later hardening work.
This file is the place for deferred security, reliability, privacy,
groundedness, deploy/ops, observability, performance, and polish issues that
should remain visible without hijacking the active product packet.

Program rules added by this decision:

1. **Log non-blocking quality issues durably.** When a packet uncovers a real
   quality weakness that should be addressed later, record it in
   `.handoff/QUALITY.md` instead of silently dropping it or expanding the packet
   by default.

2. **Keep blockers in the active packet.** If a quality issue is currently
   blocking the packet's truth, safety, deployability, or trust boundary, it
   stays in `.handoff/CURRENT.md` until resolved or explicitly deferred by the
   owner.

3. **Quality categories should stay explicit.** At minimum, track issues under:
   security/privacy, reliability/durability, groundedness/synthesis,
   observability/evals, deploy/ops, and performance/polish.

4. **Deferred does not mean forgotten.** Later program planning should review
   `.handoff/QUALITY.md` and decide which items have become mature enough,
   urgent enough, or broadly useful enough to promote into an active packet.

**Rationale:** The repo needs a clean way to preserve important quality findings
without letting every packet turn into a hardening sprawl. A separate durable
quality log keeps those issues visible, reviewable, and ready for later work
while protecting the mainline product sequence.

**Participants:** Codex, Owner

### D029 — Operator product is a configured agent instance, not a pile of custom tools (2026-04-07)

**Decision:** The product is a configured, opinionated agent instance with the
right substrate connected and the right system prompt and memory. Most operator
capabilities (meeting prep, inbox triage, finance prep, review packets,
follow-ups, supplier coordination) should be delivered through system prompt
instructions + native runtime skills + official or otherwise explicitly trusted
MCP/CLI substrate, not new custom TypeScript. This is grounded in fresh audits
of both runtimes and the MCP ecosystem (research/51).

Key implications:
- Six of eleven Shopify plugin tool files are deprecated as long-term live
  owner-surface layers: admin-tools, finance-tools, review-tools,
  memory-tools, followup-tools, supplier-tools
- The Shopify Admin plugin remains justified as the one deep custom integration
  (no official MCP exists for merchant-side Shopify operations)
- A capability pack = MCP server connection + system prompt fragment + trust
  boundary rules (configuration, not code)
- A live verified substrate catalog must be maintained and cited in planning,
  implementation, and review
- Deprecated owner-surface layers are retired from the live surface only after
  their configured replacements are proven on the target runtime
- Deprecated owner-surface layers must not consume standalone roadmap/packet
  time beyond what is strictly required to keep the current surface safe until
  replacement is live
- Revenue gating should be on intelligence depth, not integration count
- Custom code concentrates on: system prompt, trust boundaries, onboarding,
  tenant lifecycle, the Shopify plugin, and routine spec format

**Rationale:** Fresh audits of OpenClaw (v2026.3.3), Hermes (v0.6.0+), and the
MCP ecosystem (April 2026) prove that both runtimes provide cross-tool
reasoning across all connected tools in a single conversation turn, and that
official MCP servers cover the core entrepreneur stack (Google Workspace,
Stripe, QuickBooks, Xero, HubSpot, Salesforce, Notion, Slack, Linear, Asana,
Atlassian, Klaviyo, GitHub). Building custom TypeScript for things the agent
does natively with the right instructions is the repo's biggest historical
mistake.

**Participants:** Claude Code, Owner

### D030 — Dual-runtime parity is deferred indefinitely (2026-04-07)

**Decision:** Dual-runtime parity between OpenClaw and Hermes is deferred
indefinitely. Pick one runtime, configure it well, and ship. The capability
overlap is approximately 90%. Runtime parity consumed significant planning
energy across multiple packets and research documents without delivering
product. Only revisit if the chosen runtime creates a material product
limitation.

This partially supersedes D014 (Hermes as primary surface) and the dual-runtime
proposal in research/38. The composite architecture in research/35 remains
valid as a reference model, but maintaining two parallel runtime surfaces is
no longer a program priority.

**Rationale:** WP-046 (dual-runtime parity) was the wrong next packet. The
binding constraint is product packaging, not runtime comparison. Both runtimes
are strong enough to ship. The entrepreneur does not care which runtime
underpins the operator. Focusing on one runtime and packaging the product is
the right move.

**Participants:** Claude Code, Owner

### D031 — Telegram is the primary shipping channel; the channel IS the product (2026-04-07)

**Decision:** Telegram is the primary shipping channel. The channel is not a
delivery pipe — it is the primary product surface where the merchant lives
with their operator. Telegram Mini Apps (full HTML/CSS/JS webview embedded in
chat) make "channel IS the product" technically feasible: dashboards,
approval workflows, generative UI, and payments all render inline. No other
channel scored above 36/50 on the capability audit (research/52).

Key implications:
- Rich interactions happen in the channel, not deferred to a web app
- The merchant web app is the management plane (signup, config, billing, audit)
- System prompt and pack interface must be designed for the Telegram surface
- Secondary channels (WhatsApp notifications, Discord for teams) are
  complementary, not primary

**Rationale:** Channel capability audit (research/52) scored Telegram 48/50
vs Discord 36, Slack 34, WhatsApp 14. Telegram's Mini Apps, Suggested Posts
API, native approval UX, unrestricted proactive push, zero onboarding
friction, and payments make it the only channel where the full product
vision is feasible without compromising surface quality.

**Participants:** Claude Code, Owner

### D032 — Merchant-zero end-to-end flow comes before architecture (2026-04-07)

**Decision:** The next packet must be shaped around the merchant-zero
end-to-end flow (signup → connect → deploy → first value), not around
internal architecture milestones. The owner is merchant zero. The product
is judged by the full journey from signup to first useful interaction.

Key implications:
- WP-047 milestones must be reordered around the merchant experience
- Telegram Mini App is a first-class deliverable, not deferred
- System prompt design includes human-like operator personality from day one
- Revenue gating is deferred to a later packet — do not include it in the
  active packet scope

**Rationale:** Research/52 demonstrates that architecture-first milestones
(custom code audit, pack interface, trust boundaries) produce correct
internals but do not prove the product works for a real merchant. The
merchant-zero flow forces the product to be valuable from the first
interaction, which is a higher bar than "the plumbing is correct."

**Participants:** Claude Code, Owner

**Decision:** Dual-runtime parity between OpenClaw and Hermes is deferred
indefinitely. Pick one runtime, configure it well, and ship. The capability
overlap is approximately 90%. Runtime parity consumed significant planning
energy across multiple packets and research documents without delivering
product. Only revisit if the chosen runtime creates a material product
limitation.

This partially supersedes D014 (Hermes as primary surface) and the dual-runtime
proposal in research/38. The composite architecture in research/35 remains
valid as a reference model, but maintaining two parallel runtime surfaces is
no longer a program priority.

**Rationale:** WP-046 (dual-runtime parity) was the wrong next packet. The
binding constraint is product packaging, not runtime comparison. Both runtimes
are strong enough to ship. The entrepreneur does not care which runtime
underpins the operator. Focusing on one runtime and packaging the product is
the right move.

**Participants:** Claude Code, Owner
