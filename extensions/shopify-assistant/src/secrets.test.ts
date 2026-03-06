import { describe, expect, it } from "vitest";
import { resolveSecretRef, SecretResolutionError } from "./secrets.js";

describe("resolveSecretRef", () => {
  it('rejects source "exec" when OPENCLAW_ALLOW_SECRET_EXEC is not enabled', async () => {
    await expect(
      resolveSecretRef(
        { source: "exec", provider: "default", id: "echo secret" },
        {}
      )
    ).rejects.toMatchObject({
      name: "SecretResolutionError",
      message: expect.stringContaining("OPENCLAW_ALLOW_SECRET_EXEC"),
    } satisfies Partial<SecretResolutionError>);
  });

  it("still resolves env secrets without exec permission", async () => {
    const result = await resolveSecretRef(
      { source: "env", provider: "default", id: "SHOPIFY_ADMIN_TOKEN" },
      { SHOPIFY_ADMIN_TOKEN: "  token-value  " }
    );
    expect(result.value).toBe("token-value");
    expect(result.source).toBe("env");
  });
});
