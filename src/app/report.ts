/**
 * Rapport médecin (PDF, généré sur le téléphone : aucune donnée n'est envoyée).
 * jsPDF est chargé à la demande, uniquement quand l'utilisatrice crée le rapport.
 */
import type { Answers } from "../lib/plan";
import { DISCLAIMER } from "../config";
import { addDays, parseDay } from "./dates";
import { computeInsights, fr1, lastWeeks, mean, METRICS, weeklyAverages, weeklyMeasures, type Metric } from "./insights";
import { TRIGGERS, type CheckinRow, type MealRow, type WeeklyRow, type WorkoutRow } from "./repo";

export interface ReportInput {
  today: string;
  startDay: string;
  answers: Answers;
  proteinTarget: number;
  checkins: CheckinRow[];
  workouts: WorkoutRow[];
  meals: MealRow[];
  weekly: WeeklyRow[];
}

const REGLES: Record<string, string> = {
  regulieres: "régulières",
  irregulieres: "irrégulières",
  arretees_moins_1an: "arrêtées depuis moins d'un an",
  arretees_plus_1an: "arrêtées depuis plus d'un an",
  ne_sait_pas: "ne sait pas",
};
const DUREE: Record<string, string> = { moins_6m: "moins de 6 mois", "6_12m": "6 à 12 mois", "1_2ans": "1 à 2 ans", plus: "plus de 2 ans" };
const GENE: Record<string, string> = {
  ventre: "ventre",
  kilos: "prise de poids",
  fatigue: "fatigue",
  sommeil: "sommeil",
  bouffees: "bouffées de chaleur",
  fringales: "fringales",
  articulations: "douleurs articulaires",
  humeur: "humeur",
};

const longDate = (d: string) => parseDay(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const shortDate = (d: string) => parseDay(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");
/** Les polices standard du PDF ne couvrent que le latin de base : on remplace le reste. */
const pdfText = (s: string) => s.replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/[\u202f\u00a0]/g, " ").replace(/[’]/g, "'");

export interface ReportSummary {
  from: string;
  to: string;
  weeks: string[];
  nCheckins: number;
  averages: { key: Metric; label: string; all: number | null; last4: number | null }[];
  hotFlashDays: number;
  triggers: { label: string; days: number }[];
  workouts: number;
}

/** Chiffres du rapport (testables sans PDF). */
export function summarize(input: ReportInput): ReportSummary {
  const weeks = lastWeeks(input.today, 12);
  const from = weeks[0];
  const rows = input.checkins.filter((c) => c.day >= from && c.day <= input.today);
  const last4From = addDays(weeks[8], 0);
  const avg = (rs: CheckinRow[], k: Metric) => {
    const m = mean(rs.map((r) => r[k]));
    return m === null ? null : Math.round(m * 10) / 10;
  };
  return {
    from,
    to: input.today,
    weeks,
    nCheckins: rows.length,
    averages: METRICS.map((m) => ({ key: m.key, label: m.label, all: avg(rows, m.key), last4: avg(rows.filter((r) => r.day >= last4From), m.key) })),
    hotFlashDays: rows.filter((r) => r.bouffees >= 3).length,
    triggers: TRIGGERS.map((t) => ({ label: t.label, days: rows.filter((r) => r.declencheurs.includes(t.id)).length })).filter((t) => t.days > 0),
    workouts: input.workouts.filter((w) => w.done_on >= from && w.done_on <= input.today).length,
  };
}

export async function buildReport(input: ReportInput): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const s = summarize(input);
  const M = 18;
  const PW = 210 - 2 * M;
  const INK: [number, number, number] = [43, 26, 46];
  const MUTED: [number, number, number] = [110, 96, 108];
  const BRAND: [number, number, number] = [216, 27, 127];
  const LINE: [number, number, number] = [225, 214, 220];
  let yy = M;

  const text = (t: string, x: number, size = 10, opts: { bold?: boolean; color?: [number, number, number]; width?: number } = {}) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(opts.color ?? INK));
    const lines = doc.splitTextToSize(pdfText(t), opts.width ?? PW - (x - M)) as string[];
    doc.text(lines, x, yy);
    return lines.length * size * 0.42;
  };
  const heading = (t: string) => {
    yy += 4;
    yy += text(t, M, 12.5, { bold: true, color: BRAND }) + 1.5;
  };
  const para = (t: string, size = 10, color?: [number, number, number]) => {
    yy += text(t, M, size, { color }) + 1.2;
  };

  // En-tête
  yy += text("Suivi des symptômes", M, 18, { bold: true });
  yy += 2;
  para([input.answers.prenom, input.answers.age ? `${input.answers.age} ans` : ""].filter(Boolean).join(", "), 12);
  para(`Période : du ${longDate(s.from)} au ${longDate(s.to)} (12 semaines). Créé le ${longDate(input.today)} avec l'application HORMYX.`, 9.5, MUTED);
  yy += 1;
  doc.setFillColor(253, 234, 243);
  const boxText = "Document établi à partir des notes saisies chaque jour par la personne dans HORMYX, programme de bien-être. Il ne constitue ni un diagnostic ni un avis médical.";
  const boxLines = doc.splitTextToSize(pdfText(boxText), PW - 8) as string[];
  doc.roundedRect(M, yy - 1, PW, boxLines.length * 4.2 + 4, 2, 2, "F");
  yy += 3;
  text(boxText, M + 4, 9.5, { width: PW - 8 });
  yy += boxLines.length * 4.2 + 3;

  heading("Situation déclarée au bilan initial");
  const a = input.answers;
  para(
    [
      a.regles ? `Règles : ${REGLES[a.regles] ?? a.regles}.` : "",
      a.duree ? `Symptômes depuis : ${DUREE[a.duree] ?? a.duree}.` : "",
      a.gene?.length ? `Gênes principales : ${a.gene.map((g) => GENE[g] ?? g).join(", ")}.` : "",
      `Bilan réalisé le ${longDate(input.startDay)}.`,
    ]
      .filter(Boolean)
      .join(" "),
  );

  heading("Symptômes notés (échelle de 1 à 5)");
  para(`${s.nCheckins} check-in${s.nCheckins > 1 ? "s" : ""} quotidien${s.nCheckins > 1 ? "s" : ""} sur la période.`, 9.5, MUTED);
  // Tableau
  const cols = [M, M + 70, M + 115];
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.2);
  yy += 1;
  text("Indicateur", cols[0], 9.5, { bold: true });
  text("Moyenne 12 semaines", cols[1], 9.5, { bold: true });
  text("Moyenne 4 dernières sem.", cols[2], 9.5, { bold: true });
  yy += 2;
  doc.line(M, yy, M + PW, yy);
  yy += 4.5;
  for (const r of s.averages) {
    text(r.label, cols[0], 10);
    text(r.all === null ? "-" : `${fr1(r.all)} / 5`, cols[1], 10);
    text(r.last4 === null ? "-" : `${fr1(r.last4)} / 5`, cols[2], 10);
    yy += 2;
    doc.line(M, yy, M + PW, yy);
    yy += 4.5;
  }
  para("Énergie, sommeil, humeur : 5 = très bon. Bouffées de chaleur : 5 = très fréquentes. Fringales : 5 = très fortes.", 8.5, MUTED);
  if (s.nCheckins) para(`Bouffées de chaleur notées 3 ou plus (de modérées à très fréquentes) : ${s.hotFlashDays} jour${s.hotFlashDays > 1 ? "s" : ""} sur ${s.nCheckins}.`);

  heading("Facteurs notés par la personne");
  para(s.triggers.length ? s.triggers.map((t) => `${t.label} : ${t.days} jour${t.days > 1 ? "s" : ""}`).join(" ; ") + "." : "Aucun facteur noté sur la période.");

  const ins = computeInsights({ today: input.today, checkins: input.checkins, workouts: input.workouts, meals: input.meals, proteinTarget: input.proteinTarget });
  if (ins.length) {
    heading("Observations automatiques (4 dernières semaines)");
    para("Rapprochements simples entre les notes. Ils ne montrent pas de lien de cause à effet.", 8.5, MUTED);
    for (const i of ins) para(`- ${i.text}`);
  }

  const measures = weeklyMeasures(input.weekly, s.weeks, { week: lastWeeks(input.startDay, 1)[0], tour: input.answers.tourTailleCm ?? 0, poids: input.answers.poidsKg ?? 0 });
  const firstLast = (k: "tour" | "poids" | "force") => {
    const vals = measures.filter((m) => m[k] !== null && m[k]! > 0);
    return vals.length ? { first: vals[0], last: vals[vals.length - 1] } : null;
  };
  heading("Mesures et activité");
  const baselineNote =
    input.startDay < s.from && input.answers.tourTailleCm
      ? `Au bilan initial (${shortDate(input.startDay)}) : tour de taille ${fr1(input.answers.tourTailleCm)} cm${input.answers.poidsKg ? `, poids ${fr1(input.answers.poidsKg)} kg` : ""}. `
      : "";
  const tour = firstLast("tour");
  const poids = firstLast("poids");
  const force = firstLast("force");
  para(
    [
      baselineNote,
      tour ? `Tour de taille : ${fr1(tour.first.tour!)} cm (${shortDate(tour.first.week)}) puis ${fr1(tour.last.tour!)} cm (${shortDate(tour.last.week)}).` : "",
      poids ? `Poids : ${fr1(poids.first.poids!)} kg puis ${fr1(poids.last.poids!)} kg.` : "",
      force ? `Assis-debout en 30 secondes : ${force.first.force} puis ${force.last.force} répétitions.` : "",
      `Séances d'exercices (10 à 20 min) : ${s.workouts} sur 12 semaines, soit ${fr1(s.workouts / 12)} par semaine.`,
    ]
      .filter(Boolean)
      .join(" "),
  );

  // Page 2 : courbes hebdomadaires
  doc.addPage();
  yy = M;
  yy += text("Évolution semaine par semaine", M, 15, { bold: true });
  yy += 2;
  para("Moyenne des notes de chaque semaine. Une interruption de la courbe signale une semaine sans note.", 9, MUTED);
  const avgs = weeklyAverages(input.checkins, s.weeks);
  const charts: { title: string; values: (number | null)[]; domain: [number, number]; ticks: number[]; unit: string; connect?: boolean }[] = METRICS.map((m) => ({
    title: m.label,
    values: avgs.map((w) => w[m.key]),
    domain: [1, 5],
    ticks: [1, 3, 5],
    unit: "/5",
  }));
  const measureChart = (title: string, vals: (number | null)[], unit: string) => {
    const ok = vals.filter((v): v is number => v !== null && v > 0);
    if (ok.length < 1) return;
    const lo = Math.floor(Math.min(...ok) - 2);
    const hi = Math.ceil(Math.max(...ok) + 2);
    charts.push({ title, values: vals.map((v) => (v && v > 0 ? v : null)), domain: [lo, hi], ticks: [lo, Math.round((lo + hi) / 2), hi], unit, connect: true });
  };
  measureChart("Tour de taille (cm)", measures.map((m) => m.tour), "cm");
  measureChart("Poids (kg)", measures.map((m) => m.poids), "kg");

  const cw = (PW - 8) / 2;
  const ch = 42;
  charts.forEach((c, i) => {
    const cx = M + (i % 2) * (cw + 8);
    const cy = yy + 4 + Math.floor(i / 2) * (ch + 14);
    const saved = yy;
    yy = cy;
    text(c.title, cx, 10, { bold: true });
    yy = saved;
    const L = cx + 8;
    const R = cx + cw - 10;
    const T = cy + 4;
    const B = cy + ch - 6;
    const px = (k: number) => L + (c.values.length === 1 ? 0 : (k * (R - L)) / (c.values.length - 1));
    const py = (v: number) => B - ((v - c.domain[0]) / (c.domain[1] - c.domain[0])) * (B - T);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    for (const t of c.ticks) {
      doc.line(L, py(t), R, py(t));
      doc.text(String(t), L - 1.5, py(t) + 1, { align: "right" });
    }
    [0, 4, 8, c.values.length - 1].forEach((k) => doc.text(shortDate(s.weeks[k]), px(k), B + 4.5, { align: k === 0 ? "left" : k === c.values.length - 1 ? "right" : "center" }));
    doc.setDrawColor(...BRAND);
    doc.setFillColor(...BRAND);
    doc.setLineWidth(0.6);
    let prev: [number, number] | null = null;
    let lastPt: { x: number; y: number; v: number } | null = null;
    for (let k = 0; k < c.values.length; k++) {
      const v = c.values[k];
      if (v === null) {
        // Les mesures sont relevées de temps en temps : on relie les points connus.
        if (!c.connect) prev = null;
        continue;
      }
      const pt: [number, number] = [px(k), py(v)];
      if (prev) doc.line(prev[0], prev[1], pt[0], pt[1]);
      else doc.circle(pt[0], pt[1], 0.6, "F");
      prev = pt;
      lastPt = { x: pt[0], y: pt[1], v };
    }
    if (lastPt) {
      const { x: lx, y: ly, v: lv } = lastPt;
      doc.circle(lx, ly, 1, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...INK);
      doc.text(pdfText(fr1(lv)), lx + 2, ly + 1);
    }
  });

  // Pied de page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(pdfText(`${DISCLAIMER}  -  page ${p}/${pages}`), M, 297 - 10);
  }
  doc.setProperties({ title: pdfText(`Suivi des symptômes${input.answers.prenom ? ` - ${input.answers.prenom}` : ""}`), creator: "HORMYX" });
  return doc.output("blob");
}

export const reportFileName = (today: string) => `hormyx-suivi-${today}.pdf`;
