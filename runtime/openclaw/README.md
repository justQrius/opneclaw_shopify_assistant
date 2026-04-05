# OpenClaw Runtime

This path is the OpenClaw runtime adapter surface.

Scope:

- preserve and improve the OpenClaw-side merchant/operator product surface
- support dual-runtime parity work against the shared broker/domain/workflow layers
- keep rollback viability intact while OpenClaw catch-up and parity work proceeds
- isolate OpenClaw-specific runtime shaping, config, and adapter behavior from runtime-neutral core logic
- carry thin repo-owned OpenClaw capability layers when a runtime-local
  substrate needs narrowing for trust reasons (for example the `WP-041`
  Google Workspace read/prepare wrappers over `gws`)

Non-scope:

- duplicated business logic copied from Hermes or shared services
- OpenClaw-specific forks of runtime-neutral product logic
- using OpenClaw as a reason to widen authority boundaries outside the shared trust model
