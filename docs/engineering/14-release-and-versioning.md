# Release And Versioning

Use simple rules that preserve production discipline.

## Branching

- prefer short-lived branches
- keep diffs narrow and reviewable
- avoid long-running divergence

If Codex creates a branch, use the required `codex/` prefix.

## Commits

Prefer small commits with clear intent.

Recommended commit categories:

- `feat`
- `fix`
- `refactor`
- `test`
- `docs`
- `chore`
- `security`

## Release Notes

Record meaningful deployable changes in `.handoff/RELEASES.md`.

Each release entry should capture:

- date
- version or identifier
- scope
- risk level
- deploy notes
- rollback notes

## Versioning

For meaningful external or deployable milestones, use semantic versioning.

Treat these as version-worthy:

- new user-visible capability
- behavior changes on trust paths
- deployment or compatibility changes
- significant workflow, policy, or integration changes

## Deployment Discipline

- deploy thin slices
- prefer reversible changes
- monitor immediately after release
- record follow-up actions when a release knowingly ships with bounded gaps

## Do Not

- batch many unrelated changes into one release
- hide risky changes inside vague release notes
- assume that passing tests remove the need for rollback planning
