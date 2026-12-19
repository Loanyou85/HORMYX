/** Idées gardées pour la liste de courses de la semaine (sur l'appareil, remise à zéro chaque lundi). */
import { isoDay, weekStart } from "./dates";

const KEY = "hormyx.courses.v1";

export function loadCourses(today = isoDay()): string[] {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as { week: string; ids: string[] } | null;
    return d && d.week === weekStart(today) ? d.ids : [];
  } catch {
    return [];
  }
}

export function saveCourses(ids: string[], today = isoDay()) {
  localStorage.setItem(KEY, JSON.stringify({ week: weekStart(today), ids }));
}
