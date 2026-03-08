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
