# Scripts

## `smoke-check.sh`

Operator smoke-check for the current OpenClaw-based Shopify assistant
deployment.

Use with:

- `docs/operations/deploy.md`
- `docs/operations/rollback.md`
- `docs/operations/remote-host.md`

Run from the repo root on a host that can reach the OpenClaw gateway:

```bash
bash scripts/smoke-check.sh
```

It verifies:

- gateway responsiveness through the tool invoke API
- plugin load and expected tool registration
- Shopify API token validity
- cron installation when `SMOKE_REQUIRE_CRON=1`

If the script is copied from a Windows workstation onto a Linux host via an
archive transfer, normalize CRLF line endings before executing it. The exact
remote-host pattern is documented in `docs/operations/deploy.md` and
`docs/operations/remote-host.md`.

Inputs:

- `OPENCLAW_GATEWAY_TOKEN` from environment or `~/.openclaw/.env`
- `OPENCLAW_GATEWAY_PORT` from environment or `~/.openclaw/.env`
- optional `OPENCLAW_GATEWAY_HOST` (default `127.0.0.1`)
- optional `SMOKE_REQUIRE_CRON=1` to fail if no cron jobs are installed

## `audit_repo.py`

Validates the active engineering packet and the repo's core harness structure.

Run from the repo root:

```bash
python scripts/audit_repo.py .
```

It checks:

- required harness files for the current enforcement baseline
- whether `.handoff/CURRENT.md` is either a valid idle state or a packet with
  the required sections
- whether the packet template includes the required planning fields
- whether review linkage is present or at least warned about when relevant

## `check_packet_scope.py`

Inspects the current git working tree for obvious packet/scope/harness hygiene
violations.

Run from the repo root:

```bash
python scripts/check_packet_scope.py .
```

It checks:

- whether non-trivial local changes have an active packet in an approved working
  state
- whether harness changes also touch durable logs
- whether review-state work has the expected review-log touch

## `check_agent_drift.py`

Checks that the shared sections of `AGENTS.md` and `CLAUDE.md` stay aligned.

Run from the repo root:

```bash
python scripts/check_agent_drift.py .
```

## `packet_transition.py`

Applies a packet status transition and refreshes the `Updated` timestamp in
`.handoff/CURRENT.md`.

Run from the repo root:

```bash
python scripts/packet_transition.py review-requested .
```

## `validate_evidence.py`

Validates that expected review/close-out evidence artifacts exist.

Run from the repo root:

```bash
python scripts/validate_evidence.py .handoff/CURRENT.md
```

## `run_project_checks.py`

Runs the repo's standard harness checks, plus optional project-stack checks.

Harness only:

```bash
python scripts/run_project_checks.py .
```

Include project checks:

```bash
python scripts/run_project_checks.py . --include-project
```
