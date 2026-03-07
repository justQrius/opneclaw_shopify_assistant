# OpenClaw Bridge Rollback

This rollback procedure applies to the current OpenClaw-based Shopify assistant
bridge deployment shape.

The current rollback is intentionally simple because the deployment baseline
avoids schema changes and new infrastructure dependencies.

## Roll back to the previous known-good revision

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

## Rollback verification

After rollback:

- confirm the gateway restarts successfully
- run `bash scripts/smoke-check.sh`
- confirm the plugin loads and connection checks pass

## Rollback notes

- No plugin config schema changes are required for this slice
- No snapshot/data migrations are introduced
- Rollback verification can be performed on a local dev host or dedicated
  staging host; remote rehearsal is recommended when available
