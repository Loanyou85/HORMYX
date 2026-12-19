import { describe, expect, it } from "vitest";
import {
  cleanSecret,
  cronAuthProblem,
  badges,
  checkUnsubscribeToken,
  focusDuMois,
  FOCUS,
  lifecycleDue,
  MEDICAL_NOTICE,
  mondayOfDay,
  parisClock,
  reminderDue,
  reminderPush,
  renderEmail,
  unsubscribeToken,
  weekRecap,
} from "./retention";

const ck = (day: string, energie = 3) => ({ day, energie, sommeil: 3, bouffees: 3, humeur: 3, fringales: 3 });
const plan = { proteines_jour: 90, seances_semaine: 3 };
const M = "2027-01-04"; // lundi

describe("weekRecap", () => {
  it("compte jours actifs, séances, check-ins et protéines", () => {
    const r = weekRecap({
      weekStart: M,
      checkins: [ck("2027-01-04"), ck("2027-01-05"), ck("2027-01-06"), ck("2027-01-07"), ck("2026-12-31")],
      workouts: [{ done_on: "2027-01-04" }, { done_on: "2027-01-06" }, { done_on: "2027-01-09" }],
      meals: [
        { eaten_on: "2027-01-04", proteines_g: 50 },
        { eaten_on: "2027-01-04", proteines_g: 40 },
        { eaten_on: "2027-01-05", proteines_g: 80 },
        { eaten_on: "2027-01-06", proteines_g: 100 },
      ],
      weekly: [
        { week: "2026-12-28", tour_taille_cm: "90.0" },
        { week: M, tour_taille_cm: 89 },
      ],
      plan,
    });
    expect(r.joursActifs).toBe(5);
    expect(r.seances).toBe(3);
    expect(r.checkins).toBe(4);
    expect(r.proteinesMoy).toBe(90);
    expect(r.tourDelta).toBe(-1);
    expect(r.progres).toContain("Toutes vos séances sont faites (3/3)");
    expect(r.progres).toContain("Tour de taille : -1 cm");
    expect(r.ajustement).toMatch(/même rythme/);
  });
  it("un seul ajustement, le plus utile d'abord : les séances", () => {
    expect(weekRecap({ weekStart: M, checkins: [], workouts: [], meals: [], weekly: [], plan }).ajustement).toMatch(/séance de 10 minutes/);
    expect(weekRecap({ weekStart: M, checkins: [], workouts: [{ done_on: M }], meals: [], weekly: [], plan }).ajustement).toMatch(/Visez vos 3 séances/);
  });
  it("puis les protéines, en respectant l'alimentation", () => {
    const base = {
      weekStart: M,
      checkins: [],
      workouts: [{ done_on: M }, { done_on: "2027-01-05" }, { done_on: "2027-01-06" }],
      meals: ["2027-01-04", "2027-01-05", "2027-01-06"].map((d) => ({ eaten_on: d, proteines_g: 40 })),
      weekly: [],
      plan,
    };
    expect(weekRecap(base).ajustement).toMatch(/jambon/);
    const vg = weekRecap({ ...base, alimentation: ["vegetarienne"] }).ajustement;
    expect(vg).toMatch(/petit-déjeuner/);
    expect(vg).not.toMatch(/jambon/);
    expect(weekRecap({ ...base, alimentation: ["sans_lactose"] }).ajustement).not.toMatch(/yaourt|fromage/);
  });
  it("puis le check-in, puis le tour de taille", () => {
    const w = [{ done_on: M }, { done_on: "2027-01-05" }, { done_on: "2027-01-06" }];
    expect(weekRecap({ weekStart: M, checkins: [ck(M)], workouts: w, meals: [], weekly: [], plan }).ajustement).toMatch(/check-in/);
    const c4 = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"].map((d) => ck(d));
    expect(weekRecap({ weekStart: M, checkins: c4, workouts: w, meals: [], weekly: [], plan }).ajustement).toMatch(/tour de taille/);
  });
  it("énergie en hausse par rapport à la semaine précédente", () => {
    const r = weekRecap({
      weekStart: M,
      checkins: [ck("2026-12-29", 2), ck("2026-12-30", 2), ck(M, 4), ck("2027-01-05", 3)],
      workouts: [],
      meals: [],
      weekly: [],
      plan,
    });
    expect(r.progres).toContain("Votre énergie remonte");
  });
});

describe("badges", () => {
  it("se débloquent selon les vrais chiffres", () => {
    const b = badges({ seances: 10, checkins: 3, scans: 0, tourDepuisDebut: -2.5, joursActifsMois: 4 });
    const got = b.filter((x) => x.obtenu).map((x) => x.id);
    expect(got).toEqual(["premiere_seance", "premier_checkin", "dix_seances", "moins_deux_cm"]);
  });
  it("aucun badge au départ", () => {
    expect(badges({ seances: 0, checkins: 0, scans: 0, tourDepuisDebut: null, joursActifsMois: 0 }).some((x) => x.obtenu)).toBe(false);
  });
});

describe("focus du mois", () => {
  it("change chaque mois et fait le tour des thèmes", () => {
    const ids = Array.from({ length: FOCUS.length }, (_, i) => focusDuMois(`2027-${String(i + 1).padStart(2, "0")}-15`).id);
    expect(new Set(ids).size).toBe(FOCUS.length);
    expect(focusDuMois("2027-03-01").id).toBe(focusDuMois("2027-03-31").id);
  });
});

describe("rappels", () => {
  it("part à l'heure choisie, ou dans l'heure qui suit si l'envoi a été manqué", () => {
    expect(reminderDue("18:30:00", 18 * 60 + 30, false)).toBe(true);
    expect(reminderDue("18:30", 19 * 60 + 15, false)).toBe(true);
    expect(reminderDue("18:30", 18 * 60 + 29, false)).toBe(false);
    expect(reminderDue("18:30", 19 * 60 + 31, false)).toBe(false);
  });
  it("pas de rappel si elle a déjà été active aujourd'hui", () => {
    expect(reminderDue("18:30", 18 * 60 + 30, true)).toBe(false);
  });
  it("notification courte et personnelle", () => {
    expect(reminderPush("Claire").body).toBe("Claire, 10 secondes pour votre check-in du jour ?");
    expect(reminderPush("<script>").body).not.toContain("<");
  });
});

describe("emails d'accompagnement", () => {
  const at = (today: string, extra: Partial<Parameters<typeof lifecycleDue>[0]> = {}) =>
    lifecycleDue({ today, weekday: (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7, minutes: 11 * 60, abonneeDepuis: "2027-01-04", dernierJourActif: today, ...extra });
  it("J+1, J+3, J+7 (rattrapés le lendemain si besoin)", () => {
    expect(at("2027-01-05")).toEqual([{ kind: "j1", ref: "2027-01-04" }]);
    expect(at("2027-01-06")).toEqual([{ kind: "j1", ref: "2027-01-04" }]);
    expect(at("2027-01-07")).toEqual([{ kind: "j3", ref: "2027-01-04" }]);
    expect(at("2027-01-11")).toEqual([{ kind: "j7", ref: "2027-01-04" }]);
    expect(at("2027-01-04")).toEqual([]);
  });
  it("relance après 4 jours sans activité, une fois", () => {
    expect(at("2027-01-20", { dernierJourActif: "2027-01-16" })).toEqual([{ kind: "relance", ref: "2027-01-16" }]);
    expect(at("2027-01-19", { dernierJourActif: "2027-01-16" })).toEqual([]);
    expect(at("2027-01-25", { dernierJourActif: "2027-01-16" })).toEqual([]);
  });
  it("bilan le dimanche, à partir de la 2e semaine", () => {
    expect(at("2027-01-10")).toEqual([{ kind: "dimanche", ref: "2027-01-04" }]);
    expect(at("2027-01-17")).toEqual([{ kind: "dimanche", ref: mondayOfDay("2027-01-17") }]);
    expect(at("2027-01-10", { abonneeDepuis: "2027-01-08" })).toEqual([{ kind: "j1", ref: "2027-01-08" }]);
  });
  it("jamais la nuit", () => {
    expect(at("2027-01-05", { minutes: 7 * 60 })).toEqual([]);
    expect(at("2027-01-05", { minutes: 21 * 60 })).toEqual([]);
  });
});

describe("modèles d'emails", () => {
  const d = { prenom: "Claire", site: "https://hormyx.io", unsubscribeUrl: "https://hormyx.io/desabonnement?u=1&t=x" };
  it.each(["j1", "j3", "j7", "relance", "dimanche", "rappel"] as const)("%s : sujet, mention médicale, lien de sortie", (kind) => {
    const e = renderEmail(kind, d);
    expect(e.subject.length).toBeGreaterThan(5);
    expect(e.html).toContain(MEDICAL_NOTICE);
    expect(e.text).toContain(MEDICAL_NOTICE);
    expect(e.html).toContain("https://hormyx.io/icon-192.png");
    expect(e.html).toContain("Bonjour Claire");
    expect(e.html).not.toMatch(/diététicien|guérir|traiter|régime/i);
    if (kind === "rappel") expect(e.html).toContain("/app/profil");
    else expect(e.html).toContain("desabonnement?u=1&amp;t=x");
  });
  it("le bilan du dimanche reprend les progrès et l'ajustement", () => {
    const recap = weekRecap({ weekStart: M, checkins: [], workouts: [{ done_on: M }], meals: [], weekly: [], plan });
    const e = renderEmail("dimanche", { ...d, recap });
    expect(e.text).toContain("1 séance sur 3");
    expect(e.text).toContain("un seul ajustement : Visez vos 3 séances");
  });
  it("échappe le prénom", () => {
    expect(renderEmail("j1", { ...d, prenom: "<b>Eve</b>" }).html).not.toContain("<b>Eve");
  });
});

describe("désabonnement", () => {
  it("jeton signé, vérifiable, propre à chaque utilisatrice", async () => {
    const t = await unsubscribeToken("secret", "u-1");
    expect(await checkUnsubscribeToken("secret", "u-1", t)).toBe(true);
    expect(await checkUnsubscribeToken("secret", "u-2", t)).toBe(false);
    expect(await checkUnsubscribeToken("autre", "u-1", t)).toBe(false);
    expect(await checkUnsubscribeToken("secret", "u-1", t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"))).toBe(false);
  });
});

describe("parisClock", () => {
  it("heure de Paris (hiver UTC+1, été UTC+2)", () => {
    expect(parisClock(new Date("2027-01-10T17:30:00Z"))).toEqual({ day: "2027-01-10", minutes: 18 * 60 + 30, weekday: 6 });
    expect(parisClock(new Date("2027-07-01T22:30:00Z"))).toEqual({ day: "2027-07-02", minutes: 30, weekday: 4 });
  });
});

describe("secret de la tâche planifiée", () => {
  it("accepte le même secret, même entouré d'espaces ou de guillemets", () => {
    expect(cronAuthProblem("abc123", "abc123")).toBeNull();
    expect(cronAuthProblem(' "abc123"\n', "abc123")).toBeNull();
    expect(cleanSecret("'x'")).toBe("x");
  });
  it("explique le refus sans révéler le secret", () => {
    expect(cronAuthProblem("", "abc")).toMatch(/absent des secrets/);
    expect(cronAuthProblem("abc", null)).toMatch(/en-tête x-cron-secret absent/);
    expect(cronAuthProblem("abcdef", "abc")).toMatch(/3 caractères reçus, 6 attendus/);
    expect(cronAuthProblem("abcdef", "abcdeg")).toMatch(/même longueur/);
    expect(cronAuthProblem("abcdef", "abcdeg")).not.toMatch(/abc/);
  });
});
