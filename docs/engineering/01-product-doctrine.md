# Product Doctrine

This file turns the vision into daily engineering rules.

Canonical references:

- `research/05-full-product-vision.md`
- `research/41-merchant-operator-product-synthesis.md`
- `research/42-vision-first-runtime-native-doctrine.md`
- `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
- `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
- `research/23-technology-decision-scorecard-for-an-agent-native-platform.md`
- `research/27-research-consolidation-and-canonical-map.md`

## Non-Negotiables

### 1. Vision and user experience come first, with no artificial cap on ambition

Every meaningful task should map back to the strongest merchant/operator
product we can imagine and justify. Do not shrink the vision to fit the current
stack, current packet shape, or traditional software instincts.

### 2. Start from the ideal operator experience, then work downward

Plan from merchant workflows, operator feeling, and product taste first.
Architecture, control primitives, and implementation detail should be derived
from the product surface, not used as the starting point.

### 3. Runtime-native first

Hermes and OpenClaw should be treated as capable agent operating systems, not
as thin shells to be constrained before their native strengths are used.
Default to their built-ins and ecosystem breadth before inventing custom
surrounding layers.

### 4. Architecture is demand-pulled by real product pressure

Reliability, privacy, security, policy, audit, and workflow primitives are
added because an exposed workflow or authority boundary needs them, not because
the repo should pre-build every possible control layer.

### 5. Ship fast, but in reversible slices

Prefer ambitious but reversible slices that get the product closer to the
vision quickly and can be dogfooded on real workflows.

### 6. Product breadth comes before non-blocking optimization passes

Do not let local quality tuning, narrow optimization, or early hardening become
the main roadmap while the operator surface is still underbuilt. Expand the
credible end product first, then return for major quality passes unless an
issue is already blocking trust, safety, correctness, or deployability.

### 7. Agentic at the product surface, constrained at the authority boundary

The system should feel broad, alive, and capable. High-trust authority paths
must still remain explicit, reviewable, and governable.

### 8. Reliability is added where authority and product maturity require it

Retries, idempotency, auditability, observability, deletion, and recovery are
essential when the workflow or authority demands them. Do not use them as a
reason to pre-limit harmless product surface by default.

### 9. Privacy and security remain default requirements

Do not trade private-by-default behavior for convenience unless the tradeoff is
explicit, reviewed, and justified. Constrain secrets, authenticated sessions,
writes, money movement, customer contact, and other side effects first.

### 10. Known quality issues should stay visible without taking over active packets

When a packet finds a real but non-blocking quality weakness, record it in the
durable quality log instead of silently forgetting it or expanding the packet
by default. Keep the broad product build moving unless the issue has become a
true blocker.

### 11. The platform must outlive the current stack, but not at the cost of the surface

Models, runtimes, protocols, and agent-native tooling are replaceable edges.
But portability must not become an excuse to underuse the runtime and ecosystem
capabilities available today.

### 12. Shopify is the first vertical, not the whole company

Vertical work should strengthen the reusable operator platform rather than trap
the architecture inside one domain's assumptions.

## Development Implications

- Start from the ideal merchant/operator workflow, not from architecture diagrams.
- Use the broadest runtime-native and ecosystem capability that fits the job.
- Evaluate official built-ins, plugins, skills, MCP servers, CLIs, and proven OSS before custom work.
- Keep side effects behind policy and approval boundaries.
- Add hardening in response to real authority and product pressure.
- Log non-blocking quality issues in `.handoff/QUALITY.md` rather than letting them silently sprawl the current packet.
- Treat dogfood, evals, and runtime observation as part of the product loop.
