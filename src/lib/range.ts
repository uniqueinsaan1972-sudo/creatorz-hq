import type { RangeValue } from "@/components/dashboard/DateRangeFilter";

const iso = (d: Date) => d.toISOString().slice(0, 10);

// Turns the date filter into concrete from/to dates (YYYY-MM-DD).
export function rangeDates(r: RangeValue): { from: string; to?: string } {
  if (r.preset === "custom") return { from: r.from || iso(new Date(Date.now() - 30 * 864e5)), to: r.to || undefined };
  const days = r.preset === "7d" ? 7 : r.preset === "30d" ? 30 : 90;
  return { from: iso(new Date(Date.now() - days * 864e5)) };
}
