/**
 * Snapshot data model for shopify-assistant.
 *
 * These structures are intended to be stored as JSON snapshots on disk.
 * They must NOT contain customer PII (no email/name/address/phone fields).
 */

/**
 * Daily KPI snapshot for a store.
 *
 * `date` should be an ISO date string (YYYY-MM-DD) in the store's reporting timezone.
 * Amounts are expressed as numbers in the currency's major units.
 */
export interface DailyKpiSnapshot {
  date: string;
  revenueAmount: number;
  currencyCode: string;
  orders: number;
  aovAmount: number;
  updatedAt: string;
}

/**
 * Top product summary snapshot.
 *
 * Identifiers should be stable IDs (for example, Shopify GraphQL IDs).
 */
export interface TopProductSnapshot {
  productId: string;
  title: string;
  unitsSold: number;
  revenueAmount: number;
  currencyCode: string;
  updatedAt: string;
}

/**
 * Inventory watch snapshot for low-stock / monitored variants.
 */
export interface InventoryWatchSnapshot {
  variantId: string;
  productId: string;
  productTitle: string;
  variantTitle: string;
  onHand: number;
  updatedAt: string;
}

/**
 * Metadata about snapshot freshness and status.
 */
export interface SnapshotMeta {
  lastRefreshAt: string;
  lastRefreshOk: boolean;
  lastError?: string;
  asOf: string;
}

/**
 * Container for all snapshot collections.
 */
export interface SnapshotsContainer {
  dailyKpis: DailyKpiSnapshot[];
  topProducts: TopProductSnapshot[];
  inventoryWatch: InventoryWatchSnapshot[];
  meta: SnapshotMeta;
}

const SNAPSHOT_DAYS_TO_KEEP = 30;

/**
 * Prune a DailyKpiSnapshot list down to the most recent 30 days.
 */
export function pruneSnapshots(dailyKpis: DailyKpiSnapshot[]): DailyKpiSnapshot[] {
  if (dailyKpis.length <= SNAPSHOT_DAYS_TO_KEEP) return dailyKpis;

  const sorted = [...dailyKpis].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    return a.updatedAt.localeCompare(b.updatedAt);
  });

  return sorted.slice(Math.max(0, sorted.length - SNAPSHOT_DAYS_TO_KEEP));
}

const PII_KEY_TOKENS = new Set(["email", "name", "address", "phone"]);

function hasPiiKey(key: string): boolean {
  // Split on non-alphanumerics first.
  const parts = key.split(/[^A-Za-z0-9]+/g).filter(Boolean);
  for (const part of parts) {
    // Then split camelCase / PascalCase / acronym boundaries.
    const spaced = part
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2");

    for (const token of spaced.split(/\s+/g).filter(Boolean)) {
      if (PII_KEY_TOKENS.has(token.toLowerCase())) return true;
    }
  }
  return false;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate that a JSON-like data structure does not contain obvious PII keys.
 *
 * This is a key-based check (it does not attempt to identify PII values).
 */
export function validateNoPII(data: unknown): boolean {
  const visited = new WeakSet<object>();
  const stack: unknown[] = [data];

  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current !== "object" || current === null) continue;

    if (visited.has(current)) continue;
    visited.add(current);

    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
      continue;
    }

    if (!isPlainRecord(current)) continue;

    for (const [key, value] of Object.entries(current)) {
      if (hasPiiKey(key)) return false;
      stack.push(value);
    }
  }

  return true;
}
