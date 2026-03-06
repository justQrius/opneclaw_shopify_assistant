# Engineering Doctrine

This file defines how the team should engineer changes in practice.

## Working Rule

Use a lightweight system that preserves speed without losing rigor.

## Core Rules

### 1. Always anchor work in project docs

Before making a meaningful change, read the relevant canonical documents and the
most relevant local implementation files.

### 2. Use external sources deliberately

For non-trivial work, use:

- internal project docs
- official documentation or primary vendor sources
- actual repos, example code, or reference implementations

Do not rely on generic recollection when the answer is likely to have changed.

### 3. Use coding agents as specialized workers, not as interchangeable chatbots

Default working pattern:

- one agent drives implementation
- one agent reviews critically
- one optional support lane fills research, spikes, or isolated subproblems when needed

Roles can rotate, but only one agent should own the main code path at a time.

Current repo-level default:

- Claude Code: planner / reviewer
- Codex: main implementor / integrator
- OpenCode: parallel execution / investigation lane

OpenCode may use its own internal subagents or orchestration model. That does
not change repo-level ownership. For packet tracking, OpenCode is still one
repo-level participant.

### 4. Use skills when the task benefits from repeatable specialized behavior

Examples:

- research skill for platform and market questions
- security skills for threat review or secure-by-default checks
- future project-specific skills for work packets, eval loops, release checks

### 5. Prefer thin vertical slices

A slice should ideally include:

- code
- tests
- evals if model behavior matters
- deployment consideration
- observability hooks if production impact matters

### 6. TDD and eval-driven development are both required

Use normal tests for deterministic behavior.
Use evals and scenario checks for model behavior.
Use both for production-critical agent workflows.

### 7. Design from first principles, then check current best practice

Do not copy patterns blindly from frameworks, vendor examples, or trending repos.
Use them as inputs after the problem and trust boundary are clear.

### 8. Keep changes reviewable

Prefer smaller diffs, explicit assumptions, and clear rollback logic over large
"complete" rewrites.

### 9. Record durable decisions

If a choice should govern future work, record it in `.handoff/DECISIONS.md`
instead of letting it live only in a conversation.

### 10. If a step is risky, make the risk visible

Document:

- assumptions
- unresolved questions
- deployment impact
- rollback plan

Silence is not safety.

## Default Tooling Order

1. Local repo docs and code
2. Official docs and primary sources
3. Real repos and reference implementations
4. Broader web or market sources
5. Experimental or trend-driven sources

## Default Work Split

- Research/design work should end in a concrete packet, decision, or architecture note.
- Implementation work should end in code, tests, and updated docs where needed.
- Review work should focus on bugs, regressions, security gaps, missing tests,
  and production risks before style commentary.
