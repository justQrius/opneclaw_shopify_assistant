import {
  parseShopifyStatusResponse,
  type ShopifyStatusRequest,
} from "../../shared/contracts/shopify-status.js";

async function main() {
  const baseUrl = process.env.SHOPIFY_DOMAIN_SERVICE_URL?.trim() || "http://127.0.0.1:8787";
  const body: ShopifyStatusRequest = {};

  const response = await fetch(`${baseUrl}/v1/shopify/status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const json = await response.json();
  const parsed = parseShopifyStatusResponse(json);
  if (!parsed.ok) {
    throw new Error(`Invalid status response: ${parsed.error}`);
  }

  console.log(parsed.value.text);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 1;
});
