## 2026-02-28

- `openclaw/plugin-sdk` in this worktree does not export `SecretRef` at `src/plugin-sdk/index.ts`; the extension file locally augments the module for type-checking.
- `extensions/shopify-assistant/index.ts` does not currently register `shopify.syncNow`; `extensions/shopify-assistant/src/sync.ts` exports `syncNowTool` for later wiring.
- Shopify Admin schema variance risk: `ProductVariant.inventoryQuantity` is assumed available; if missing, the inventory fetch will fail and the sync writes `meta.lastError`.

- `pnpm --dir=worktrees/shopify-assistant tsgo` currently fails for the shopify-assistant extension:
  - Tool registration type mismatch: `extensions/shopify-assistant/index.ts:232`..`extensions/shopify-assistant/index.ts:236` (`api.registerTool(syncNowTool|installCronTool|dailyBriefTool|evaluateAlertsTool|queryTool)`), because these tool objects implement `execute(args, context?)` instead of the plugin SDK tool signature `execute(toolCallId, params, signal?, onUpdate?)`.
  - File lock wrapper mismatch: `extensions/shopify-assistant/src/storage.ts:91`..`extensions/shopify-assistant/src/storage.ts:96` calls `withFileLock(filePath, fn)` but the SDK typing expects an options argument as well.
  - Strictness regressions in sync pagination: `extensions/shopify-assistant/src/sync.ts:235`, `extensions/shopify-assistant/src/sync.ts:242`, `extensions/shopify-assistant/src/sync.ts:248` (`implicit any` / inferred-any callback parameter).

- `extensions/shopify-assistant/SKILL.md:70`..`extensions/shopify-assistant/SKILL.md:88` shows `adminApiToken.source: "secret"`, but `extensions/shopify-assistant/src/secrets.ts:9` only models/handles `env|file|exec`.
- `extensions/shopify-assistant/SKILL.md:114`..`extensions/shopify-assistant/SKILL.md:116` documents `openclaw tool shopify.installCron` with no arguments, but `extensions/shopify-assistant/src/cron.ts:320`..`extensions/shopify-assistant/src/cron.ts:334` requires `storeKey` and `telegramChatId`.

## 2026-02-28 follow-up

- Updated `extensions/shopify-assistant/index.ts` tool registrations to adapter wrappers that expose SDK signature `execute(toolCallId, params, signal?, onUpdate?)` and still forward plugin config to existing tool implementations.
- Updated `extensions/shopify-assistant/src/sync.ts` GraphQL error mapping with explicit callback param typing and safer message coercion (`String(e.message ?? "Unknown error")`).
- Updated `extensions/shopify-assistant/SKILL.md` config/docs to use `adminApiToken.source: "env"` and explicit required `shopify.installCron` args (`--storeKey`, `--telegramChatId`).
- `pnpm --dir=worktrees/shopify-assistant tsgo` still fails in unrelated core files (`src/agents/pi-embedded-runner-extraparams.test.ts`, `test/helpers/gateway-e2e-harness.ts`, `extensions/shopify-assistant/src/sync-debounced.test.ts`).
- `pnpm --dir=worktrees/shopify-assistant test:fast` still fails on pre-existing unrelated tests (archive/symlink/security/docker/ios-team-id suites), not on modified Shopify extension files.
