# Development Loop

This is the default flow for engineering work in this repo.

## Step 1: Start from the canonical docs

Read the most relevant documents in `research/` and `docs/engineering/`.
If there is tension, follow the precedence defined in
`research/27-research-consolidation-and-canonical-map.md`.

## Step 2: Start from the ideal product surface

Before architecture or implementation detail, define:

- what the best version of the user/operator workflow looks like
- what the assistant should feel like at the surface
- what capabilities the runtimes and ecosystem could already provide
- what authority or side effects make the slice risky

## Step 3: Frame the work packet

Before implementation, define:

- problem
- user / job to be done
- hypothesis
- user outcome / UX constraint
- root constraint / invariant
- assumptions to test
- smallest learning slice
- thin-slice scope
- out-of-scope
- affected files
- risks
- tests and evals
- deployment impact
- rollback plan

Use `.handoff/CURRENT.md` and the template in `.handoff/templates/work-packet.md`.

## Step 4: Build context deliberately

Gather:

- local code context
- canonical project docs
- external official docs where needed
- repo or implementation references where needed
- existing runtime-native and OSS options before custom work

Do not over-research. Stop when the next correct step is clear.

## Step 5: Design the thin slice from the vision downward

Use first principles and current best practice to define the smallest useful,
deployable, testable increment. Prefer the slice that teaches the most about
the target product surface, not just the slice that is easiest to harden.

## Step 6: Write tests and evals alongside the change

Use:

- unit and integration tests for deterministic behavior
- evals or scenario checks for model behavior
- integration or boundary checks for non-trivial workflow changes
- smoke checks for deployment-sensitive paths

## Step 7: Implement in small, reviewable steps

Prefer changes that are:

- easy to inspect
- easy to roll back
- easy to verify

## Step 8: Review aggressively

Reviews should prioritize:

- correctness
- root-cause fit
- regressions
- security
- user-workflow preservation
- missing tests and evals
- production and deployment risk

## Step 9: Separate blockers from later-quality work

Before widening a packet, decide which issues are:

- true blockers for the current slice
- later-quality work that should stay visible but deferred

Keep blockers in `.handoff/CURRENT.md`.
Log deferred quality work in `.handoff/QUALITY.md`.

## Step 10: Deploy thin slices quickly

If the slice is production-useful and reversible, favor shipping it rather than
waiting for adjacent nice-to-haves.

## Step 11: Observe the result

Check:

- logs
- metrics
- traces
- eval changes
- user-visible outcomes

## Step 12: Fold learning back into the repo

If the learning is durable, update:

- `research/`
- `docs/engineering/`
- `.handoff/DECISIONS.md`
- `.handoff/RELEASES.md`
- `.handoff/CURRENT.md` notes with disproven assumptions or repeated friction
- `.handoff/QUALITY.md` for non-blocking quality issues to revisit later

## Size Rule

When in doubt:

- preserve the ambitious product direction
- reduce implementation scope, not product imagination
- keep the slice deployable
- preserve production learning value
