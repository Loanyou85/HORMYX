/**
 * Série bienveillante : on compte les « jours actifs ce mois-ci » (séance,
 * check-in ou repas noté). Un jour manqué ne remet rien à zéro.
 */
import { monthStart, weekStart } from "./dates";

export function activeDaysThisMonth(today: string, days: string[]): number {
  const from = monthStart(today);
  return new Set(days.filter((d) => d >= from && d <= today)).size;
}

export function workoutsThisWeek(today: string, days: string[]): number {
  const from = weekStart(today);
  return days.filter((d) => d >= from && d <= today).length;
}
