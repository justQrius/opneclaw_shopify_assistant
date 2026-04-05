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

## Review Habit

When planning new packets, check this file and ask:

- did any deferred issue become blocking?
- did a now-adjacent packet make one of these issues cheap to address?
- are we mature enough for a dedicated quality pass yet?
