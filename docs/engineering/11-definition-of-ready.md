# Definition Of Ready

Work should not move into implementation until these basics are clear.

## Required

- the problem is stated clearly
- the user or business outcome is clear
- the work maps to the vision and doctrine
- the thin-slice scope is defined
- out-of-scope items are named
- affected files or systems are identified
- relevant project docs are identified
- needed external sources are identified if applicable
- tests to write or update are known
- evals to write or run are known if model behavior matters
- deployment impact is known
- rollback approach is known

## Preferred

- edge cases are called out
- trust boundaries are identified
- likely reviewer concerns are anticipated
- instrumentation or observability implications are considered

## Not Ready

The work is not ready if it depends on:

- an undefined success condition
- hidden deployment risk
- unclear ownership
- a broad rewrite with no thin slice
- "we'll test it later" as the quality plan
