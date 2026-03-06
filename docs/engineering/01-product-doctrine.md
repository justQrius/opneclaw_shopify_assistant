# Product Doctrine

This file turns the vision into daily engineering rules.

Canonical references:

- `research/05-full-product-vision.md`
- `research/20-vision-first-technical-doctrine-for-a-private-personal-assistant-platform.md`
- `research/22-reference-architecture-for-a-private-personal-assistant-platform.md`
- `research/23-technology-decision-scorecard-for-an-agent-native-platform.md`
- `research/27-research-consolidation-and-canonical-map.md`

## Non-Negotiables

### 1. Vision is the north star

Every meaningful task should map back to the product vision: a truly personal,
private, secure, reliable assistant that can become part of daily life and work.

### 2. Production comes first

Build for deployment and production learning first, not for local completeness.
Favor thin slices that can be shipped, observed, and iterated.

### 3. Ship fast, but in reversible slices

Prefer:

- a narrow deployable path
- clear rollback
- instrumentation from the first useful slice

Avoid large speculative batches.

### 4. Agentic at the product surface, deterministic at the trust boundary

The system should feel magical to the user, but high-risk execution paths must
remain explicit, reviewable, and governable.

### 5. Reliability is part of the product

Retries, idempotency, auditability, observability, deletion, and recovery are
not secondary concerns. They are product features.

### 6. Privacy and security are default requirements

Do not trade private-by-default behavior for convenience unless the tradeoff is
explicit, reviewed, and justified.

### 7. The platform must outlive the current stack

Models, runtimes, protocols, and agent-native tooling are replaceable edges.
Durable value should live in trust, workflows, domain packages, policy, memory
boundaries, and operator-grade execution.

### 8. Shopify is the first vertical, not the whole company

Vertical work should strengthen the reusable platform rather than trap the
architecture inside one domain's assumptions.

## Development Implications

- Start from user outcome, not tool novelty.
- Choose the least autonomous pattern that achieves the outcome.
- Keep side effects behind policy and approval boundaries.
- Write code so domain logic can survive runtime swaps.
- Prefer official APIs and primary-source documentation on trust paths.
- Treat evals and runtime observation as part of the product loop.
