# First Principles And Design Thinking

Use this document when work needs stronger end-to-end discipline across
planning, research, implementation, review, release, and learning.

## First-Principles Thinking

Reduce the work to:

- root problem
- user or operator job
- constraints
- invariants
- assumptions
- smallest learning slice

Ask what must remain true, what can stay flexible, and which assumption should
be tested first.

## Design Thinking

Keep the real workflow explicit:

- what job is the merchant, operator, or internal maintainer trying to get done?
- where is the actual friction in that workflow?
- what outcome should improve?
- what UX or operational constraint must remain true?
- how will we know the workflow got better after release?

## Rules

- planning must name the user job, root problem, constraints, assumptions, and
  intended learning objective
- research must distinguish canon, current official docs, and reference
  implementations
- development must test the riskiest assumption early and integrate against
  real boundaries
- review must ask whether the change fixes a root cause or only a symptom
- release must define how user-facing or operator-facing improvement will be
  observed
- learning capture must record disproven assumptions, workflow friction, and
  durable insights

## This Repo's Primary Workflows

Most slices in this repo affect one or more of these workflows:

- merchant-facing assistant behavior
- operator onboarding / provisioning / deployment flows
- multi-agent engineering collaboration in this repository

When a slice touches one of those loops, the packet should make the affected
workflow explicit instead of assuming reviewers will infer it from code alone.
