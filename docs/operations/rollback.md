# OpenClaw Bridge Rollback

This rollback procedure applies to the current OpenClaw-based Shopify assistant
bridge deployment shape.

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
