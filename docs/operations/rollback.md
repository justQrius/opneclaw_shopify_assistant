# OpenClaw Bridge Rollback

This rollback procedure applies to the retained OpenClaw-based rollback surface
for this repo.

Status note as of `2026-04-01`: the original learning host
`178.128.225.131` is no longer assigned to this repository. The current
composite-runtime rollback path is Hermes proof host -> hardened OpenClaw host
(`143.110.219.117`). Historical learning-host rollback notes are preserved
below for traceability only.

The current rollback is intentionally simple because the deployment baseline
avoids schema changes and new infrastructure dependencies.

## Roll back to the previous known-good revision

If the host has a real Git checkout, this is acceptable:

```bash
cd /opt/openclaw-assistant-business
git log --oneline -n 5
git checkout <previous-known-good-commit>
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway
bash scripts/smoke-check.sh
```

If the deployed change was a single bad commit on your branch, `git revert
<commit>` is also acceptable.

If the host was deployed from an operator-pushed archive instead of a Git
checkout, use a host-side release snapshot:

```bash
mkdir -p /home/openclaw/releases
tar -czf /home/openclaw/releases/<known-good>.tgz -C /home/openclaw openclaw_assistant_business

# ...after a bad deploy is detected...
rm -rf /home/openclaw/openclaw_assistant_business
tar -xzf /home/openclaw/releases/<known-good>.tgz -C /home/openclaw
rm -rf /tmp/tsx-1000
systemctl --user restart openclaw-gateway

mkdir -p /home/openclaw/tmp
tr -d '\r' < /home/openclaw/openclaw_assistant_business/scripts/smoke-check.sh > /home/openclaw/tmp/smoke-check.sh
chmod +x /home/openclaw/tmp/smoke-check.sh
OPENCLAW_ENV_FILE=/home/openclaw/.openclaw/.env OPENCLAW_GATEWAY_HOST=127.0.0.1 /home/openclaw/tmp/smoke-check.sh
```

The current learning host uses the archive-snapshot rollback pattern.

## Historical owner rollback after `WP-021`

At that stage, the owner runtime normally lived on the hardened host tenant
`proof-owner` and the learning host was retained as the rollback target.

Rollback steps:

```bash
# 1) Stop the hardened-host owner tenant
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 root@143.110.219.117 \
  "docker stop proof-owner"

# 2) Start the learning-host gateway
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 openclaw@178.128.225.131 \
  "systemctl --user start openclaw-gateway"

# 3) Smoke-check the learning-host owner runtime
ssh -F NUL -i C:\Users\shakt\.ssh\openclaw_bridge_do_ed25519 openclaw@178.128.225.131 \
  "mkdir -p /home/openclaw/tmp && \
   tr -d '\r' < /home/openclaw/openclaw_assistant_business/scripts/smoke-check.sh > /home/openclaw/tmp/smoke-check.sh && \
   chmod +x /home/openclaw/tmp/smoke-check.sh && \
   OPENCLAW_ENV_FILE=/home/openclaw/.openclaw/.env OPENCLAW_GATEWAY_HOST=127.0.0.1 /home/openclaw/tmp/smoke-check.sh"
```

Notes:

- the learning-host env was normalized during `WP-021` to use the replacement
  owner bot identity, so rollback does not revive the old conflicted owner bot
- `WP-022` removed the stale learning-host webhook subscription set, so a
  rollback that needs real webhook delivery beyond local smoke checks must
  re-create or repoint subscriptions to the learning-host public URL
- to return to the hardened boundary, stop the learning-host gateway again and
  start `proof-owner`

## Rollback verification

After rollback:

- confirm the gateway restarts successfully
- run the smoke check using the repo's current script path
- confirm the plugin loads and connection checks pass

## Rollback notes

- No plugin config schema changes are required for this slice
- No snapshot/data migrations are introduced
- Rollback verification can be performed on a local dev host or dedicated
  staging host; remote rehearsal is recommended when available
- The current learning host successfully rehearsed rollback by intentionally
  breaking `shopify.ping`, confirming smoke-check failure, restoring the host
  release snapshot, and re-running smoke checks successfully
- `WP-021` also rehearsed two-host owner rollback by stopping `proof-owner`,
  starting the learning host long enough to verify `shopify.status` and
  `@Clawownerbot`, then stopping the learning host again and returning
  `proof-owner` to service

## Current rollback pair after `WP-032`

The current repo-level rollback pair is documented in
`docs/operations/hermes-proof-host.md`:

- primary owner runtime: Hermes proof host `142.93.157.121`
- retained rollback runtime: hardened OpenClaw host `143.110.219.117`

The former learning host no longer participates in rollback for this repo.
