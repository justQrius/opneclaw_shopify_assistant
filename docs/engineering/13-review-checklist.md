# Review Checklist

Use this checklist for code review, design review, and release review.

## Review Priority Order

1. Correctness
2. Behavioral regressions
3. Security and trust boundaries
4. Missing tests or eval coverage
5. Deployment and recovery risk
6. Maintainability
7. Style

## Core Questions

- Does the change solve the stated problem?
- Does it address the root cause or only a symptom?
- Does it match the packet scope?
- Does it violate the product or engineering doctrine?
- Does it preserve the intended user or operator workflow?
- Were the stated assumptions actually tested?
- Are trust boundaries still explicit?
- Could this double-execute, race, or silently fail?
- Are auth, secrets, and approvals handled correctly?
- Are tests and evals proportionate to the risk?
- Was an integration or boundary check run where the change crosses real
  systems?
- Is the change observable in production?
- Is rollback practical?

## Review Types

### Design review

Check:

- first-principles coherence
- user-job and UX-constraint fit
- architecture fit
- boundary placement
- production implications

### Implementation review

Check:

- logic correctness
- edge cases
- code quality
- tests and evals

### Release review

Check:

- versioning and release notes
- deployment steps
- rollback steps
- operational visibility

## Multi-Agent Rule

The non-driving agent should optimize for finding:

- bugs
- weak assumptions
- hidden coupling
- missing validation

not for rephrasing the implementation.
