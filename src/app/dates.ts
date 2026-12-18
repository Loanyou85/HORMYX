/** Dates locales au format AAAA-MM-JJ (le « jour » est celui de l'utilisatrice). */
export function isoDay(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return isoDay(d);
}

/** Nombre de jours entre deux dates (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000);
}

/** Lundi de la semaine. */
export function weekStart(s: string): string {
  const d = parseDay(s);
  const offset = (d.getDay() + 6) % 7;
  return addDays(s, -offset);
}

export const monthStart = (s: string) => `${s.slice(0, 7)}-01`;

export function frenchDate(s: string): string {
  return parseDay(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
