import { spawn } from "node:child_process";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_SESSION_COOKIE = "shopify_assistant_session";
const DEFAULT_PROVISIONING_TIMEOUT_MS = 15 * 60 * 1000;

export function requireEnv(name, env = process.env) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export function trimTrailingSlash(value) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function parseCommandEnv(name, fallback) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.some((entry) => typeof entry !== "string" || !entry)) {
    throw new Error(`${name} must be a JSON array of non-empty strings`);
  }
  return parsed;
}

export function loadConfig(env = process.env) {
  const requiredScopes = (env.REQUIRED_SCOPES ?? "read_orders,read_products,read_inventory,read_customers")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const repoRoot = env.REPO_ROOT ?? "/app";
  const value = {
    host: env.HOST ?? "0.0.0.0",
    port: parseInt(env.PORT ?? "3000", 10),
    clientId: requireEnv("SHOPIFY_CLIENT_ID", env),
    clientSecret: requireEnv("SHOPIFY_CLIENT_SECRET", env),
    publicOrigin: trimTrailingSlash(requireEnv("PUBLIC_ORIGIN", env)),
    requiredScopes,
    pendingRoot: env.PENDING_ROOT ?? "/srv/openclaw-onboarding/pending",
    provisionedRoot: env.PROVISIONED_ROOT ?? "/srv/openclaw-onboarding/provisioned",
    stateTtlMs: parseInt(env.STATE_TTL_MS ?? "600000", 10),
    provisioningTimeoutMs: parseInt(env.PROVISIONING_TIMEOUT_MS ?? `${DEFAULT_PROVISIONING_TIMEOUT_MS}`, 10),
    shopApiVersion: env.SHOPIFY_API_VERSION ?? "2026-01",
    telegramBotUsername: requireEnv("TELEGRAM_BOT_USERNAME", env),
    sessionSecret: requireEnv("SESSION_SECRET", env),
    sessionCookieName: env.SESSION_COOKIE_NAME?.trim() || DEFAULT_SESSION_COOKIE,
    sessionTtlMs: parseInt(env.SESSION_TTL_MS ?? `${60 * 60 * 1000}`, 10),
    lifecycleApiToken: env.LIFECYCLE_API_TOKEN?.trim() || "",
    approveCommand: parseCommandEnv("APPROVE_ONBOARDING_COMMAND_JSON", [path.join(repoRoot, "ops", "approve-onboarding.sh")]),
    tenantStatusCommand: parseCommandEnv("TENANT_STATUS_COMMAND_JSON", [path.join(repoRoot, "ops", "tenant-status.sh")]),
    tenantRemoveCommand: parseCommandEnv("TENANT_REMOVE_COMMAND_JSON", [path.join(repoRoot, "ops", "tenant-remove.sh")]),
  };
  if (!Number.isFinite(value.port) || value.port <= 0) throw new Error("PORT must be a positive integer");
  if (!Number.isFinite(value.provisioningTimeoutMs) || value.provisioningTimeoutMs < 60_000) {
    throw new Error("PROVISIONING_TIMEOUT_MS must be at least 60000");
  }
  if (!Number.isFinite(value.sessionTtlMs) || value.sessionTtlMs < 60_000) {
    throw new Error("SESSION_TTL_MS must be at least 60000");
  }
  if (!value.publicOrigin.startsWith("https://")) throw new Error("PUBLIC_ORIGIN must start with https://");
  return value;
}

export function sanitizeShopDomain(input) {
  const raw = String(input ?? "").trim().toLowerCase();
  const stripped = raw.replace(/^https?:\/\//, "").split("/")[0];
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(stripped)) return null;
  return stripped;
}

export function sanitizeStoreDir(shop) {
  return shop.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function sanitizeChatId(input) {
  const raw = String(input ?? "").trim();
  if (!/^-?[1-9]\d*$/.test(raw)) return null;
  return raw;
}

function metadataDirForShop(root, shop) {
  return path.join(root, sanitizeStoreDir(shop));
}

function metadataPathForShop(root, shop) {
  return path.join(metadataDirForShop(root, shop), "metadata.json");
}

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true, mode: 0o700 });
  await fs.chmod(dirPath, 0o700).catch(() => undefined);
}

async function writeSecretFile(targetPath, contents) {
  await fs.writeFile(targetPath, contents, { encoding: "utf8", mode: 0o600 });
  await fs.chmod(targetPath, 0o600).catch(() => undefined);
}

async function writeJsonAtomic(targetPath, value) {
  const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmpPath, `${JSON.stringify(value, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  await fs.rename(tmpPath, targetPath);
}

async function readJson(targetPath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(targetPath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return fallback;
    throw error;
  }
}

async function findRequestLocation(config, shop) {
  const pendingPath = metadataPathForShop(config.pendingRoot, shop);
  if (await fileExists(pendingPath)) {
    return {
      root: config.pendingRoot,
      dir: path.dirname(pendingPath),
      metadataPath: pendingPath,
      metadata: await readJson(pendingPath, null),
    };
  }
  const provisionedPath = metadataPathForShop(config.provisionedRoot, shop);
  if (await fileExists(provisionedPath)) {
    return {
      root: config.provisionedRoot,
      dir: path.dirname(provisionedPath),
      metadataPath: provisionedPath,
      metadata: await readJson(provisionedPath, null),
    };
  }
  return null;
}

async function findMerchantStatusLocation(config, shop) {
  const pendingPath = metadataPathForShop(config.pendingRoot, shop);
  const provisionedPath = metadataPathForShop(config.provisionedRoot, shop);

  const pendingExists = await fileExists(pendingPath);
  const provisionedExists = await fileExists(provisionedPath);

  const pending = pendingExists
    ? {
        root: config.pendingRoot,
        dir: path.dirname(pendingPath),
        metadataPath: pendingPath,
        metadata: await readJson(pendingPath, null),
      }
    : null;
  const provisioned = provisionedExists
    ? {
        root: config.provisionedRoot,
        dir: path.dirname(provisionedPath),
        metadataPath: provisionedPath,
        metadata: await readJson(provisionedPath, null),
      }
    : null;

  if (!pending?.metadata) return provisioned;
  if (!provisioned?.metadata) return pending;

  const pendingStatus = pending.metadata.status ?? "pending";
  if (pendingStatus === "pending" || pendingStatus === "provisioning") {
    return pending;
  }

  return provisioned;
}

export { findMerchantStatusLocation };

function isActiveProvisionedRecord(metadata) {
  if (!metadata || metadata.status !== "provisioned") return false;
  if (metadata.disconnectedAt || metadata.status === "disconnected") return false;
  return Boolean(metadata.tenant ?? metadata.provisioning?.tenant);
}

async function findActiveProvisionedLocation(config, shop) {
  const provisionedPath = metadataPathForShop(config.provisionedRoot, shop);
  if (!(await fileExists(provisionedPath))) return null;
  const metadata = await readJson(provisionedPath, null);
  if (!isActiveProvisionedRecord(metadata)) return null;
  return {
    root: config.provisionedRoot,
    dir: path.dirname(provisionedPath),
    metadataPath: provisionedPath,
    metadata,
  };
}

async function updateMetadataAt(metadataPath, updater) {
  const current = (await readJson(metadataPath, {})) ?? {};
  const next = await updater(current);
  await writeJsonAtomic(metadataPath, next);
  return next;
}

export function buildAuthorizeUrl(config, shop, state) {
  const url = new URL(`https://${shop}/admin/oauth/authorize`);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("scope", config.requiredScopes.join(","));
  url.searchParams.set("redirect_uri", `${config.publicOrigin}/onboard/callback`);
  url.searchParams.set("state", state);
  url.searchParams.append("grant_options[]", "offline");
  return url.toString();
}

export function verifyShopifyHmac(searchParams, clientSecret, providedHmac) {
  const message = [...searchParams.entries()]
    .filter(([key]) => key !== "hmac" && key !== "signature")
    .sort(([leftKey, leftValue], [rightKey, rightValue]) => `${leftKey}=${leftValue}`.localeCompare(`${rightKey}=${rightValue}`))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const expected = createHmac("sha256", clientSecret).update(message).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(providedHmac, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, providedBuffer);
}

async function exchangeCodeForToken(config, shop, code) {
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
  return new Set(String(value ?? "").split(",").map((scope) => scope.trim()).filter(Boolean));
}

async function verifyShopIdentity(config, expectedShop, accessToken) {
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

function buildPendingMetadata(prior, targetDir, shop, scopes, options = {}) {
  const now = new Date().toISOString();
  const resetLifecycle = options.resetLifecycle === true;
  const next = {
    ...prior,
    shop,
    scopes,
    createdAt: resetLifecycle ? now : prior.createdAt ?? now,
    updatedAt: now,
    suggestedTenant: prior.suggestedTenant ?? sanitizeStoreDir(shop),
    shopifyTokenPath: path.join(targetDir, "shopify-token.txt"),
    status: prior.status === "provisioning" && !resetLifecycle ? "provisioning" : "pending",
  };
  if (resetLifecycle) {
    delete next.tenant;
    delete next.hostPort;
    delete next.provisionedAt;
    delete next.disconnectedAt;
    delete next.disconnectSource;
    delete next.failedAt;
    delete next.lastError;
    delete next.lastFailure;
    delete next.lastWarning;
    delete next.provisioningStartedAt;
    delete next.provisioningSpawnedAt;
    delete next.provisioning;
  }
  return next;
}

export async function storePendingToken(config, shop, accessToken, scopes) {
  const existing = await findRequestLocation(config, shop);
  const targetDir = metadataDirForShop(config.pendingRoot, shop);
  await ensureDir(targetDir);
  const prior = existing?.metadata ?? {};
  const metadata = buildPendingMetadata(prior, targetDir, shop, scopes, {
    resetLifecycle: existing?.root === config.provisionedRoot || prior.status === "provisioned" || prior.status === "disconnected",
  });
  await writeSecretFile(path.join(targetDir, "shopify-token.txt"), accessToken);
  await writeJsonAtomic(path.join(targetDir, "metadata.json"), metadata);
  return metadata;
}

function readCookie(req, name) {
  const header = req.headers.cookie ?? "";
  for (const pair of header.split(";").map((part) => part.trim()).filter(Boolean)) {
    const [key, ...rest] = pair.split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function signSessionCookie(config, shop, issuedAtMs) {
  const payload = `${shop}|${issuedAtMs}`;
  const signature = createHmac("sha256", config.sessionSecret).update(payload).digest("hex");
  return Buffer.from(`${payload}|${signature}`, "utf8").toString("base64url");
}

export function verifySessionCookie(config, cookieValue, expectedShop) {
  if (!cookieValue) return { ok: false, reason: "missing" };
  let decoded = "";
  try {
    decoded = Buffer.from(cookieValue, "base64url").toString("utf8");
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const [shop, issuedAtRaw] = decoded.split("|");
  const issuedAtMs = Number(issuedAtRaw);
  if (!shop || !Number.isFinite(issuedAtMs)) return { ok: false, reason: "malformed" };
  const expected = signSessionCookie(config, shop, issuedAtMs);
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(cookieValue, "utf8");
  if (expectedBuffer.length !== providedBuffer.length || !timingSafeEqual(expectedBuffer, providedBuffer)) {
    return { ok: false, reason: "invalid" };
  }
  if (Date.now() - issuedAtMs > config.sessionTtlMs) return { ok: false, reason: "expired" };
  if (expectedShop && shop !== expectedShop) return { ok: false, reason: "shop_mismatch" };
  return { ok: true, shop, issuedAtMs };
}

function sessionCookieHeader(config, shop) {
  const cookie = signSessionCookie(config, shop, Date.now());
  return `${config.sessionCookieName}=${encodeURIComponent(cookie)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(config.sessionTtlMs / 1000)}; Secure`;
}

function clearSessionCookieHeader(config) {
  return `${config.sessionCookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure`;
}

function sendText(res, statusCode, body) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(`${body}\n`);
}

function sendJson(res, statusCode, value) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(`${JSON.stringify(value)}\n`);
}

function sendHtml(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, { "Content-Type": "text/html; charset=utf-8", ...headers });
  res.end(body);
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers });
  res.end();
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function parseRequestBody(req) {
  const raw = await readBody(req);
  const contentType = (req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
  if (contentType === "application/json") {
    return raw ? JSON.parse(raw) : {};
  }
  if (contentType === "application/x-www-form-urlencoded") {
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }
  return {};
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderShell(title, body) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      :root { color-scheme: light; --ink: #16211f; --muted: #5d6f6b; --line: #d8e2db; --accent: #155b4a; --danger: #a53d2d; --bg: linear-gradient(180deg, #f3f6ef 0%, #eef4f2 100%); }
      body { font-family: Georgia, "Times New Roman", serif; background: var(--bg); color: var(--ink); margin: 0; }
      main { max-width: 42rem; margin: 3rem auto; padding: 0 1rem 4rem; }
      .panel { background: rgba(255,255,255,0.92); border: 1px solid var(--line); border-radius: 20px; padding: 1.5rem; box-shadow: 0 10px 40px rgba(22,33,31,0.08); }
      h1 { margin: 0 0 0.75rem; font-size: 2rem; line-height: 1.1; }
      p, li { font-size: 1rem; line-height: 1.6; }
      .muted { color: var(--muted); }
      form { display: grid; gap: 0.9rem; margin-top: 1rem; }
      input { padding: 0.9rem 1rem; font-size: 1rem; border: 1px solid var(--line); border-radius: 12px; }
      button, .button { display: inline-block; padding: 0.9rem 1.1rem; font-size: 1rem; border: none; border-radius: 12px; background: var(--accent); color: white; text-decoration: none; cursor: pointer; }
      .button.secondary { background: #eff5f2; color: var(--ink); border: 1px solid var(--line); }
      .button.danger, button.danger { background: var(--danger); }
      .stack { display: grid; gap: 0.75rem; }
      .hint { background: #dff1ea; padding: 0.85rem 1rem; border-radius: 12px; }
      .error { color: var(--danger); font-weight: 600; }
      .pill { display: inline-block; padding: 0.25rem 0.6rem; border-radius: 999px; font-size: 0.85rem; background: #edf2ef; }
      code { font-family: Consolas, monospace; background: #f4f7f5; padding: 0.12rem 0.28rem; border-radius: 6px; }
      .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-top: 1rem; }
    </style>
  </head>
  <body><main><section class="panel">${body}</section></main></body>
</html>`;
}

function renderFormPage(errorMessage = "") {
  const errorBlock = errorMessage ? `<p class="error">${escapeHtml(errorMessage)}</p>` : "";
  return renderShell(
    "Connect Shopify",
    `<h1>Connect your Shopify assistant</h1>
     <p class="muted">Start with your <code>*.myshopify.com</code> store. After Shopify confirms access, you'll connect Telegram and watch setup happen live.</p>
     ${errorBlock}
     <form method="get" action="/onboard/auth">
       <label for="shop">Shopify store</label>
       <input id="shop" name="shop" type="text" placeholder="your-store.myshopify.com" required />
       <button type="submit">Continue to Shopify</button>
     </form>`,
  );
}

function renderStatusPage(title, message, extra = "") {
  return renderShell(title, `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>${extra}`);
}

function hasShopifyLaunchContext(url) {
  return url.searchParams.has("hmac");
}

function validateShopifyLaunch(config, url) {
  const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
  const timestamp = url.searchParams.get("timestamp") ?? "";
  const hmac = url.searchParams.get("hmac") ?? "";

  if (!shop || !timestamp || !hmac) {
    return {
      ok: false,
      statusCode: 400,
      title: "Invalid launch",
      message: "The Shopify launch request was missing required signed parameters. Please restart from the install link.",
    };
  }

  if (!verifyShopifyHmac(url.searchParams, config.clientSecret, hmac)) {
    return {
      ok: false,
      statusCode: 401,
      title: "Launch verification failed",
      message: "The Shopify launch request could not be verified. Please restart from the install link.",
    };
  }

  const requestedClientId = url.searchParams.get("client_id")?.trim() ?? "";
  if (requestedClientId && requestedClientId !== config.clientId) {
    return {
      ok: false,
      statusCode: 409,
      title: "App mismatch",
      message: "This install link does not match the configured app identity. Please restart from the current install link.",
    };
  }

  return { ok: true, shop };
}

export function renderTelegramConnectPage(config, shop, errorMessage = "") {
  const errorBlock = errorMessage ? `<p class="error">${escapeHtml(errorMessage)}</p>` : "";
  const userInfoBotUrl = "https://t.me/userinfobot";
  const deliveryBotUrl = `https://t.me/${encodeURIComponent(config.telegramBotUsername)}`;
  return renderShell(
    "Connect Telegram",
    `<h1>Connect Telegram</h1>
     <p class="muted">Telegram is the only beta delivery channel in this slice.</p>
     <div class="hint stack">
       <strong>1. Find your chat ID</strong>
       <a class="button secondary" href="${userInfoBotUrl}" target="_blank" rel="noreferrer">Open @userinfobot</a>
       <strong>2. Send <code>/start</code></strong>
       <span><code>@userinfobot</code> will reply with your Telegram chat ID.</span>
       <strong>3. Paste the chat ID here</strong>
       <span>After setup, your assistant will deliver messages through <a href="${deliveryBotUrl}" target="_blank" rel="noreferrer">@${escapeHtml(config.telegramBotUsername)}</a>.</span>
     </div>
     ${errorBlock}
     <form method="post" action="/onboard/complete">
       <input type="hidden" name="shop" value="${escapeHtml(shop)}" />
       <label for="chatId">Telegram chat ID</label>
       <input id="chatId" name="chatId" type="text" inputmode="numeric" placeholder="123456789" required />
       <button type="submit">Complete setup</button>
     </form>`,
  );
}

function renderProgressPage(shop) {
  return renderShell(
    "Setting Up",
    `<h1>Setting up your assistant…</h1>
     <p class="muted">This page updates automatically while we create your tenant, install schedules, and send the first brief.</p>
     <p><span class="pill" id="status-pill">provisioning</span></p>
     <div id="progress-copy" class="stack"><p>Provisioning is in progress for <strong>${escapeHtml(shop)}</strong>.</p></div>
     <script>
       const shop = ${JSON.stringify(shop)};
       const poll = async () => {
         const response = await fetch('/onboard/status?shop=' + encodeURIComponent(shop), { credentials: 'same-origin' });
         const payload = await response.json();
         document.getElementById('status-pill').textContent = payload.status;
         if (payload.status === 'provisioned') {
           document.getElementById('progress-copy').innerHTML = '<p>Your assistant is ready.</p><div class="actions"><a class="button" href="/status?shop=' + encodeURIComponent(shop) + '">Open merchant status</a></div>';
           return;
         }
         if (payload.status === 'failed') {
           const reason = payload.lastError ? '<p class="error">Setup failed: ' + payload.lastError + '</p>' : '';
           document.getElementById('progress-copy').innerHTML = reason + '<div class="actions"><a class="button secondary" href="/onboard">Try again</a></div>';
           return;
         }
         setTimeout(poll, 2500);
       };
       poll().catch(() => setTimeout(poll, 4000));
     </script>`,
  );
}

function renderMerchantStatusPage(shop, metadata, tenantPayload) {
  const details = tenantPayload?.result?.details ?? tenantPayload?.details ?? {};
  const alertsSummary = typeof details.activeLowStockCount === "number" ? `${details.activeLowStockCount} active low-stock item(s)` : "No active alerts summary available";
  return renderShell(
    "Merchant Status",
    `<h1>${escapeHtml(shop)}</h1>
     <p class="muted">Your beta assistant status.</p>
     <div class="stack">
       <p><strong>Provisioning status:</strong> ${escapeHtml(metadata.status ?? "unknown")}</p>
       <p><strong>Last sync:</strong> ${escapeHtml(details.lastSyncAt ?? "n/a")}</p>
       <p><strong>Next sync:</strong> ${escapeHtml(details.nextScheduledAt ?? "n/a")}</p>
       <p><strong>Alerts:</strong> ${escapeHtml(alertsSummary)}</p>
       <p><strong>Channel:</strong> ${escapeHtml(details.deliveryChannel ?? "telegram")} → ${escapeHtml(details.deliveryTo ?? metadata?.delivery?.chatId ?? "n/a")}</p>
     </div>
     <div class="actions"><a class="button secondary" href="/status/disconnect?shop=${encodeURIComponent(shop)}">Disconnect</a></div>`,
  );
}

function renderDisconnectPage(shop) {
  return renderShell(
    "Disconnect Assistant",
    `<h1>Disconnect your assistant?</h1>
     <p class="muted">This removes the tenant container and deletes tenant state for <strong>${escapeHtml(shop)}</strong>.</p>
     <form method="post" action="/status/disconnect">
       <input type="hidden" name="shop" value="${escapeHtml(shop)}" />
       <div class="actions">
         <button class="danger" type="submit">Yes, disconnect</button>
         <a class="button secondary" href="/status?shop=${encodeURIComponent(shop)}">Cancel</a>
       </div>
     </form>`,
  );
}

function normalizeStatusForResponse(metadata) {
  const failure = metadata?.lastFailure;
  return {
    status: metadata?.status ?? "missing",
    shop: metadata?.shop ?? "",
    lastError:
      typeof metadata?.lastError === "string"
        ? metadata.lastError
        : typeof failure?.stderrSummary === "string"
          ? failure.stderrSummary
          : "",
    tenant: metadata?.tenant ?? metadata?.provisioning?.tenant ?? "",
  };
}

async function runCommand(command, args, options = {}) {
  return await new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      const result = { code: code ?? 1, stdout: Buffer.concat(stdout).toString("utf8"), stderr: Buffer.concat(stderr).toString("utf8") };
      if (result.code === 0) resolve(result);
      else {
        const error = new Error(result.stderr || `command exited with ${result.code}`);
        error.result = result;
        reject(error);
      }
    });
  });
}

function spawnDetached(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    detached: true,
    stdio: "ignore",
  });
  return child;
}

async function readProvisioningState(config, shop) {
  const location = await findMerchantStatusLocation(config, shop);
  if (!location || !location.metadata) return { status: "missing", shop, lastError: "shop_not_found" };
  let metadata = location.metadata;
  if (
    metadata.status === "provisioning" &&
    typeof metadata.provisioningStartedAt === "string" &&
    Date.now() - Date.parse(metadata.provisioningStartedAt) > config.provisioningTimeoutMs
  ) {
    metadata = await updateMetadataAt(location.metadataPath, (current) => ({
      ...current,
      status: "failed",
      updatedAt: new Date().toISOString(),
      failedAt: new Date().toISOString(),
      lastError: "provisioning_timeout",
      lastFailure: {
        step: "provisioning-timeout",
        exitCode: 1,
        stderrSummary: "provisioning_timeout",
        tenantCreated: false,
      },
    }));
  }
  return normalizeStatusForResponse(metadata);
}

async function listPendingEntries(config) {
  try {
    const entries = await fs.readdir(config.pendingRoot, { withFileTypes: true });
    const pending = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const metadata = await readJson(path.join(config.pendingRoot, entry.name, "metadata.json"), null);
      if (!metadata) continue;
      pending.push({ id: entry.name, shop: metadata.shop, createdAt: metadata.createdAt, status: metadata.status ?? "pending", delivery: metadata.delivery ?? null });
    }
    pending.sort((left, right) => String(right.createdAt ?? "").localeCompare(String(left.createdAt ?? "")));
    return pending;
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

function makeStateMap(config) {
  const pendingStates = new Map();
  const prune = () => {
    const cutoff = Date.now() - config.stateTtlMs;
    for (const [state, entry] of pendingStates.entries()) {
      if (entry.createdAt < cutoff) pendingStates.delete(state);
    }
  };
  setInterval(prune, 60_000).unref();
  return pendingStates;
}

export function createApp(config = loadConfig()) {
  const pendingStates = makeStateMap(config);

  async function startAuth(shop, res, mode = "onboard") {
    if (!shop) {
      return sendHtml(res, 400, renderFormPage("Enter a valid *.myshopify.com store domain."));
    }
    const state = randomBytes(24).toString("hex");
    pendingStates.set(state, { shop, mode, createdAt: Date.now() });
    return redirect(res, buildAuthorizeUrl(config, shop, state));
  }

  async function handleAuth(url, res, mode = "onboard") {
    const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
    return startAuth(shop, res, mode);
  }

  async function handleOnboardEntry(url, res) {
    if (!hasShopifyLaunchContext(url)) {
      return sendHtml(res, 200, renderFormPage(""));
    }

    const launch = validateShopifyLaunch(config, url);
    if (!launch.ok) {
      return sendHtml(res, launch.statusCode, renderStatusPage(launch.title, launch.message));
    }

    const activeProvisioned = await findActiveProvisionedLocation(config, launch.shop);
    if (activeProvisioned) {
      return redirect(res, `/status?shop=${encodeURIComponent(launch.shop)}`, {
        "Set-Cookie": sessionCookieHeader(config, launch.shop),
      });
    }

    return startAuth(launch.shop, res, "onboard");
  }

  async function handleCallback(url, res) {
    const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
    const state = url.searchParams.get("state") ?? "";
    const code = url.searchParams.get("code") ?? "";
    const hmac = url.searchParams.get("hmac") ?? "";
    if (!shop || !state || !code || !hmac) {
      return sendHtml(res, 400, renderStatusPage("Invalid request", "The Shopify callback was missing required parameters."));
    }
    if (!verifyShopifyHmac(url.searchParams, config.clientSecret, hmac)) {
      return sendHtml(res, 401, renderStatusPage("Connection failed", "The callback signature could not be verified. Please try again."));
    }
    const stateEntry = pendingStates.get(state);
    pendingStates.delete(state);
    if (!stateEntry || stateEntry.shop !== shop || Date.now() - stateEntry.createdAt > config.stateTtlMs) {
      return sendHtml(res, 400, renderStatusPage("Connection expired", "This authorization attempt is no longer valid. Please start again."));
    }

    if (stateEntry.mode === "status") {
      return redirect(res, `/status?shop=${encodeURIComponent(shop)}`, { "Set-Cookie": sessionCookieHeader(config, shop) });
    }

    try {
      const tokenResponse = await exchangeCodeForToken(config, shop, code);
      const grantedScopes = parseScopes(tokenResponse.scope ?? "");
      const missingScopes = config.requiredScopes.filter((scope) => !grantedScopes.has(scope));
      if (missingScopes.length > 0) {
        return sendHtml(res, 400, renderStatusPage("Permissions incomplete", `Missing required scopes: ${missingScopes.join(", ")}.`));
      }
      await verifyShopIdentity(config, shop, tokenResponse.access_token);
      const activeProvisioned = await findActiveProvisionedLocation(config, shop);
      if (activeProvisioned) {
        const tokenPath = activeProvisioned.metadata.shopifyTokenPath || path.join(activeProvisioned.dir, "shopify-token.txt");
        await writeSecretFile(tokenPath, tokenResponse.access_token);
        await updateMetadataAt(activeProvisioned.metadataPath, (current) => ({
          ...current,
          scopes: [...grantedScopes],
          shopifyTokenPath: tokenPath,
          updatedAt: new Date().toISOString(),
        }));
        return redirect(res, `/status/auth?shop=${encodeURIComponent(shop)}`);
      }
      await storePendingToken(config, shop, tokenResponse.access_token, [...grantedScopes]);
      return sendHtml(res, 200, renderTelegramConnectPage(config, shop));
    } catch (error) {
      console.error("[onboarding] oauth callback failed", { shop, error: String(error) });
      return sendHtml(res, 502, renderStatusPage("Connection failed", "Shopify did not return a usable verified access token. Please try again."));
    }
  }

  async function triggerProvisioning(metadataPath) {
    const next = await updateMetadataAt(metadataPath, (current) => {
      const status = current.status ?? "pending";
      if (status === "provisioning" || status === "provisioned") return current;
      return {
        ...current,
        status: "provisioning",
        updatedAt: new Date().toISOString(),
        provisioningStartedAt: new Date().toISOString(),
        provisioningSpawnedAt: undefined,
        failedAt: undefined,
        lastError: undefined,
        lastFailure: undefined,
      };
    });
    if (next.status === "provisioned" || next.provisioningSpawnedAt) return;

    const [command, ...baseArgs] = config.approveCommand;
    try {
      await updateMetadataAt(metadataPath, (current) => ({ ...current, provisioningSpawnedAt: new Date().toISOString() }));
      const child = spawnDetached(command, [...baseArgs, "--store", path.basename(path.dirname(metadataPath))]);
      child.on("error", async (error) => {
        console.error("[onboarding] provisioning spawn failed", { metadataPath, error: String(error) });
        try {
          await updateMetadataAt(metadataPath, (current) => ({
            ...current,
            status: "failed",
            updatedAt: new Date().toISOString(),
            failedAt: new Date().toISOString(),
            lastError: "provisioning_spawn_failed",
            lastFailure: {
              step: "spawn",
              exitCode: 1,
              stderrSummary: String(error),
              tenantCreated: false,
            },
          }));
        } catch (updateError) {
          console.error("[onboarding] failed to persist spawn failure", { metadataPath, error: String(updateError) });
        }
      });
      child.unref();
    } catch (error) {
      await updateMetadataAt(metadataPath, (current) => ({
        ...current,
        status: "failed",
        updatedAt: new Date().toISOString(),
        failedAt: new Date().toISOString(),
        lastError: "provisioning_spawn_failed",
        lastFailure: {
          step: "spawn",
          exitCode: 1,
          stderrSummary: String(error),
          tenantCreated: false,
        },
      }));
      throw error;
    }
  }

  async function requireStatusSession(shop, req, res) {
    const cookieValue = readCookie(req, config.sessionCookieName);
    const verified = verifySessionCookie(config, cookieValue, shop);
    if (!verified.ok) {
      redirect(res, `/status/auth?shop=${encodeURIComponent(shop)}`, { "Set-Cookie": clearSessionCookieHeader(config) });
      return false;
    }
    return true;
  }

  async function executeDisconnect(shop, source) {
    const location = await findRequestLocation(config, shop);
    if (!location || !location.metadata) throw new Error("shop_not_found");
    const tenant = location.metadata.tenant ?? location.metadata.provisioning?.tenant;
    if (!tenant) throw new Error("tenant_missing");
    const [command, ...baseArgs] = config.tenantRemoveCommand;
    await runCommand(command, [...baseArgs, "--tenant", tenant, "--delete-data", "--yes"]);
    await updateMetadataAt(location.metadataPath, (current) => ({
      ...current,
      status: "disconnected",
      disconnectedAt: new Date().toISOString(),
      disconnectSource: source,
      updatedAt: new Date().toISOString(),
    }));
  }

  async function handleCompleteSetup(req, res) {
    const body = await parseRequestBody(req);
    const shop = sanitizeShopDomain(body.shop ?? "");
    const chatId = sanitizeChatId(body.chatId ?? "");
    if (!shop) {
      return sendHtml(res, 400, renderFormPage("Store domain was missing. Please start again."));
    }
    if (!chatId) {
      return sendHtml(res, 400, renderTelegramConnectPage(config, shop, "Enter a valid non-zero integer chat ID."));
    }
    const activeProvisioned = await findActiveProvisionedLocation(config, shop);
    if (activeProvisioned) {
      return redirect(res, `/status/auth?shop=${encodeURIComponent(shop)}`);
    }
    let location = await findRequestLocation(config, shop);
    if (!location) {
      return sendHtml(res, 404, renderStatusPage("Connection expired", "Your onboarding request was not found. Please start again."));
    }
    if (location.root !== config.pendingRoot) {
      const accessToken = await fs.readFile(location.metadata.shopifyTokenPath, "utf8");
      await storePendingToken(config, shop, accessToken.trim(), Array.isArray(location.metadata.scopes) ? location.metadata.scopes : []);
      location = await findRequestLocation(config, shop);
      if (!location || location.root !== config.pendingRoot) {
        return sendHtml(res, 500, renderStatusPage("Setup failed", "A fresh onboarding request could not be prepared. Please try again."));
      }
    }
    const updated = await updateMetadataAt(location.metadataPath, (current) => {
      const status = current.status ?? "pending";
      if (status === "provisioning" || status === "provisioned") return current;
      return { ...current, status: "pending", updatedAt: new Date().toISOString(), delivery: { channel: "telegram", chatId } };
    });
    if (updated.status !== "provisioned") {
      await triggerProvisioning(location.metadataPath);
    }
    return sendHtml(res, 200, renderProgressPage(shop));
  }

  async function handleOnboardStatus(url, res) {
    const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
    if (!shop) return sendJson(res, 400, { status: "missing", lastError: "invalid_shop" });
    return sendJson(res, 200, await readProvisioningState(config, shop));
  }

  async function handleMerchantStatus(url, req, res) {
    const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
    if (!shop) return sendHtml(res, 400, renderStatusPage("Missing store", "A valid shop domain is required."));
    if (!(await requireStatusSession(shop, req, res))) return;
    const location = await findMerchantStatusLocation(config, shop);
    if (!location || !location.metadata) {
      return sendHtml(res, 404, renderStatusPage("Not found", "No merchant record exists for this store."));
    }
    if (location.metadata.status === "disconnected") {
      return sendHtml(res, 200, renderStatusPage("Disconnected", "This assistant has already been disconnected."));
    }
    const tenant = location.metadata.tenant ?? location.metadata.provisioning?.tenant;
    if (!tenant) {
      return sendHtml(res, 200, renderStatusPage("Provisioning", "This assistant is still being provisioned."));
    }
    try {
      const [command, ...baseArgs] = config.tenantStatusCommand;
      const result = await runCommand(command, [...baseArgs, "--tenant", tenant]);
      const payload = JSON.parse(result.stdout || "{}");
      return sendHtml(res, 200, renderMerchantStatusPage(shop, location.metadata, payload));
    } catch (error) {
      console.error("[onboarding] tenant status command failed", { shop, error: String(error) });
      return sendHtml(res, 200, renderStatusPage("Status unavailable", "The assistant is provisioned, but live status could not be loaded right now."));
    }
  }

  async function handleDisconnectPage(url, req, res) {
    const shop = sanitizeShopDomain(url.searchParams.get("shop") ?? "");
    if (!shop) return sendHtml(res, 400, renderStatusPage("Missing store", "A valid shop domain is required."));
    if (!(await requireStatusSession(shop, req, res))) return;
    return sendHtml(res, 200, renderDisconnectPage(shop));
  }

  async function handleDisconnectSubmit(req, res) {
    const body = await parseRequestBody(req);
    const shop = sanitizeShopDomain(body.shop ?? "");
    if (!shop) return sendHtml(res, 400, renderStatusPage("Missing store", "A valid shop domain is required."));
    if (!(await requireStatusSession(shop, req, res))) return;
    try {
      await executeDisconnect(shop, "merchant-status");
      return sendHtml(
        res,
        200,
        renderStatusPage("Disconnected", "Your Shopify assistant has been removed.", `<div class="actions"><a class="button secondary" href="/onboard">Start again</a></div>`),
        { "Set-Cookie": clearSessionCookieHeader(config) },
      );
    } catch (error) {
      console.error("[onboarding] disconnect failed", { shop, error: String(error) });
      return sendHtml(res, 500, renderStatusPage("Disconnect failed", "The tenant could not be removed cleanly. Please contact support."));
    }
  }

  async function handleInternalTenantRemove(req, res) {
    if (!config.lifecycleApiToken) return sendText(res, 404, "Not found");
    const auth = req.headers.authorization ?? "";
    if (auth !== `Bearer ${config.lifecycleApiToken}`) return sendText(res, 401, "Unauthorized");
    const body = await parseRequestBody(req);
    const shop = sanitizeShopDomain(body.shop ?? "");
    if (!shop) return sendJson(res, 400, { ok: false, error: "invalid_shop" });
    try {
      await executeDisconnect(shop, "app-uninstalled");
      return sendJson(res, 200, { ok: true, shop });
    } catch (error) {
      console.error("[onboarding] internal tenant remove failed", { shop, error: String(error) });
      return sendJson(res, 500, { ok: false, error: "tenant_remove_failed" });
    }
  }

  return async function handler(req, res) {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
      if (req.method === "GET" && (url.pathname === "/onboard" || url.pathname === "/onboard/")) return await handleOnboardEntry(url, res);
      if (req.method === "GET" && url.pathname === "/onboard/auth") return await handleAuth(url, res, "onboard");
      if (req.method === "GET" && url.pathname === "/onboard/callback") return await handleCallback(url, res);
      if (req.method === "POST" && url.pathname === "/onboard/complete") return await handleCompleteSetup(req, res);
      if (req.method === "GET" && url.pathname === "/onboard/status") return await handleOnboardStatus(url, res);
      if (req.method === "GET" && url.pathname === "/onboard/pending") return sendJson(res, 200, { pending: await listPendingEntries(config) });
      if (req.method === "GET" && url.pathname === "/status/auth") return await handleAuth(url, res, "status");
      if (req.method === "GET" && url.pathname === "/status") return await handleMerchantStatus(url, req, res);
      if (req.method === "GET" && url.pathname === "/status/disconnect") return await handleDisconnectPage(url, req, res);
      if (req.method === "POST" && url.pathname === "/status/disconnect") return await handleDisconnectSubmit(req, res);
      if (req.method === "POST" && url.pathname === "/internal/tenant-remove") return await handleInternalTenantRemove(req, res);
      return sendText(res, 404, "Not found");
    } catch (error) {
      console.error("[onboarding] unexpected error", error);
      return sendHtml(res, 500, renderStatusPage("Something went wrong", "Please try again later."));
    }
  };
}

export function createServer(config = loadConfig()) {
  return http.createServer(createApp(config));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const config = loadConfig();
  const server = createServer(config);
  server.listen(config.port, config.host, () => {
    console.log(`[onboarding] listening on ${config.host}:${config.port}`);
  });
}
