# Current Work Packet

## Header

- Packet ID: `WP-022`
- Title: Post-Migration Stabilization And Standby Exit Criteria
- Status: done
- Gate: `research/29` Stage 3→4 stabilization — clean up migration artifacts
  and define learning-host disposition before expanding the hardened boundary
- Owner: `Owner`
- Driver agent: `Codex`
- Reviewer agent: `Claude Code`
- Parallel support agent: `OpenCode` (optional — isolated investigation of
  Shopify webhook subscription API behavior or learning-host state inspection
  if useful)
- Support scope: isolated investigation only; does not own the main code path
- Research/design support: `Claude Code`
- Created: `2026-03-10T19:30:00Z`
- Updated: `2026-03-10T21:15:00Z`

## Problem

WP-021 successfully migrated the owner runtime onto the hardened host. The
active deployment shape is now consolidated: both managed tenants run on the
hardened host with container-per-tenant isolation, repo-managed ingress, and
scripted lifecycle tooling. However, the migration left behind operational
artifacts and ambiguous state that must be resolved before the hardened host
can be treated as a stable managed-beta base:

1. **Stale Shopify webhook subscriptions**: the owner's Shopify app still has
   at least two sets of stale webhook subscriptions (one pointing at the
   historical Tailscale callback URL, one pointing at the learning-host
   `https://178.128.225.131.sslip.io/webhooks/shopify` URL). These are
   harmless — Shopify silently fails delivery — but they create noise in the
   Shopify admin, make subscription auditing harder, and could mislead
   operators or future automation into thinking delivery is still split across
   hosts. Issue 8 in `docs/operations/remote-host.md` explicitly flagged this
   cleanup as overdue.

2. **Learning-host standby state is undefined**: the learning host VM is
   running with the gateway stopped, retained as a rollback target. There is
   no explicit soak period, no defined exit criteria for either continued
   standby or decommission planning, and no documented cost or risk posture
   for keeping a stopped-but-billed VM indefinitely. The owner cannot make an
   informed disposition decision without concrete criteria.

3. **Hardened-host steady-state operator procedure gaps**: WP-021 added the
   `ops/onboarding/attach-tenant-network.sh` script and documented the
   Caddy-to-tenant-network attachment step, but the end-to-end steady-state
   operator procedure (what to do after a Caddy recreation, after a host
   reboot, after a repo sync, after a tenant update) has not been consolidated
   into a single, clear reference. The steps exist across multiple doc
   sections and commit notes but are not yet a coherent operator checklist.

4. **Rollback and steady-state doc drift after WP-021**: `docs/operations/rollback.md`
   now covers the two-host owner rollback flow, but it may not reflect all the
   normalization done during WP-021 (bot identity rotation, config rerender
   fixes, tenant-update safety improvements). The docs should be verified as
   current against the actual post-WP-021 host state.

None of these are feature gaps. They are operational hygiene items that, if
left unresolved, will create confusion, cost, or risk during the next
onboarding or the first real incident.

## Vision Link

- `research/28` Phase A→B transition: the production baseline must be stable
  and clean before the production learning loop expands. Stale subscriptions,
  ambiguous host state, and scattered operator procedures are production
  baseline debt.
- `research/29` Stage 3→4: managed beta requires "reliable operator
  visibility" and "observable failures." Stale webhook subscriptions and
  undocumented standby state reduce operator visibility.
- `docs/engineering/01-product-doctrine.md` §2 (production comes first): the
  hardened host is now the production runtime. Stabilizing it is production
  work, not housekeeping.
- `docs/engineering/01-product-doctrine.md` §5 (reliability is part of the
  product): cleanup, documentation, and disposition planning are reliability
  investments.
- `docs/engineering/02-engineering-doctrine.md` §10 (if a step is risky, make
  the risk visible): the standby exit criteria and webhook cleanup safety
  questions are risks that must be surfaced explicitly.

## Hypothesis

If we clean up stale webhook subscriptions, define explicit standby exit
criteria for the learning host, consolidate the hardened-host steady-state
operator procedure, and verify doc alignment after WP-021, we will:

- reduce operational noise and confusion in the Shopify admin and operator docs
- give the owner a concrete basis for the learning-host disposition decision
- make the hardened host ready for managed-beta expansion without accumulated
  migration debt
- lower the risk of operator error during the next incident, onboarding, or
  host maintenance event

## Thin-Slice Scope

### 1. Stale Webhook Subscription Inventory And Cleanup

**Inventory first, then cleanup.** This step is irreversible (deleted Shopify
subscriptions cannot be restored), so it must be approached carefully.

**API scope constraint**: Shopify's webhook subscription APIs are app-scoped.
The Admin API only returns subscriptions created by the calling app's
credentials; subscriptions created through the Shopify admin UI, by a
different app install, or by a different token are not visible to API queries
and cannot be deleted via the API. This packet scopes automated
inventory/cleanup to API-visible subscriptions owned by the current app
credentials only. Any stale entries visible in the Shopify admin dashboard
but not returned by the API are out of scope for automated cleanup and
become either manual-admin cleanup by the owner or a documented follow-up —
not a packet failure.

1. Query the owner's Shopify webhook subscriptions via the Admin API
   (`webhookSubscriptions` GraphQL query) and produce an inventory of all
   API-visible subscriptions: subscription ID, topic, callback URL, and
   current delivery status for each.

2. Classify each API-visible subscription into one of three categories:
   - **Active**: callback URL matches the current hardened-host endpoint
     (`https://143.110.219.117.sslip.io/webhooks/shopify`). Keep.
   - **Stale — learning host**: callback URL matches the learning-host
     endpoint (`https://178.128.225.131.sslip.io/webhooks/shopify`). Remove.
   - **Stale — historical**: callback URL matches a Tailscale or other
     non-current endpoint. Remove.

3. Before removing any subscription, confirm that the active hardened-host
   subscription set covers all the same topics that the stale sets covered.
   If a topic exists only in a stale subscription and not in the active set,
   flag it for investigation rather than silent removal.

4. Remove the confirmed stale subscriptions via the Admin API
   (`webhookSubscriptionDelete` GraphQL mutation).

5. After deletion, re-query the API to produce a post-cleanup inventory and
   confirm only active subscriptions remain.

6. Record the before/after inventories in the packet notes for auditability.
   If any stale subscriptions were visible in Shopify admin but not returned
   by the API, note them separately as manual-cleanup candidates.

**Safety constraint**: the Shopify app token is read-only (`read_products`,
`read_orders`, `read_inventory`, `read_customers`). The implementor must
verify whether these scopes are sufficient to delete webhook subscriptions
via the Admin API. Shopify may allow an app to delete its own subscriptions
regardless of general write scopes, or it may require explicit webhook write
permissions. If the current token cannot delete subscriptions, the packet
should document the limitation and the cleanup becomes a deferred follow-up
requiring either a token scope upgrade or manual Shopify admin action.

### 2. Learning-Host Standby Soak Period And Exit Criteria

Define explicit, measurable criteria for the learning-host disposition
decision. The packet does not execute the disposition — it defines the
criteria so the owner can make the decision later with confidence.

Deliverable: a documented section in `docs/operations/remote-host.md` that
specifies:

- **Soak period**: the minimum duration of stable hardened-host operation
  before the learning host can be considered for decommission planning. A
  reasonable starting proposal is 14 calendar days from the WP-021 cutover
  date (2026-03-10), i.e., earliest decommission-planning eligibility on
  2026-03-24.

- **Stability criteria**: what "stable hardened-host operation" means
  concretely:
  - zero unplanned owner-tenant outages during the soak period
  - daily brief delivered successfully every day (scheduled-work proof)
  - at least one successful webhook event received and processed on the
    hardened host since cutover (webhook-path proof — distinct from
    scheduled cron/brief work)
  - no rollback to the learning host required during the soak
  - all managed tenants (`proof-owner`, `cleveruseful-beta`) passing smoke
    checks at soak-end

- **Exit gate — continued standby**: if any stability criterion is not met,
  the learning host remains on standby and the soak period resets. No
  decommission planning begins.

- **Exit gate — decommission planning eligible**: if all stability criteria
  are met at soak-end, the owner may approve a decommission planning packet.
  That future packet would handle data archival, DNS/IP release, DigitalOcean
  resource cleanup, and rollback plan removal. Decommission is a separate
  packet, not part of WP-022.

- **Cost note**: document the current monthly cost of the learning-host VM in
  standby (DigitalOcean `s-1vcpu-2gb` billed even when stopped). This gives
  the owner visibility into the ongoing cost of standby retention.

### 3. Hardened-Host Steady-State Operator Procedure

Consolidate the scattered post-WP-021 operational steps into a single,
clear operator reference section in `docs/operations/remote-host.md` or
`docs/operations/tenant-template.md` (implementor's choice for the best
location).

The consolidated procedure should cover at minimum:

- **After recreating `onboarding-caddy`**: rerun
  `bash ops/onboarding/attach-tenant-network.sh --tenant proof-owner` so
  the webhook route resolves to the owner tenant container.
- **After a hardened-host reboot**: verify that tenant containers auto-start
  (Docker restart policy), verify Caddy container is up, reattach tenant
  networks if needed, run smoke checks on all tenants.
- **After a repo sync / tenant update**: run `ops/tenant-update.sh` per
  tenant, verify smoke, verify Caddy routing still works.
- **After adding or removing a tenant**: update the Caddyfile if the tenant
  has webhook ingress, reattach networks, run smoke checks on all tenants.
- **Routine health check**: smoke-check commands for each tenant, log
  inspection commands, how to check webhook subscription status.

This is documentation work, not new automation. The steps already exist; they
need to be gathered into one place.

### 4. Rollback And Steady-State Doc Verification

Verify that `docs/operations/rollback.md`, `docs/operations/remote-host.md`,
and `docs/operations/tenant-template.md` are accurate and consistent after
WP-021. Specifically:

- The owner rollback section in `rollback.md` should reference the correct
  bot identity (`@Clawownerbot` on the replacement token), not any stale
  pre-rotation identity.
- The learning-host section in `remote-host.md` should accurately reflect
  the post-WP-021 standby state: gateway stopped, bot identity normalized,
  config preserved but not active.
- The tenant-template doc should not reference any pre-WP-020/WP-021
  workarounds as current practice (e.g., `dangerouslyAllowHostHeaderOriginFallback`
  should not appear as a current recommendation anywhere).
- Issue 8 in `remote-host.md` should be updated to reflect the cleanup
  outcome from slice 1 of this packet (either resolved or documented as
  deferred with rationale).

## Out Of Scope

- New onboarding automation or reduction of operator mediation
- Plugin feature work (alerts, briefs, query, sync improvements)
- Control-plane or platform extraction work
- Decommissioning the learning host VM or DigitalOcean Droplet in this
  packet — the packet defines exit criteria but does not execute disposition
- Multi-tenant webhook routing beyond the current owner-only webhook path
- Changing the hardened host VM size or provider
- Custom domain or DNS changes (both hosts continue using sslip.io)
- Changes to provisioning scripts unless a doc-alignment bug is found
- Changes to plugin code or OpenClaw gateway

## Affected Areas

- Files:
  - Modified: `docs/operations/remote-host.md` — add standby exit criteria
    section, update Issue 8 resolution, add or consolidate steady-state
    operator procedure
  - Modified: `docs/operations/rollback.md` — verify accuracy against
    post-WP-021 state, fix any stale references
  - Modified: `docs/operations/tenant-template.md` — verify accuracy, remove
    any stale workaround references
  - No plugin code changes
  - No provisioning script changes expected
  - No `ops/onboarding/` changes expected
- Systems:
  - Shopify Admin API: webhook subscription deletions (irreversible)
  - Learning host: no changes to host state (remains in standby)
  - Hardened host: no changes to runtime state
- Trust boundaries:
  - Shopify webhook subscription deletion requires sufficient API scopes —
    if the current read-only token cannot delete subscriptions, this is a
    trust-boundary constraint that must be documented
  - No new trust boundaries introduced
  - No existing trust boundaries relaxed

## References

### Internal

- `research/28-execution-roadmap-and-program-plan.md` — Phase A→B transition
- `research/29-hosted-beta-rollout-sequence-and-bridge-host-access-model.md` —
  Stage 3→4, managed beta requirements
- `docs/engineering/01-product-doctrine.md` — production comes first,
  reliability is part of the product
- `docs/engineering/02-engineering-doctrine.md` — make risks visible
- `docs/operations/remote-host.md` — current host shapes, Issue 8 (stale
  subscriptions), Issue 7 (Telegram conflicts, now resolved)
- `docs/operations/rollback.md` — two-host owner rollback procedure
- `docs/operations/tenant-template.md` — variant B hardened-host template,
  WP-021 migration outcomes
- `.handoff/archive/WP-021-done.md` — migration execution details, preflight
  inventory, bot rotation, webhook registration
- `.handoff/DECISIONS.md` — D010 (owner migration shape), D009 (explicit
  allowedOrigins), D007 (container boundary)
- `.handoff/REVIEWS.md` — R007/R008 (WP-021 review and close-out)
- `.handoff/RELEASES.md` — REL-003 (WP-021 deployment notes, including
  stale subscription follow-up)
- `extensions/shopify-assistant/src/webhook.ts` — webhook subscription
  management code
- `extensions/shopify-assistant/src/client.ts` — GraphQL client for Shopify
  Admin API calls

### External

- Shopify Admin API webhook subscription management docs (for scope
  requirements and deletion behavior)
- DigitalOcean pricing for `s-1vcpu-2gb` Droplet (for standby cost note)

## Acceptance Criteria

1. **Webhook inventory**: a before-cleanup inventory of all API-visible
   owner Shopify webhook subscriptions (ID, topic, callback URL, status) is
   recorded in the packet notes. Any stale subscriptions visible in the
   Shopify admin dashboard but not returned by the API are noted separately
   as manual-cleanup candidates.
2. **Webhook cleanup**: all API-visible stale subscriptions (learning-host
   and historical Tailscale callback URLs) are removed via
   `webhookSubscriptionDelete`, OR the reason they cannot be removed is
   documented (e.g., insufficient API scopes). Stale entries not visible to
   the API are documented as a manual-admin follow-up, not a packet failure.
3. **Active subscription verification**: the active hardened-host subscription
   set is confirmed to cover all topics that were previously covered by the
   stale sets — no topic coverage was silently lost
4. **Standby exit criteria documented**: `docs/operations/remote-host.md`
   contains a clear, measurable standby soak period and exit criteria section
   with stability criteria, continued-standby gate, and
   decommission-planning-eligible gate
5. **Standby cost documented**: the monthly cost of the learning-host VM in
   standby is recorded in the exit criteria section
6. **Steady-state operator procedure**: a consolidated operator checklist
   covering post-Caddy-recreation, post-reboot, post-sync, post-tenant-change,
   and routine health check steps exists in a single location in the ops docs
7. **Rollback doc accuracy**: `docs/operations/rollback.md` is verified
   accurate against the post-WP-021 state, with no stale bot identities or
   pre-rotation references
8. **Remote-host doc accuracy**: `docs/operations/remote-host.md` accurately
   reflects the learning-host standby state and Issue 8 is updated to reflect
   the cleanup outcome
9. **Tenant-template doc accuracy**: `docs/operations/tenant-template.md`
   contains no stale workaround references (e.g., no
   `dangerouslyAllowHostHeaderOriginFallback` as current practice)
10. **No host runtime or config changes**: no tenant containers are
    restarted, no configs are regenerated, no host-level state is modified.
    This packet is documentation updates and Shopify API subscription
    cleanup only. (Shopify subscription deletions are a production-state
    change to the Shopify platform, but not to host runtime or config.)

## Tests And Evals

- Tests to add or update: none (no code changes)
- Evals or scenarios to add or run: none
- Manual smoke checks:
  - After webhook subscription cleanup: re-query the Shopify Admin API
    (`webhookSubscriptions` GraphQL query) to produce a post-cleanup
    inventory confirming only active hardened-host subscriptions remain
    among API-visible entries. Do not rely on `shopify.status` alone, as
    it does not provide a complete subscription inventory.
  - After webhook cleanup: optionally check the Shopify admin dashboard to
    identify any stale subscriptions not visible to the API (these would be
    documented as manual-cleanup candidates, not a packet failure)
  - After doc updates: read through each updated doc section to confirm
    internal consistency and no stale cross-references
  - No tenant smoke checks required (no host runtime changes in this packet)

## Deployment Impact

- Runtime or infrastructure impact:
  - No changes to hardened-host runtime state
  - No changes to learning-host standby state
  - Shopify webhook subscription deletions are permanent but affect only
    stale endpoints that are already failing delivery
- Config or secret impact:
  - No config or secret changes on either host
  - If the current Shopify token cannot delete subscriptions, a scope
    upgrade or manual admin action may be needed — this would be documented
    as a deferred follow-up, not executed in this packet without owner
    approval
- Observability impact:
  - Shopify admin webhook dashboard should become cleaner after stale
    subscription removal
  - No gateway or plugin observability changes

## Rollback Plan

This packet has two categories of changes:

1. **Documentation changes**: fully reversible via `git revert` on the
   relevant commits. No runtime impact.

2. **Shopify webhook subscription deletions**: irreversible. If a
   subscription is deleted that should not have been, it must be re-created
   via the Admin API (which the plugin's `shopify.setupWebhooks` can do for
   the standard topic set). The pre-cleanup inventory recorded in the packet
   notes provides the data needed for re-creation.

   Mitigation: the inventory-first approach ensures no subscription is
   deleted without being classified and confirmed as stale. The implementor
   must verify topic coverage before deletion.

## Notes / Discussion

- `[Claude] 2026-03-10T19:30:00Z` Initial draft. This packet is deliberately
  narrow: operational cleanup and documentation, no feature work, no runtime
  changes. The four slices are independent enough that they could be executed
  in any order, but the webhook inventory (slice 1) should complete before
  webhook deletion to maintain the safety constraint.

  Key ambiguities surfaced for Codex feasibility review:

  (1) **Webhook deletion scope question**: the current Shopify app token has
  only read scopes (`read_products`, `read_orders`, `read_inventory`,
  `read_customers`). Shopify's webhook subscription deletion API may require
  a `write` scope (e.g., a custom-app "Webhook subscriptions" write scope,
  or ownership-based deletion for app-created subscriptions). The implementor
  should verify whether the current token can delete subscriptions before
  attempting cleanup. If it cannot, the packet should document the limitation
  and the cleanup becomes a deferred follow-up requiring a token scope
  upgrade.

  (2) **Historical subscription origin**: the stale Tailscale-era
  subscriptions may have been created by a different app install, a different
  token, or manual Shopify admin action. If they were not created by the
  current app's API credentials, the current token may not be able to delete
  them even with write scopes. The implementor should check whether
  subscription ownership affects deletion permissions.

  (3) **Standby cost**: DigitalOcean bills for Droplets even when powered
  off unless the Droplet is destroyed (with or without a snapshot). The
  learning host is in stopped-gateway standby (gateway process stopped, VM
  still running and billed). The current `s-1vcpu-2gb` Basic tier is
  $12/month per the DigitalOcean pricing page. This is modest but non-zero,
  and the owner should have this visibility for the disposition decision.
  The implementor should cite the live pricing page when writing the doc
  section rather than relying on this note.

  (4) **Soak period starting point**: the proposed 14-day soak starts from
  the WP-021 cutover date (2026-03-10). If the owner prefers a different
  duration or starting point, that can be adjusted before approval. The key
  principle is that the criteria are explicit and measurable, not that they
  match a specific number.

  (5) **Scope of "steady-state operator procedure"**: this is purely a
  documentation consolidation task — gathering existing steps into one
  reference section. It is not a new automation packet. If the implementor
  discovers that an important steady-state step is missing (not just
  undocumented, but actually unimplemented), that gap should be flagged in
  the notes as a future packet item rather than expanding WP-022 scope.
- `[Codex] 2026-03-10T19:55:00Z` Feasibility review: direction is right and I
  agree with the packet shape, but I want four clarifications folded in before
  approval. (1) The webhook cleanup slice currently overclaims what the Admin
  API can inventory. Shopify's webhook APIs are app-scoped: subscriptions
  created through the Shopify admin are not returned in API calls, and one app
  cannot view/modify/delete another app's subscriptions. The packet should
  therefore scope inventory/cleanup explicitly to API-visible subscriptions
  owned by the current app credentials, and state that any stale entries seen
  in Shopify admin but not returned by the API become manual-admin cleanup or a
  documented follow-up rather than an automatic packet failure. (2) The cost
  note in the ambiguity section is stale. DigitalOcean's current pricing page
  for a Basic `1 vCPU / 2 GiB` Droplet is `$12.00/month`, not approximately
  `$6/month`; if the packet wants a cost note, it should use the verified
  current price or state it qualitatively until the doc update cites the live
  pricing page. (3) The proposed standby stability criterion "at least one
  successful webhook event processed (real or scheduled)" conflates two
  different mechanisms. A scheduled cron/brief run is not a webhook event. The
  packet should either require one successful webhook signal processed since
  cutover, or split this into separate webhook and scheduled-work criteria.
  (4) Acceptance criterion 10 currently says "No runtime changes," but the
  packet explicitly performs live Shopify subscription deletions. That should
  be tightened to "no host runtime/config changes" or similar, and the manual
  verification for cleanup should require a post-cleanup subscription re-query
  rather than relying on `shopify.status`, which does not provide a complete
  subscription inventory. With those clarifications, I expect the packet to be
  approval-ready.`
- `[Claude] 2026-03-10T20:15:00Z` Folded all four Codex feasibility
  clarifications into the packet body. (1) Webhook inventory/cleanup is now
  explicitly scoped to API-visible subscriptions owned by the current app
  credentials. The slice 1 preamble states the app-scoped constraint upfront,
  AC1 distinguishes API-visible vs admin-only entries, AC2 treats
  API-invisible stale entries as a manual-admin follow-up rather than a
  packet failure, and the post-cleanup verification requires a
  `webhookSubscriptions` re-query rather than relying on `shopify.status`.
  (2) The standby cost note is corrected to $12/month per the current
  DigitalOcean pricing page, with a directive for the implementor to cite
  the live pricing page when writing the doc section. (3) The conflated
  stability criterion is split: daily brief delivery is the scheduled-work
  proof, and a separate criterion requires at least one webhook event
  received and processed on the hardened host since cutover as the
  webhook-path proof. (4) AC10 is tightened to "no host runtime or config
  changes" with an explicit note that Shopify subscription deletions are
  production-state changes to the Shopify platform but not to host state.
  The smoke-check section now requires a post-cleanup API re-query for
  verification. Should be approval-ready.
- `[Owner] 2026-03-10T20:30:00Z` Approved. Proceed with WP-022.`
- `[Codex] 2026-03-10T20:30:00Z` Implementation started. First step is the
  irreversible external-state path: inventory the current owner webhook
  subscriptions through the live Shopify API-visible path, verify whether the
  current token can delete stale subscriptions at all, and only then decide
  whether slice 1 ends in cleanup or a documented scope blocker. The docs work
  for standby criteria and steady-state procedure will follow from that
  confirmed behavior.`
- `[Codex] 2026-03-10T20:40:39Z` Implementation complete; moving packet to
  review-requested. Live Shopify verification produced a stronger result than
  the packet's risk case: the current owner app token (access scopes:
  `read_customers`, `read_inventory`, `read_orders`, `read_products`) could
  both list and delete the current app-owned webhook subscriptions. Before
  cleanup, the API returned 12 subscriptions total: 4 stale Tailscale
  subscriptions (`1843128697079`, `1843128729847`, `1843128762615`,
  `1843128795383`), 4 stale learning-host subscriptions (`1845157560567`,
  `1845157593335`, `1845157626103`, `1845157658871`), and 4 active
  hardened-host subscriptions (`1846562652407`, `1846562685175`,
  `1846562717943`, `1846562750711`). Topic coverage matched across all three
  sets (`PRODUCTS_UPDATE`, `ORDERS_CREATE`, `ORDERS_UPDATED`,
  `APP_UNINSTALLED`), so deletion was safe. All 8 stale subscriptions deleted
  successfully through `webhookSubscriptionDelete`, and the post-cleanup API
  re-query showed only the 4 hardened-host subscriptions remaining. Docs were
  updated to reflect: (1) resolved stale-subscription issue, (2) a single
  hardened-host steady-state operator checklist, (3) learning-host standby exit
  criteria with a 14-day soak gate and current `$12/month` standby cost note,
  and (4) rollback guidance that no longer assumes the old learning-host
  subscriptions still exist.`
- `[Codex] 2026-03-10T21:10:00Z` Addressed Claude's non-blocking review
  observation. `docs/operations/remote-host.md` no longer says the
  learning-host public webhook URL is simply "retained for rollback"; it now
  states explicitly that the Caddy route remains, but the Shopify subscription
  set for that URL was removed in `WP-022` and rollback delivery requires
  subscription re-creation or repointing. No runtime change.`
- `[Owner] 2026-03-10T21:15:00Z` Approved close-out.`
- `[Codex] 2026-03-10T21:15:00Z` Packet closed. All acceptance criteria passed,
  Claude's non-blocking observation was addressed in the docs, and no required
  follow-up remains for WP-022. Ready to archive and clear CURRENT.md.`
