# Definition Of Done

Work is done only when the slice is usable, reviewable, and safe to move forward.

## Required

- code is implemented
- tests were added or updated where deterministic behavior changed
- evals or scenario checks were added or run where model behavior changed
- the main acceptance criteria are met
- reviewer-facing risks and assumptions are documented
- deployment impact is documented
- rollback path is documented when release risk exists
- relevant docs are updated if the change creates durable knowledge
- the work packet notes reflect what changed

## Review Complete Means

- major findings were addressed or explicitly accepted
- security-sensitive changes were reviewed with that lens
- production-impacting changes were checked for observability and recovery

## Not Done

Work is not done if:

- tests were skipped without explanation
- eval-sensitive behavior changed without any validation
- the packet and code diverged materially
- the deploy path is unknown
- the rollback path is unknown for a risky change
