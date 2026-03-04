# Current Work Packet

## WP-005 — Validate plugin on live OpenClaw instance after recent changes

**Status:** draft
**Gate:** G0 (operational validation)
**Drafted:** 2026-03-04T05:00:00Z
**Author:** Claude Code

### Context for New Sessions

This repo develops the `shopify-assistant` plugin for OpenClaw. Read `CLAUDE.md`
(or `AGENTS.md` for Codex) for full project context, conventions, and the
collaboration process.

**What happened before this packet:**
- WP-002: Wired webhook HTTP handler into plugin registration (`registerHttpHandler`)
- WP-003: Added `app/uninstalled` webhook topic routing with tenant cleanup
- WP-004: Fixed test infrastructure — all 7 test suites / 65 tests pass locally

The plugin is **already installed and configured** on the Owner's Linux system.
This packet validates the recent changes work on that live instance.

### Hypothesis

WP-002 and WP-003 added webhook handler registration and uninstall topic routing.
These changes have unit tests but have never been validated on a live OpenClaw
gateway. There may be runtime issues (import resolution, execute signature
mismatches, missing env vars) that only surface when the gateway loads the plugin.

### Scope

**In scope:**

1. **Sync repo on the Linux system** — `git pull` to get WP-002/003/004 changes.

2. **Restart gateway with cache clear** — Pick up new code:
   ```bash
   rm -rf /tmp/tsx-1000
   systemctl --user restart openclaw-gateway
   ```

3. **Verify plugin loads without errors:**
   ```bash
   journalctl --user -u openclaw-gateway -n 50
   ```
   Look for: plugin registration messages, any import/syntax errors.

4. **Test basic tool execution** via gateway HTTP API:
   ```bash
   TOKEN=$(grep OPENCLAW_GATEWAY_TOKEN ~/.openclaw/.env | cut -d= -f2)

   # Test connection
   curl -s -X POST http://localhost:18789/tools/invoke \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"tool": "shopify.testConnection", "args": {}, "sessionKey": "main"}'

   # Test sync
   curl -s -X POST http://localhost:18789/tools/invoke \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"tool": "shopify.syncNow", "args": {}, "sessionKey": "main"}'

   # Test status
   curl -s -X POST http://localhost:18789/tools/invoke \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"tool": "shopify.status", "args": {}, "sessionKey": "main"}'

   # Test ping
   curl -s -X POST http://localhost:18789/tools/invoke \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"tool": "shopify.ping", "args": {}, "sessionKey": "main"}'
   ```

5. **Verify webhook handler registration** — Check gateway logs for
   `registerHttpHandler` confirmation. The webhook endpoint itself can't be
   tested without a public URL, but we can confirm the handler is wired up.

6. **Document any issues found** — Add findings to the Notes section below.

7. **Fix any bugs** — If runtime errors surface, fix them in the plugin code.
   Each fix gets documented with root cause in the Notes section.

**Out of scope:**
- Webhook end-to-end testing (requires public URL / tunnel)
- Adding new features
- Writing new unit tests (separate WP)
- Modifying OpenClaw core/gateway code
- Setting up new Shopify OAuth tokens (already configured)

### Affected Files

| File | Change |
|---|---|
| `extensions/shopify-assistant/SKILL.md` | Documentation fixes if needed |
| `extensions/shopify-assistant/src/*.ts` | Bug fixes if discovered |
| `extensions/shopify-assistant/index.ts` | Bug fixes if discovered |

### Acceptance Criteria

1. Plugin loads on live gateway without startup errors.
2. `shopify.ping` returns `pong`.
3. `shopify.testConnection` returns store name.
4. `shopify.syncNow` completes and writes snapshots.
5. `shopify.status` returns dashboard data.
6. Gateway logs show no errors from plugin registration.
7. All 7 existing test suites still pass after any code changes (65/65).

### Safety Constraints

- Do not commit Shopify tokens, store domains, or chat IDs to git.
- Do not modify OpenClaw gateway code.
- Any code fixes must preserve existing test results (65/65 passing).
- Config changes on the Linux system are Owner-directed.
- Always clear tsx cache before restarting gateway.

### Rollback Plan

Code fixes: revert individual commits. If plugin fails to load after update,
revert to the pre-WP-002 commit (`c06acf9`) and restart gateway.

### Review Checklist

- [ ] Plugin loads on live gateway without errors
- [ ] ping, testConnection, syncNow, status all respond correctly
- [ ] Gateway logs clean (no import errors, no signature mismatches)
- [ ] No secrets committed to git
- [ ] Existing tests still pass (65/65) after any fixes
- [ ] SKILL.md updated if any steps were inaccurate

---

### Notes / Discussion

*Awaiting Codex review.*

**Session setup for Linux system:**
Both agents will start fresh sessions on the Linux system. Context comes from:
- `CLAUDE.md` / `AGENTS.md` — project conventions, collaboration process
- `.handoff/CURRENT.md` — this work packet (the active task)
- `.handoff/DECISIONS.md` — architectural decisions
- `.handoff/archive/` — completed work packets (WP-002, WP-003, WP-004)
- `git log` — commit history with detailed messages

The plugin is already installed and configured. No OAuth setup needed.
Focus is on validating that recent code changes (WP-002 webhook wiring,
WP-003 uninstall handler) work at runtime on the live gateway.
