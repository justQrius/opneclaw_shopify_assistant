import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import http from "node:http";
import path from "node:path";

const config = loadConfig();
const pendingStates = new Map();

setInterval(pruneExpiredStates, 60_000).unref();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    if (req.method !== "GET") {
      return sendText(res, 405, "Method not allowed");
    }

    if (url.pathname === "/onboard" || url.pathname === "/onboard/") {
      return sendHtml(res, 200, renderFormPage(""));
    }

    if (url.pathname === "/onboard/auth") {
      return await handleAuth(url, res);
    }

    if (url.pathname === "/onboard/callback") {
      return await handleCallback(url, req, res);
    }

    if (url.pathname === "/onboard/pending") {
      return await handlePending(req, res);
    }

    return sendText(res, 404, "Not found");
  } catch (error) {
    console.error("[onboarding] unexpected error", error);
    return sendHtml(res, 500, renderStatusPage("Something went wrong", "Please try again later or contact the operator."));
  }
});

server.listen(config.port, config.host, () => {
  console.log(`[onboarding] listening on ${config.host}:${config.port}`);
});

function loadConfig() {
  const requiredScopes = (process.env.REQUIRED_SCOPES ?? "read_orders,read_products,read_inventory,read_customers")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const value = {
    host: process.env.HOST ?? "0.0.0.0",
    port: parseInt(process.env.PORT ?? "3000", 10),
    clientId: requireEnv("SHOPIFY_CLIENT_ID"),
    clientSecret: requireEnv("SHOPIFY_CLIENT_SECRET"),
    publicOrigin: trimTrailingSlash(requireEnv("PUBLIC_ORIGIN")),
    requiredScopes,
    pendingRoot: process.env.PENDING_ROOT ?? "/srv/openclaw-onboarding/pending",
    provisionedRoot: process.env.PROVISIONED_ROOT ?? "/srv/openclaw-onboarding/provisioned",
    stateTtlMs: parseInt(process.env.STATE_TTL_MS ?? "600000", 10),
    shopApiVersion: process.env.SHOPIFY_API_VERSION ?? "2026-01",
  };

  if (!Number.isFinite(value.port) || value.port <= 0) {
    throw new Error("PORT must be a positive integer");
  }
  if (!value.publicOrigin.startsWith("https://")) {
    throw new Error("PUBLIC_ORIGIN must start with https://");
  }

  return value;
}

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function trimTrailingSlash(value) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function sanitizeShopDomain(input) {
  const raw = input.trim().toLowerCase();
  const stripped = raw.replace(/^https?:\/\//, "").split("/")[0];
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(stripped)) {
    return null;
  }
  return stripped;
}

function sanitizeStoreDir(shop) {
  return shop.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function buildAuthorizeUrl(shop, state) {
  const url = new URL(`https://${shop}/admin/oauth/authorize`);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("scope", config.requiredScopes.join(","));
  url.searchParams.set("redirect_uri", `${config.publicOrigin}/onboard/callback`);
  url.searchParams.set("state", state);
  url.searchParams.append("grant_options[]", "offline");
  return url.toString();
}

async function handleAuth(url, res) {
  const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
  if (!shop) {
    console.warn("[onboarding] rejected invalid shop domain");
    return sendHtml(res, 400, renderFormPage("Enter a valid `*.myshopify.com` store domain."));
  }

  const state = randomBytes(24).toString("hex");
  pendingStates.set(state, { shop, createdAt: Date.now() });
  console.log("[onboarding] starting oauth", { shop });
  return redirect(res, buildAuthorizeUrl(shop, state));
}

async function handleCallback(url, req, res) {
  const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const hmac = url.searchParams.get("hmac") ?? "";

  if (!shop || !state || !code || !hmac) {
    console.warn("[onboarding] callback missing parameters");
    return sendHtml(res, 400, renderStatusPage("Invalid request", "The Shopify callback was missing required parameters."));
  }

  if (!verifyShopifyHmac(url.searchParams, config.clientSecret, hmac)) {
    console.warn("[onboarding] callback hmac validation failed", { shop });
    return sendHtml(res, 401, renderStatusPage("Connection failed", "The callback signature could not be verified. Please try again."));
  }

  const stateEntry = pendingStates.get(state);
  pendingStates.delete(state);
  if (!stateEntry || stateEntry.shop !== shop || Date.now() - stateEntry.createdAt > config.stateTtlMs) {
    console.warn("[onboarding] callback state validation failed", { shop });
    return sendHtml(res, 400, renderStatusPage("Connection expired", "This authorization attempt is no longer valid. Please start again."));
  }

  let tokenResponse;
  try {
    tokenResponse = await exchangeCodeForToken(shop, code);
  } catch (error) {
    console.error("[onboarding] token exchange failed", { shop, error: String(error) });
    return sendHtml(res, 502, renderStatusPage("Connection failed", "Shopify did not return a usable access token. Please try again."));
  }

  const grantedScopes = parseScopes(tokenResponse.scope ?? "");
  const missingScopes = config.requiredScopes.filter((scope) => !grantedScopes.has(scope));
  if (missingScopes.length > 0) {
    console.warn("[onboarding] token missing required scopes", { shop, missingScopes });
    return sendHtml(
      res,
      400,
      renderStatusPage("Permissions incomplete", `Please authorize all required read permissions and try again. Missing: ${escapeHtml(missingScopes.join(", "))}.`),
    );
  }

  try {
    await verifyShopIdentity(shop, tokenResponse.access_token);
  } catch (error) {
    console.error("[onboarding] shop verification failed", { shop, error: String(error) });
    return sendHtml(res, 400, renderStatusPage("Connection failed", "The Shopify token could not be verified for this store."));
  }

  try {
    await storePendingToken(shop, tokenResponse.access_token, [...grantedScopes]);
  } catch (error) {
    console.error("[onboarding] pending storage failed", { shop, error: String(error) });
    return sendHtml(res, 500, renderStatusPage("Connection failed", "The token could not be stored safely. Please contact the operator."));
  }

  console.log("[onboarding] stored verified pending token", { shop, scopes: [...grantedScopes] });
  return sendHtml(res, 200, renderStatusPage("Connected", "Your Shopify store is connected. An operator will complete setup shortly."));
}

async function handlePending(req, res) {
  const pending = await listPendingEntries();
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ pending }, null, 2));
}

function verifyShopifyHmac(searchParams, clientSecret, providedHmac) {
  const message = [...searchParams.entries()]
    .filter(([key]) => key !== "hmac" && key !== "signature")
    .sort(([leftKey, leftValue], [rightKey, rightValue]) => {
      const left = `${leftKey}=${leftValue}`;
      const right = `${rightKey}=${rightValue}`;
      return left.localeCompare(right);
    })
    .map(([key, value]) => `${key}=${value}`)
    .join("&");

  const expected = createHmac("sha256", clientSecret).update(message).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(providedHmac, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }
  return timingSafeEqual(expectedBuffer, providedBuffer);
}

async function exchangeCodeForToken(shop, code) {
  const response = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.access_token !== "string") {
    throw new Error(`token exchange failed: ${response.status}`);
  }
  return payload;
}

function parseScopes(value) {
  return new Set(
    value
      .split(",")
      .map((scope) => scope.trim())
      .filter(Boolean),
  );
}

async function verifyShopIdentity(expectedShop, accessToken) {
  const response = await fetch(`https://${expectedShop}/admin/api/${config.shopApiVersion}/shop.json`, {
    headers: {
      Accept: "application/json",
      "X-Shopify-Access-Token": accessToken,
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload?.shop?.myshopify_domain !== "string") {
    throw new Error(`shop identity request failed: ${response.status}`);
  }

  if (payload.shop.myshopify_domain.toLowerCase() !== expectedShop) {
    throw new Error("shop mismatch");
  }
}

async function storePendingToken(shop, accessToken, scopes) {
  const safeStore = sanitizeStoreDir(shop);
  const targetDir = path.join(config.pendingRoot, safeStore);
  await fs.mkdir(targetDir, { recursive: true, mode: 0o700 });
  await fs.chmod(targetDir, 0o700);

  const metadata = {
    shop,
    scopes,
    createdAt: new Date().toISOString(),
    suggestedTenant: safeStore,
    shopifyTokenPath: path.join(targetDir, "shopify-token.txt"),
    status: "pending",
  };

  await writeSecretFile(path.join(targetDir, "shopify-token.txt"), accessToken);
  await writeSecretFile(path.join(targetDir, "metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`);
}

async function writeSecretFile(targetPath, contents) {
  await fs.writeFile(targetPath, contents, { encoding: "utf8", mode: 0o600 });
  await fs.chmod(targetPath, 0o600);
}

async function listPendingEntries() {
  try {
    const entries = await fs.readdir(config.pendingRoot, { withFileTypes: true });
    const pending = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const metadataPath = path.join(config.pendingRoot, entry.name, "metadata.json");
      try {
        const metadata = JSON.parse(await fs.readFile(metadataPath, "utf8"));
        pending.push({
          id: entry.name,
          shop: metadata.shop,
          scopes: metadata.scopes,
          createdAt: metadata.createdAt,
          suggestedTenant: metadata.suggestedTenant,
          status: metadata.status ?? "pending",
        });
      } catch {
        pending.push({
          id: entry.name,
          shop: entry.name,
          scopes: [],
          createdAt: null,
        });
      }
    }
    pending.sort((left, right) => (right.createdAt ?? "").localeCompare(left.createdAt ?? ""));
    return pending;
  } catch (error) {
    if (error?.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

function pruneExpiredStates() {
  const cutoff = Date.now() - config.stateTtlMs;
  for (const [state, entry] of pendingStates.entries()) {
    if (entry.createdAt < cutoff) {
      pendingStates.delete(state);
    }
  }
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

function sendText(res, statusCode, body) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(`${body}\n`);
}

function sendHtml(res, statusCode, body) {
  res.writeHead(statusCode, { "Content-Type": "text/html; charset=utf-8" });
  res.end(body);
}

function renderFormPage(errorMessage) {
  const escapedError = errorMessage ? `<p class="error">${escapeHtml(errorMessage)}</p>` : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Connect Shopify</title>
    <style>
      body { font-family: sans-serif; max-width: 34rem; margin: 3rem auto; padding: 0 1rem; }
      form { display: grid; gap: 0.75rem; }
      input { padding: 0.75rem; font-size: 1rem; }
      button { padding: 0.75rem 1rem; font-size: 1rem; }
      .error { color: #9a3412; }
    </style>
  </head>
  <body>
    <h1>Connect your Shopify store</h1>
    <p>Enter your <code>*.myshopify.com</code> store URL and continue to Shopify to authorize read-only access.</p>
    ${escapedError}
    <form method="get" action="/onboard/auth">
      <label for="shop">Shopify store</label>
      <input id="shop" name="shop" type="text" placeholder="your-store.myshopify.com" required />
      <button type="submit">Connect Shopify</button>
    </form>
  </body>
</html>`;
}

function renderStatusPage(title, message) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: sans-serif; max-width: 34rem; margin: 3rem auto; padding: 0 1rem; }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
  </body>
</html>`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
