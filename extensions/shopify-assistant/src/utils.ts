import { sanitizeError } from "./audit.js";
import type { DailyKpiSnapshot, InventoryWatchSnapshot, SnapshotMeta } from "./snapshots.js";

const STORE_DOMAIN_PATTERN = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

export function normalizeStoreDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  return STORE_DOMAIN_PATTERN.test(normalized) ? normalized : null;
}

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

export function toSafeErrorMessage(err: unknown): string {
  return sanitizeError(err) ?? (err instanceof Error ? err.message : "Unknown error");
}

export function formatDateInTimeZone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;

  if (!y || !m || !d) return date.toISOString().slice(0, 10);
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(isoDate: string, deltaDays: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [yStr, moStr, dStr] = isoDate.split("-");
  const y = Number.parseInt(yStr, 10);
  const mo = Number.parseInt(moStr, 10);
  const d = Number.parseInt(dStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return isoDate;
  const baseMs = Date.UTC(y, mo - 1, d);
  const next = new Date(baseMs + deltaDays * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

export function isMetaStale(meta: SnapshotMeta | null, refreshEveryHours: number, nowMs: number): boolean {
  if (!meta?.asOf) return true;
  const asOfMs = Date.parse(meta.asOf);
  if (!Number.isFinite(asOfMs)) return true;
  return nowMs - asOfMs > refreshEveryHours * 2 * 60 * 60 * 1000;
}

export function pickKpiForDate(dailyKpis: DailyKpiSnapshot[], date: string): DailyKpiSnapshot | null {
  const matches = dailyKpis.filter((d) => d?.date === date);
  if (matches.length === 0) return null;
  matches.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  return matches[0] ?? null;
}

export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatMoney(amount: number, currencyCode: string): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const cc = typeof currencyCode === "string" ? currencyCode.trim().toUpperCase() : "";
  if (/^[A-Z]{3}$/.test(cc)) {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: cc,
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 2,
      }).format(safeAmount);
    } catch {
      // fall through
    }
  }
  const base = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
  return cc ? `${base} ${cc}` : base;
}

export function formatDelta(
  current: number | null,
  prior: number | null,
  formatValue: (n: number) => string
): string {
  if (current === null) return "n/a";
  const currentText = formatValue(current);
  if (prior === null) return `${currentText} (vs last week: n/a)`;

  const diff = current - prior;
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  const absDiff = Math.abs(diff);
  const pct = prior === 0 ? null : (diff / prior) * 100;
  const pctText = pct === null ? "n/a" : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;

  return `${currentText} (${sign}${formatValue(absDiff)}, ${pctText} vs ${formatValue(prior)})`;
}

export function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function formatVariantName(
  v: Pick<InventoryWatchSnapshot, "productTitle" | "variantTitle">
): string {
  const product = (v.productTitle || "(unknown)").trim();
  const variant = (v.variantTitle || "").trim();
  return variant && variant !== "Default Title" ? `${product} — ${variant}` : product;
}

export function parseLocalTimeHHMM(value: string): { hh: number; mm: number } | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  return { hh, mm };
}

export function formatAsOf(meta: SnapshotMeta | null, timezone: string): string {
  const asOfIso = meta?.asOf;
  if (typeof asOfIso !== "string" || !asOfIso.trim()) return "n/a";
  const asOfMs = Date.parse(asOfIso);
  if (!Number.isFinite(asOfMs)) return asOfIso;

  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${dtf.format(new Date(asOfMs))} (${timezone})`;
}
