export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function compact(value: number): string {
  return value >= 1000
    ? String((value / 1000).toFixed(1)).replace(/\.0$/, "") + "K"
    : String(value);
}

export function formatDate(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function bestPercent(profiles: { offers: { badge: string }[] }): number | null {
  const values = profiles.offers
    .filter((offer) => offer.badge.endsWith("%"))
    .map((offer) => parseInt(offer.badge, 10))
    .filter((value) => !Number.isNaN(value));
  return values.length ? Math.max(...values) : null;
}
