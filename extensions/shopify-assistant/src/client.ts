/**
 * Shopify GraphQL Client
 * Throttle-aware with retry and concurrency control
 */

export interface ShopifyClientConfig {
  storeDomain: string;
  adminApiVersion: string;
  token: string;
  timeoutMs?: number;
  maxRetries?: number;
  maxConcurrency?: number;
}

export interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string; extensions?: unknown }>;
  extensions?: {
    cost?: {
      throttleStatus?: {
        maximumAvailable: number;
        currentlyAvailable: number;
        restoreRate: number;
      };
    };
  };
}

export interface ShopifyClient {
  request<T>(query: string, variables?: Record<string, unknown>): Promise<GraphQLResponse<T>>;
  getThrottleStatus(): { maximumAvailable: number; currentlyAvailable: number; restoreRate: number } | null;
  close(): Promise<void>;
}

export class ShopifyClientError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
    public readonly retryCount?: number
  ) {
    super(message);
    this.name = "ShopifyClientError";
  }
}

interface ThrottleStatus {
  maximumAvailable: number;
  currentlyAvailable: number;
  restoreRate: number;
}

interface Semaphore {
  acquire(): Promise<() => void>;
}

function createSemaphore(maxConcurrency: number): Semaphore {
  let running = 0;
  const queue: Array<() => void> = [];

  return {
    acquire(): Promise<() => void> {
      return new Promise((resolve) => {
        const release = () => {
          running--;
          const next = queue.shift();
          if (next) next();
        };

        if (running < maxConcurrency) {
          running++;
          resolve(release);
        } else {
          queue.push(() => {
            running++;
            resolve(release);
          });
        }
      });
    },
  };
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(status: number): boolean {
  return status === 429 || status >= 500;
}

function getRetryDelay(attempt: number, baseDelay = 300): number {
  // Exponential backoff: 300ms, 600ms, 1200ms, ...
  return baseDelay * Math.pow(2, attempt);
}

export function createShopifyClient(config: ShopifyClientConfig): ShopifyClient {
  const {
    storeDomain,
    adminApiVersion,
    token,
    timeoutMs = 30000,
    maxRetries = 3,
    maxConcurrency = 5,
  } = config;

  const baseUrl = `https://${storeDomain}/admin/api/${adminApiVersion}/graphql.json`;
  const semaphore = createSemaphore(maxConcurrency);
  let lastThrottleStatus: ThrottleStatus | null = null;

  async function makeRequest<T>(
    query: string,
    variables?: Record<string, unknown>,
    attempt = 0
  ): Promise<GraphQLResponse<T>> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": token,
        },
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Check for rate limiting
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const delayMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : getRetryDelay(attempt);

        if (attempt < maxRetries) {
          await sleep(delayMs);
          return makeRequest(query, variables, attempt + 1);
        }

        throw new ShopifyClientError(
          `Rate limited (429) after ${maxRetries} retries`,
          undefined,
          attempt
        );
      }

      // Check for other retryable errors
      if (isRetryableError(response.status)) {
        if (attempt < maxRetries) {
          const delayMs = getRetryDelay(attempt);
          await sleep(delayMs);
          return makeRequest(query, variables, attempt + 1);
        }

        throw new ShopifyClientError(
          `HTTP ${response.status} after ${maxRetries} retries`,
          undefined,
          attempt
        );
      }

      // Parse response
      const json: unknown = await response.json();
      const result = json as GraphQLResponse<T>;

      // Extract throttle status if present
      if (result.extensions?.cost?.throttleStatus) {
        lastThrottleStatus = result.extensions.cost.throttleStatus;
      }

      // Check for GraphQL errors
      if (result.errors && result.errors.length > 0) {
        // If we hit rate limits via GraphQL errors
        const rateLimitError = result.errors.find(
          (e) =>
            e.message.toLowerCase().includes("throttled") ||
            e.message.toLowerCase().includes("rate limit")
        );

        if (rateLimitError && attempt < maxRetries) {
          const delayMs = getRetryDelay(attempt);
          await sleep(delayMs);
          return makeRequest(query, variables, attempt + 1);
        }
      }

      return result;
    } catch (err) {
      clearTimeout(timeoutId);

      // Handle timeout
      if (err instanceof Error && err.name === "AbortError") {
        throw new ShopifyClientError(`Request timeout after ${timeoutMs}ms`, err, attempt);
      }

      // Handle network errors with retry
      if (err instanceof Error && attempt < maxRetries) {
        const delayMs = getRetryDelay(attempt);
        await sleep(delayMs);
        return makeRequest(query, variables, attempt + 1);
      }

      throw new ShopifyClientError(
        err instanceof Error ? err.message : "Request failed",
        err,
        attempt
      );
    }
  }

  return {
    async request<T>(query: string, variables?: Record<string, unknown>): Promise<GraphQLResponse<T>> {
      const release = await semaphore.acquire();
      try {
        return await makeRequest<T>(query, variables, 0);
      } finally {
        release();
      }
    },

    getThrottleStatus(): ThrottleStatus | null {
      return lastThrottleStatus;
    },

    async close(): Promise<void> {
      // No resources to clean up with native fetch
    },
  };
}

/**
 * Execute a GraphQL query with automatic pagination for edges/nodes
 */
export async function* paginatedQuery<T extends { id: string }>(
  client: ShopifyClient,
  query: string,
  variables: Record<string, unknown>,
  getPageInfo: (data: unknown) => { hasNextPage: boolean; endCursor: string | null } | null,
  getNodes: (data: unknown) => T[] | null
): AsyncGenerator<T[], void, unknown> {
  let hasNextPage = true;
  let cursor: string | null = null;

  while (hasNextPage) {
    const vars = { ...variables, after: cursor };
    const response = await client.request<unknown>(query, vars);

    if (response.errors && response.errors.length > 0) {
      throw new ShopifyClientError(
        `GraphQL errors: ${response.errors.map((e) => e.message).join(", ")}`
      );
    }

    const nodes = getNodes(response.data);
    if (!nodes || nodes.length === 0) {
      break;
    }

    yield nodes;

    const pageInfo = getPageInfo(response.data);
    if (!pageInfo) {
      break;
    }

    hasNextPage = pageInfo.hasNextPage;
    cursor = pageInfo.endCursor;
  }
}

/**
 * Redact sensitive data from GraphQL variables for logging
 */
export function redactVariables(variables: Record<string, unknown>): Record<string, unknown> {
  const redacted: Record<string, unknown> = {};
  const sensitiveKeys = ["token", "password", "secret", "key", "auth", "credential"];

  for (const [key, value] of Object.entries(variables)) {
    const isSensitive = sensitiveKeys.some((sk) => key.toLowerCase().includes(sk));
    redacted[key] = isSensitive ? "[REDACTED]" : value;
  }

  return redacted;
}
