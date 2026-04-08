# Engineering Doctrine

This file defines how the team should engineer changes in practice.

## Working Rule

Use a lightweight system that preserves speed without losing rigor.

## Core Rules

### 1. Always anchor work in the vision, product surface, and current doctrine

Before making a meaningful change, read the relevant canonical documents and the
most relevant local implementation files.

### 2. Start from the ideal workflow, not the current implementation

Before discussing architecture or boundaries, write down what the best version
of the merchant/operator workflow would feel like if today's runtimes and
ecosystem capabilities were used well.

### 3. Use external sources deliberately

For non-trivial work, use:

- internal project docs
- official documentation or primary vendor sources
- actual repos, example code, or reference implementations

Do not rely on generic recollection when the answer is likely to have changed.

### 4. The agent is the synthesis layer — do not build custom orchestration

Before writing any custom tool code, ask: can the agent do this natively with
the right system prompt instructions, connected substrate, runtime
configuration, and trust policy?

Both runtimes provide cross-tool reasoning across all connected tools in a
single conversation turn. The agent can call Shopify data, Gmail, Calendar,
web search, memory, and MCP tools in sequence without custom orchestration.
Most operator capabilities (meeting prep, inbox triage, finance prep, review
packets, follow-ups, supplier coordination) emerge from system prompt
instructions + native substrate, not from hand-coded TypeScript.

Custom code is justified only when:
- No official MCP server or native skill exists (Shopify Admin plugin)
- The product feel requires it (system prompt, onboarding, trust boundaries)
- Agent reasoning genuinely cannot cover the gap

Default sourcing order (unchanged):

- runtime built-ins
- official plugins
- official skills
- official MCP servers
- official CLIs
- proven OSS building blocks
- custom repo code last

But now with the stronger default: if the agent can do it with instructions
and connected substrate, do not build custom code at all. If a repo-owned
owner-surface layer is already live, deprecate it and retire it only after the
configured replacement is proven on the target runtime.
Do not give deprecated owner-surface layers standalone packet time except where
strictly needed to keep the current surface safe until replacement lands.

### 5. Use coding agents as specialized workers, not as interchangeable chatbots

Default working pattern:

- one agent drives implementation
- one agent reviews critically
- one optional support lane fills research, spikes, or isolated subproblems when needed

Roles can rotate, but only one agent should own the main code path at a time.

Current repo-level default:

- Claude Code: planner / reviewer
- Codex: main implementor / integrator
- OpenCode: parallel execution / investigation lane

OpenCode may use its own internal subagents or orchestration model. That does
not change repo-level ownership. For packet tracking, OpenCode is still one
repo-level participant.

### 6. Use skills when the task benefits from repeatable specialized behavior

Examples:

- research skill for platform and market questions
- security skills for threat review or secure-by-default checks
- future project-specific skills for work packets, eval loops, release checks

### 7. Prefer thin vertical slices that maximize product learning

A slice should ideally include:

- code
- tests
- evals if model behavior matters
- deployment consideration
- observability hooks if production impact matters

### 8. TDD and eval-driven development are both required

Use normal tests for deterministic behavior.
Use evals and scenario checks for model behavior.
Use both for production-critical agent workflows.

### 9. Design from first principles, then check current best practice

Do not copy patterns blindly from frameworks, vendor examples, or trending repos.
Use them as inputs after the product goal, workflow, and authority boundary are clear.

### 10. Architecture should be demand-pulled, not pre-built

If a proposed control plane, policy layer, workflow system, or privacy/security
primitive is not attached to a concrete user workflow or authority risk, it is
probably too early.

### 11. Keep changes reviewable

Prefer smaller diffs, explicit assumptions, and clear rollback logic over large
"complete" rewrites.

### 12. Do not let non-blocking optimization hijack capability work

When the product surface is still underbuilt, do not allow one narrow quality
problem, optimization target, or hardening tangent to take over the roadmap by
default. Keep building toward the fully capable product unless the issue is now
blocking truth, trust, safety, or deployability.

### 13. Record durable decisions

If a choice should govern future work, record it in `.handoff/DECISIONS.md`
instead of letting it live only in a conversation.

### 14. If a step is risky, make the risk visible

Document:

- assumptions
- unresolved questions
- deployment impact
- rollback plan

Silence is not safety.

### 15. Do not solve recurring surface failures with endless prompt accretion

SOUL/persona rules should stay principle-based.

If the same broad failure keeps recurring across natural prompts, stop adding
one-off instructions and escalate to a deeper fix:

- better tool or runtime selection
- richer or more truthful tool outputs
- bounded synthesis/orchestration
- typed evidence shaping
- research into stronger substrate patterns

The goal is general operator behavior, not handcrafted success on a few prompts.

### 16. Treat plugin and adapter limitations as product-surface limitations

Custom domain adapters such as the Shopify plugin are part of the product, not
just infrastructure.

When the agent feels constrained, explicitly ask:

- is the runtime the limiter?
- is the plugin/adaptor surface too thin?
- are the returned facts too weakly shaped for good synthesis?

Fixing the adapter surface is often better than compensating with more prompt
prose.

### 17. Keep a separate durable log for deferred quality work

When a packet uncovers a real but non-blocking issue in security, privacy,
reliability, groundedness, observability, deploy/ops, performance, or polish:

- keep current blockers in `.handoff/CURRENT.md`
- record deferred quality work in `.handoff/QUALITY.md`
- do not silently drop the issue
- do not automatically widen the current packet unless the issue has become
  blocking

## Default Tooling Order

1. Local repo docs and code
2. Official docs and primary sources
3. Real repos and reference implementations
4. Broader web or market sources
5. Experimental or trend-driven sources

## Capability Pack Model

A capability pack is not TypeScript code. It is:

1. An MCP server connection or native skill activation
2. A system prompt fragment that tells the agent how to use it
3. Trust boundary rules for that pack's tools

## Product Surface Model

Two product surfaces, distinct roles:

1. **The channel** (Telegram primary) — where the operator lives and where
   the merchant spends 95% of their time. Rich interactions (dashboards,
   approvals, review packets, generative UI) happen inline via Mini Apps,
   not deferred to a web app.
2. **The merchant web app** — the management plane for signup, onboarding,
   pack connection, trust boundary settings, billing, and audit history.

Design rule: if a feature requires the merchant to leave the channel to use
it, question whether the channel surface is strong enough rather than routing
to the web app by default.

## Merchant-Zero Flow First

The owner is the first merchant. Before defining pack interfaces and trust
boundary schemas, prove the actual merchant experience end to end: signup →
connect systems → deploy → first interaction → ongoing value. Architecture
follows product pressure.

When adding a new entrepreneur capability, the default question is:
"Which official MCP server or native skill provides this, and what system
prompt fragment makes the agent use it well?"

Not: "What custom tool should we write?"

This requires a live verified substrate catalog. Maintain a current list of
official, vendor-maintained, or otherwise explicitly trusted MCP servers,
native skills, CLIs, and other agent-usable tooling, and consult it during
packet drafting, implementation, and review.

## Default Work Split

- Research/design work should end in a concrete packet, decision, or architecture note.
- Implementation work should end in code, tests, and updated docs where needed.
- Review work should focus on bugs, regressions, security gaps, missing tests,
  and production risks before style commentary.
