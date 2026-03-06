# Source Policy

Use sources in a strict hierarchy so engineering work stays current and grounded.

## Source Hierarchy

### Tier 1: Local truth

- canonical project docs
- local source code
- local tests
- decision logs

### Tier 2: Primary external sources

- official vendor docs
- official specs and standards
- official repos
- official example projects

### Tier 3: Implementation-grounding sources

- real reference repos
- maintained examples
- library source code
- protocol implementations

### Tier 4: Market and synthesis sources

- research labs
- practitioner writing
- benchmark and eval organizations
- trend and ecosystem scans

## Minimum Source Bar For Meaningful Work

For a non-trivial task, the packet or notes should usually reflect:

- at least one internal canonical source
- at least one primary external source if external behavior matters
- at least one code or repo reference if implementation details matter

## Freshness Rule

Refresh external assumptions when work depends on:

- fast-moving model capabilities
- framework APIs
- infrastructure products
- standards and protocols
- security guidance

## Recording Rule

Important sources should be recorded in:

- the work packet
- the notes section of `.handoff/CURRENT.md`
- the relevant research or engineering doc if the conclusion is durable

## Anti-Patterns

- copying examples without checking trust boundaries
- citing only marketing pages
- making platform decisions from one vendor's worldview
- using stale memory for rapidly changing APIs or model behavior
