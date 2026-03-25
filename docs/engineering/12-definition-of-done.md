# Definition Of Done

Work is done only when the slice is usable, reviewable, and safe to move forward.

## Required

- code is implemented
- tests were added or updated where deterministic behavior changed
- evals or scenario checks were added or run where model behavior changed
- at least one integration or boundary check was run for non-trivial workflow
  or system changes
- the main acceptance criteria are met
- reviewer-facing risks and assumptions are documented
- deployment impact is documented
- rollback path is documented when release risk exists
- relevant docs are updated if the change creates durable knowledge
- the work packet notes reflect what changed
- disproven assumptions or repeated friction were captured when the work
  surfaced them

## Review Complete Means

- major findings were addressed or explicitly accepted
- security-sensitive changes were reviewed with that lens
- production-impacting changes were checked for observability and recovery

## Not Done

Work is not done if:

- tests were skipped without explanation
- eval-sensitive behavior changed without any validation
- a non-trivial workflow change shipped with no integration or boundary check
- the packet and code diverged materially
- the deploy path is unknown
- the rollback path is unknown for a risky change
