## 2026-02-28

- `extensions/shopify-assistant/src/secrets.ts` follows the repo's Node ESM style (`node:` imports, async fs, exec with timeout).
- Secret file resolution: parse JSON first (supports primitives and `{ "value": ... }`), fall back to trimmed text.
- `extensions/shopify-assistant/src/sync.ts` writes `snapshots/latest.json`, `snapshots/snapshot-YYYY-MM-DD.json`, and `{baseDir}/meta.json` using atomic JSON writes under a file lock.
- Snapshot freshness uses `meta.asOf` and considers stale when `now - asOf > (refresh.everyHours * 2)`.
- MVP data model stays non-PII (no customer objects) and runs `validateNoPII()` on the full snapshot container before writing.

- Extension tests are wired via `vitest.extensions.config.ts` (not `vitest.unit.config.ts`). To run just this extension's tests:
  - `pnpm --dir=worktrees/shopify-assistant exec vitest run --config vitest.extensions.config.ts extensions/shopify-assistant`
- `lsp_diagnostics` can be clean while `pnpm --dir=worktrees/shopify-assistant tsgo` fails (tsgo is the stricter gate for plugin SDK typings / tool signatures).
- For legacy extension tools that still consume `context.pluginConfig`, an index-level registration adapter can expose the SDK `execute(toolCallId, params, signal?, onUpdate?)` signature while forwarding `{ pluginConfig: api.pluginConfig }` into the existing implementation.

## 2026-02-27 - OpenClaw Extension Patterns Research

### Extension Package Structure

**package.json** (`Reference/openclaw/extensions/voice-call/package.json`):
```json
{
  "name": "@openclaw/voice-call",
  "version": "2026.2.27",
  "type": "module",
  "dependencies": {
    "@sinclair/typebox": "0.34.48",
    "ws": "^8.19.0",
    "zod": "^4.3.6"
  },
  "openclaw": {
    "extensions": ["./index.ts"]
  }
}
```

### openclaw.plugin.json Pattern
- Located at extension root
- Contains `id`, `uiHints`, and `configSchema`
- `uiHints` defines config field metadata:
  - `label`: Display name
  - `placeholder`: Input placeholder
  - `sensitive: true`: Marks secrets (hidden in UI)
  - `advanced: true`: Marks advanced options
- `configSchema`: JSON Schema for validation

### index.ts Registration Pattern

**Minimal extension** (`Reference/openclaw/extensions/zalo/index.ts`):
```typescript
import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { emptyPluginConfigSchema } from "openclaw/plugin-sdk";

const plugin = {
  id: "zalo",
  name: "Zalo", 
  description: "Zalo channel plugin",
  configSchema: emptyPluginConfigSchema(),
  register(api: OpenClawPluginApi) {
    api.registerChannel({ plugin: zaloPlugin, dock: zaloDock });
    api.registerHttpHandler(handleWebhook);
  },
};
export default plugin;
```

**Complex extension** (`Reference/openclaw/extensions/voice-call/index.ts`):
- Uses custom `configSchema` object with `parse()`, `uiHints`, `jsonSchema`
- Registers tools via `api.registerTool()`
- Registers gateway methods via `api.registerGatewayMethod()` 
- Registers CLI via `api.registerCli()`
- Registers services via `api.registerService()` with `start`/`stop`

### Config Schema Pattern

**voice-call config** (`extensions/voice-call/src/config.ts`):
```typescript
import { z } from "zod";

export const VoiceCallConfigSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["telnyx", "twilio", "plivo", "mock"]),
  twilio: TwilioConfigSchema.optional(),
  telnyx: TelnyxConfigSchema.optional(),
  // ... more fields
});
```

**Registration with custom parse** (`voice-call/index.ts`):
```typescript
const voiceCallConfigSchema = {
  parse(value: unknown): VoiceCallConfig {
    // Transform/normalize raw config
    return VoiceCallConfigSchema.parse({ ... });
  },
  uiHints: { /* UI metadata */ },
  jsonSchema: { /* JSON Schema */ },
};
```

### Plugin SDK Storage Utilities

**json-store.ts** (`src/plugin-sdk/json-store.ts`):
```typescript
import { readJsonFileWithFallback, writeJsonFileAtomically } from "openclaw/plugin-sdk";

const { value, exists } = await readJsonFileWithFallback(path, defaultValue);
await writeJsonFileAtomically(path, data);
```

**file-lock.ts** (`src/plugin-sdk/file-lock.ts`):
```typescript
import { acquireFileLock, withFileLock } from "openclaw/plugin-sdk";

const lock = await acquireFileLock(path, {
  retries: { retries: 5, factor: 2, minTimeout: 100, maxTimeout: 10000 },
  stale: 60000,
});
await lock.release();

// Or use helper:
await withFileLock(path, options, async () => { /* work */ });
```

### Secret Handling Pattern

**types.secrets.ts** (`src/config/types.secrets.ts`):
```typescript
export type SecretRef = {
  source: "env" | "file" | "exec";
  provider: string;
  id: string;
};

// Detection
isSecretRef(value); // Returns boolean

// Coercion from string/legacy
coerceSecretRef(value, defaults?); // Returns SecretRef | null
```

**UI hint for secrets** (`openclaw.plugin.json`):
```json
{
  "uiHints": {
    "twilio.authToken": {
      "label": "Twilio Auth Token",
      "sensitive": true
    }
  }
}
```

### Plugin API (from types.ts)

```typescript
interface OpenClawPluginApi {
  id: string;
  name: string;
  config: OpenClawConfig;
  pluginConfig?: Record<string, unknown>;
  runtime: PluginRuntime;
  logger: PluginLogger;
  
  registerTool(tool: AnyAgentTool, opts?): void;
  registerHook(events: string[], handler, opts?): void;
  registerHttpHandler(handler): void;
  registerHttpRoute({ path, handler }): void;
  registerChannel(registration): void;
  registerGatewayMethod(method: string, handler): void;
  registerCli(registrar, opts?): void;
  registerService(service): void;
  registerProvider(provider): void;
  registerCommand(command): void;
  resolvePath(input: string): string;
}
```

### Test Pattern (Vitest)

**config.test.ts** (`extensions/voice-call/src/config.test.ts`):
```typescript
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("validateProviderConfig", () => {
  const originalEnv = { ...process.env };
  
  beforeEach(() => { /* setup */ });
  afterEach(() => { process.env = { ...originalEnv }; });
  
  it("passes validation when credentials come from config or environment", () => {
    const config = createBaseConfig("twilio");
    config.twilio = { accountSid: "AC123", authToken: "secret" };
    expect(validateProviderConfig(config)).toMatchObject({ valid: true, errors: [] });
  });
});
```

### Plugin Loader Mechanism

**loader.ts** (`src/plugins/loader.ts`):
- Uses `jiti` for dynamic TS module loading
- Resolves `openclaw/plugin-sdk` alias automatically
- Loads extensions from:
  - Bundled (in binary)
  - Global (user plugins dir)
  - Workspace (loadPaths config)
  - Config entries (explicitly configured)
- Creates plugin API with `createApi()` from registry
- Calls `register(api)` function on each enabled plugin

### Key Files to Reference

1. Extension skeleton: `Reference/openclaw/extensions/zalo/index.ts`
2. Complex extension: `Reference/openclaw/extensions/voice-call/index.ts`
3. Config schema: `Reference/openclaw/extensions/voice-call/src/config.ts`
4. Plugin SDK: `Reference/openclaw/src/plugin-sdk/index.ts`
5. Plugin types: `Reference/openclaw/src/plugins/types.ts`
6. Plugin loader: `Reference/openclaw/src/plugins/loader.ts`
7. Secret types: `Reference/openclaw/src/config/types.secrets.ts`
8. Storage: `Reference/openclaw/src/plugin-sdk/json-store.ts`, `file-lock.ts`
9. Test example: `Reference/openclaw/extensions/voice-call/src/config.test.ts`

## 2026-02-27 - Shopify Assistant Skeleton Reset

- `extensions/shopify-assistant/package.json` should mirror extension skeleton format used by `voice-call`: ESM package with `openclaw.extensions` pointing to `./index.ts`.
- `extensions/shopify-assistant/openclaw.plugin.json` can stay minimal: `id`, one `uiHints` entry, and an object `configSchema` with only an `enabled` boolean.
- Minimal plugin registration for loadability: export default object with `id/name/description/configSchema/register(api)` and register a trivial `shopify.ping` tool returning `pong`.
- Keep Node built-in imports in ESM `node:` form when needed (example used: `node:process`).
