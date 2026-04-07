# Quality Log

Durable log for known non-blocking quality issues and later hardening work.

Purpose:

- keep important quality findings visible without letting them hijack the active
  product packet
- separate current blockers from deferred quality work
- create a clean place to revisit security, privacy, reliability, groundedness,
  observability, deploy/ops, performance, and polish once the product surface
  is more complete or the issue becomes urgent

Use this file when:

- an issue is real and worth preserving
- it is not currently severe enough to block the active packet
- the right answer is "address this later in a deliberate quality pass"

Do not use this file when:

- the issue breaks the current packet's truth, safety, deployability, or trust
  boundary right now
- the issue must be fixed before the packet can be reviewed or shipped

In those cases, keep the issue in `.handoff/CURRENT.md` until it is resolved or
explicitly deferred by the owner.

## Entry Format

For each issue, record:

- ID
- Area
- Status
- Discovered in
- Summary
- Why deferred
- Trigger to promote into an active packet
- Notes

Statuses:

- `open` — known and deferred
- `watch` — not urgent, but check again during adjacent work
- `promoted` — moved into an active packet
- `closed` — resolved

## Issues

### Q001 — Broad mixed-source comparison still overreaches on final answer shaping

- Area: groundedness / synthesis quality
- Status: open
- Discovered in: `WP-039` (`M3` / `M3.5`) on `2026-04-04`
- Summary:
  - The live Hermes surface now routes broad store-vs-external comparisons much
    better and uses richer Shopify evidence.
  - The remaining gap is final answer shaping: the model still occasionally
    turns adjacent store signals into stronger comparative claims than the
    evidence supports.
- Why deferred:
  - This is a real quality issue, but it is not the main product gap right now.
  - The broader operator surface is still underbuilt, and the owner explicitly
    does not want the roadmap to get trapped in prompt-local optimization.
- Trigger to promote into an active packet:
  - the same failure pattern materially harms multiple broad operator workflows
  - or the product reaches a much broader capability-complete state and is ready
    for a dedicated synthesis/groundedness pass
- Notes:
  - `M3.5` already improved the substrate by adding comparison-ready Shopify
    evidence. Any future fix should stay general and structural, not become
    another `SOUL.md` accretion cycle.

### Q002 — Hermes proof-host repo sync path is too destructive for routine deploys

- Area: deploy / ops reliability
- Status: open
- Discovered in: `WP-039` (`M3.5`) on `2026-04-04`
- Summary:
  - `ops/hosts/hermes-proof/sync-repo.ps1` still uses an in-place
    delete/extract flow on the live proof host.
  - During `M3.5`, this tore down `/srv/openclaw_assistant_business` under live
    services and required a staged one-off restore.
- Why deferred:
  - The proof host is restored and healthy.
  - The current product priority is still surface expansion, not deployment-path
    hardening.
- Trigger to promote into an active packet:
  - the script is needed again for repeated proof-host deploys
  - or another deploy-path failure suggests the current flow is too risky to
    keep using
- Notes:
  - The likely future fix is a staged release sync / swap model rather than
    in-place destructive replacement.

### Q003 — Native OpenClaw Ollama-provider path still 401s against Ollama Cloud

- Area: runtime/provider compatibility
- Status: open
- Discovered in: `WP-040` (`M2` / `M3`) on `2026-04-05`
- Summary:
  - On the hardened OpenClaw host, direct authenticated calls to
    `https://ollama.com/api/chat` and `https://ollama.com/v1/chat/completions`
    with the active `glm-5:cloud` key returned `200`.
  - The native OpenClaw Ollama-provider path still returned `HTTP 401:
    unauthorized` for embedded agent runs, even after the tenant env,
    provider config, and auth-profile store were aligned.
  - `WP-040` was unblocked by routing the same model through Ollama Cloud's
    OpenAI-compatible `/v1` interface (`openai/glm-5:cloud`) instead.
- Why deferred:
  - The product/runtime catch-up packet needs real operator-surface dogfood
    more than it needs a deeper provider-internals fix right now.
  - A working official-provider workaround now exists in the same runtime.
- Trigger to promote into an active packet:
  - OpenClaw native Ollama support becomes important for a later packet
  - or the OpenAI-compatible workaround regresses or becomes limiting
- Notes:
  - This is now a genuine non-blocking quality/runtime issue, not the active
    packet's main blocker.
  - The current workaround should remain documented so future sessions do not
    waste time re-discovering the same seam.

### Q004 — OpenClaw full-process restart exits the single-process tenant container on live config mutation

- Area: deploy / ops reliability
- Status: open
- Discovered in: `WP-040` (`M2` / `M3`) on `2026-04-05`
- Summary:
  - Mutating live OpenClaw config through CLI flows that trigger a full process
    restart can leave the tenant container exited even though the spawned
    restart child may be healthy in a normal host install.
  - In the hardened-host single-process container shape, this showed up as
    `proof-owner` exiting after config changes until the container was manually
    restarted or recreated through `ops/tenant-update.sh`.
- Why deferred:
  - The repo now has a working operational path: render config on disk and
    recreate the container through the tenant scripts instead of relying on
    in-container self-restart.
  - The active packet priority remains operator-surface catch-up and live
    dogfood, not container lifecycle hardening.
- Trigger to promote into an active packet:
  - operator workflows start depending on safe live config mutation
  - or repeated tenant-management work makes the current recreate-only path too
    brittle
- Notes:
  - Treat live `openclaw channels add` / similar config-mutating CLI commands as
    investigative tools only in the current hosted shape.
- The likely future fix is either a supervised entrypoint/restart model or a
  stricter “render then recreate” control path that never expects in-container
  self-restart to preserve container liveness.

### Q005 — Finance-prep prompt still adds redundant Shopify follow-up calls and latency after reaching the right lane

- Area: routing / latency quality
- Status: open
- Discovered in: `WP-042` (`M3`) on `2026-04-06`
- Summary:
  - The live OpenClaw owner surface now reaches the right finance lane for
    `Help me get ready for my bookkeeping and payout review.`
  - After hitting `operator.financePrep` and `operator.financeFollowups`, the
    agent still appended `shopify.status`, `shopify.syncnow`, and repeated
    `shopify.query` calls, stretching the turn to about `38.9s`.
- Why deferred:
  - The packet succeeded on the main product question: the finance lane is now
    real and discoverable from broad natural prompts.
  - The next product bottleneck is broader review-packet context, not local
    latency/routing optimization.
- Trigger to promote into an active packet:
  - the same redundant follow-up pattern materially harms multiple capability
    families
  - or the product reaches a broader capability-complete state and is ready
    for a dedicated routing/latency quality pass
- Notes:
  - Keep this separate from the product-gap discovered in `WP-042`: the
    bookkeeper-review prompt needs richer document/spreadsheet context, which
    belongs in a capability-expansion packet rather than a pure quality pass.

### Q006 — Review-packet prep answers can stay too generic or verbose after the correct lane is found

- Area: routing / answer-shaping quality
- Status: open
- Discovered in: `WP-043` (`M3`) on `2026-04-06`
- Summary:
  - The live OpenClaw owner surface now reaches the right review-packet lane
    for broad prompts about bookkeeper and supplier preparation.
  - After reaching the right lane, some answers are still more verbose,
    repetitive, or generic than they should be, especially when the connected
    workspace content is real but not strongly merchant-specific.
- Why deferred:
  - `WP-043` succeeded on the main product question: the operator now has a
    real document/spreadsheet-backed preparation lane.
  - The next mainline leverage is merchant-specific relevance and routines, not
    another round of local formatting or latency tuning inside this packet.
- Trigger to promote into an active packet:
  - the same generic/verbose pattern materially harms multiple capability
    families after the product surface is broader
  - or a later routines/relevance packet makes this cheap to address together
- Notes:
  - Treat this as a quality/relevance issue, not a missing-substrate issue.
  - `WP-043` already proved the docs/sheets lane itself is real.

### Q007 — OpenClaw generic memory_search is degraded on the proof tenant because embeddings calls 404

- Area: runtime / memory quality
- Status: open
- Discovered in: `WP-044` (`M3`) on `2026-04-06`
- Summary:
  - During live `WP-044` dogfood, some broad cross-session prompts routed into
    OpenClaw's generic `memory_search` path instead of the repo-managed
    `operator.preferenceContext` lane.
  - On the current proof tenant, memory sync/search logs show:
    - `openai embeddings failed: 404 {"error":"path \"/v1/embeddings\" not found"}`
  - That leaves generic cross-session recall thinner than it should be even
    though the repo-managed preference layer itself is working.
- Why deferred:
  - `WP-044` is primarily proving the repo-owned merchant-memory slice, and
    that slice is working on the live tenant.
  - The broader provider/runtime memory seam should be handled as a runtime
    quality issue, not mistaken for failure of the product slice itself.
- Trigger to promote into an active packet:
  - broad cross-session prompts continue to prefer generic `memory_search`
    enough to block routine-feel improvements
  - or a later quality/runtime pass tackles OpenClaw provider/memory seams
    together
- Notes:
  - Keep this separate from routing/discoverability questions about the
    repo-managed preference tools.
  - The current proof-host workaround for chat generation (`openai/glm-5:cloud`)
    does not automatically imply embeddings support for OpenClaw's generic
    memory stack.

### Q008 — Founder-research lane is still less explicit than the new follow-up and supplier lanes

- Area: product-surface / discoverability quality
- Status: open
- Discovered in: `WP-045` (`M3`) on `2026-04-07`
- Summary:
  - The first `WP-045` install wave deliberately exposed a founder-research lane
    on top of the already-installed runtime-native `web_search`, `web_fetch`,
    and `browser` substrate.
  - Live owner-surface verification showed the market/strategy prompt produced
    useful entrepreneur-facing output, but the run metadata did not show the
    newly added `oc-founder-research` skill among injected skills.
  - So the lane is useful, but still less explicit and proven than the new
    first-class follow-up and supplier lanes.
- Why deferred:
  - `WP-045` still succeeded on the larger question: the installed capability
    base broadened materially before returning to narrower packets.
  - The remaining gap is explicit product-surface exposure and discoverability,
    not missing raw research/browser capability.
- Trigger to promote into an active packet:
  - founder strategy / market research becomes the next primary product lane
  - or repeated owner dogfood shows research prompts routing too unevenly
    compared with follow-ups and supplier coordination
- Notes:
  - Treat this as a first-class exposure issue, not as a reason to install a
    second parallel web-research stack immediately.

## Review Habit

When planning new packets, check this file and ask:

- did any deferred issue become blocking?
- did a now-adjacent packet make one of these issues cheap to address?
- are we mature enough for a dedicated quality pass yet?
