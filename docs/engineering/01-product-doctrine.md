# Product Doctrine

This file turns the vision into daily engineering rules.

Canonical references:

- `research/51-operator-package-architecture-and-custom-code-correction.md` — **direction anchor: what we build with**
- `research/52-product-surface-architecture-channel-choice-and-merchant-zero-flow.md` — **direction anchor: what the merchant experiences**
- `research/05-full-product-vision.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/45-open-ended-agentic-surface-and-emergent-routines.md`
- `research/50-merchant-capability-substrate-coverage-map.md`

## Non-Negotiables

### 1. Vision and user experience come first, with no artificial cap on ambition

Every meaningful task should map back to the strongest merchant/operator
product we can imagine and justify. Do not shrink the vision to fit the current
stack, current packet shape, or traditional software instincts.

### 2. Start from the ideal operator experience, then work downward

Plan from merchant workflows, operator feeling, and product taste first.
Architecture, control primitives, and implementation detail should be derived
from the product surface, not used as the starting point.

### 3. The agent IS the synthesis layer — do not build custom orchestration

OpenClaw and Hermes are full agent operating systems with cross-tool reasoning,
native Google Workspace skills, persistent memory, cron, browser, sub-agents,
and arbitrary MCP server connectivity. An agent with the right tools, runtime
configuration, trust policy, and system prompt should not need custom
TypeScript for meeting prep, inbox triage, finance prep, review packets,
follow-ups, or supplier coordination. System prompt instructions and connected
substrate replace most hand-coded operator tools. Custom code is justified only
where no native or official substrate exists (Shopify Admin plugin) or where
the product feel requires it (system prompt, onboarding, trust boundaries).

### 4. MCP servers and native skills are the default integration path

The MCP ecosystem (April 2026) provides many official vendor-maintained servers
and other trustworthy agent-usable integrations. Use a live verified substrate
catalog to choose among them; do not build custom wrappers by default. A
capability pack is: MCP server connection + system prompt fragment + trust
boundary rules. Custom integration code is justified only when no official or
trusted MCP/native skill path exists.

### 5. The channel IS the product — not a delivery pipe

The primary product surface is the messaging channel where the operator lives.
Rich interactions (dashboards, approval workflows, review packets, generative
UI) must happen inline in the channel, not deferred to a separate web app.
Telegram is the primary shipping channel because Mini Apps enable full
HTML/CSS/JS rendering inside the chat. The merchant web app is the management
plane (signup, configuration, billing, audit), not the daily interaction
surface.

### 6. Merchant-zero experience comes before architecture

The owner is the first merchant. The product is judged by the full journey:
signup → connect systems → deploy → first interaction → ongoing value. Before
defining pack interfaces and trust boundary schemas, design and prove the
actual merchant experience end to end. Architecture follows product pressure.

### 7. Architecture is demand-pulled by real product pressure

Reliability, privacy, security, policy, audit, and workflow primitives are
added because an exposed workflow or authority boundary needs them, not because
the repo should pre-build every possible control layer.

### 8. Ship fast, but in reversible slices

Prefer ambitious but reversible slices that get the product closer to the
vision quickly and can be dogfooded on real workflows.

### 9. Product breadth comes before non-blocking optimization passes

Do not let local quality tuning, narrow optimization, or early hardening become
the main roadmap while the operator surface is still underbuilt. Expand the
credible end product first, then return for major quality passes unless an
issue is already blocking trust, safety, correctness, or deployability.

### 10. Agentic at the product surface, constrained at the authority boundary

The system should feel broad, alive, and capable. High-trust authority paths
must still remain explicit, reviewable, and governable.

### 11. Reliability is added where authority and product maturity require it

Retries, idempotency, auditability, observability, deletion, and recovery are
essential when the workflow or authority demands them. Do not use them as a
reason to pre-limit harmless product surface by default.

### 12. Privacy and security remain default requirements

Do not trade private-by-default behavior for convenience unless the tradeoff is
explicit, reviewed, and justified. Constrain secrets, authenticated sessions,
writes, money movement, customer contact, and other side effects first.

### 13. Known quality issues should stay visible without taking over active packets

When a packet finds a real but non-blocking quality weakness, record it in the
durable quality log instead of silently forgetting it or expanding the packet
by default. Keep the broad product build moving unless the issue has become a
true blocker.

### 14. The platform must outlive the current stack, but not at the cost of the surface

Models, runtimes, protocols, and agent-native tooling are replaceable edges.
But portability must not become an excuse to underuse the runtime and ecosystem
capabilities available today.

### 15. Shopify is the first vertical, not the whole company

Vertical work should strengthen the reusable operator platform rather than trap
the architecture inside one domain's assumptions.

## Development Implications

- Start from the ideal merchant/operator workflow, not from architecture diagrams.
- Before writing any custom tool code, ask: can the agent do this natively with
  the right system prompt instructions and connected substrate?
- Deprecate custom owner-surface tools when better substrate exists, but remove
  them from the live surface only after the configured replacement is proven on
  the target runtime.
- Deprecated owner-surface layers are temporary bridges only. Do not let them
  consume standalone roadmap time or interfere with the move toward configured
  native/MCP substrate.
- Default integration path: official MCP server > native runtime skill > custom code.
- Maintain a live verified substrate catalog and require packet drafts,
  implementation plans, and reviews to cite it.
- A capability pack = MCP config + system prompt fragment + trust rules. Not TypeScript.
- The Shopify Admin plugin is the only justified deep custom integration today.
- System prompt engineering is product work, not an afterthought.
- The operator must speak like a business partner, not an AI assistant: concise,
  situational, confident, businesslike, natural. No "I'd be happy to help" tone.
- Telegram is the primary shipping channel. Rich interactions (dashboards, approvals,
  review packets, generative UI) happen in the channel via Mini Apps, not deferred
  to a web app.
- The merchant web app is the management plane (signup, configuration, billing,
  audit), not the daily interaction surface.
- Merchant-zero end-to-end flow comes first. The owner is the first merchant.
- Keep side effects behind policy and approval boundaries.
- Add hardening in response to real authority and product pressure.
- Log non-blocking quality issues in `.handoff/QUALITY.md` rather than letting them silently sprawl the current packet.
- Treat dogfood, evals, and runtime observation as part of the product loop.
