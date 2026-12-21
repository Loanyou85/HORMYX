/**
 * Fidélisation : bilan de la semaine, ajustement unique, badges, focus du mois,
 * calendrier des emails d'accompagnement et des rappels, modèles d'emails.
 * Sans dépendance (utilisé par l'app, par la fonction daily-jobs et testé avec vitest).
 * Contenu à faire valider par une diététicienne diplômée avant lancement.
 * Règles : pas de promesse médicale, pas de régime restrictif, ton bienveillant, vouvoiement.
 */

// ---------------------------------------------------------------------------
// Dates (AAAA-MM-JJ, calculs en UTC pour ne pas dépendre du fuseau de la machine)
// ---------------------------------------------------------------------------
const toDate = (day: string) => new Date(`${day}T12:00:00Z`);
export const shiftDay = (day: string, n: number) => {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const dayDiff = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
export const mondayOfDay = (day: string) => shiftDay(day, -((toDate(day).getUTCDay() + 6) % 7));
/** 0 = lundi … 6 = dimanche */
export const weekdayOf = (day: string) => (toDate(day).getUTCDay() + 6) % 7;

/** Heure de Paris : jour, minutes depuis minuit, jour de la semaine. */
export function parisClock(now = new Date()): { day: string; minutes: number; weekday: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return { day, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday: weekdayOf(day) };
}

// ---------------------------------------------------------------------------
// Bilan de la semaine + le seul ajustement de la semaine suivante
// ---------------------------------------------------------------------------
export interface RecapInput {
  weekStart: string; // lundi de la semaine résumée
  checkins: Array<{ day: string; energie: number; sommeil: number; bouffees: number; humeur: number; fringales: number }>;
  workouts: Array<{ done_on: string }>;
  meals: Array<{ eaten_on: string; proteines_g: number }>;
  weekly: Array<{ week: string; tour_taille_cm: number | string }>;
  plan: { proteines_jour: number; seances_semaine: number };
  alimentation?: string[];
}

export interface WeekRecap {
  joursActifs: number;
  seances: number;
  objectifSeances: number;
  checkins: number;
  proteinesMoy: number | null; // moyenne des jours où des repas sont notés
  objectifProteines: number;
  tourDelta: number | null; // variation du tour de taille vs le bilan précédent
  progres: string[];
  ajustement: string;
}

const inWeek = (day: string, monday: string) => day >= monday && day <= shiftDay(monday, 6);
const fmt1 = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");

function proteinExamples(alimentation: string[] = []): string {
  if (alimentation.includes("sans_lactose")) return "œufs, tofu, boisson et dessert au soja";
  if (alimentation.includes("vegetarienne")) return "œufs, yaourt grec, fromage blanc";
  return "œufs, yaourt grec, fromage blanc, jambon";
}

export function weekRecap(input: RecapInput): WeekRecap {
  const m = input.weekStart;
  const checkins = input.checkins.filter((c) => inWeek(c.day, m));
  const workouts = input.workouts.filter((w) => inWeek(w.done_on, m));
  const meals = input.meals.filter((x) => inWeek(x.eaten_on, m));
  const days = new Set([...checkins.map((c) => c.day), ...workouts.map((w) => w.done_on), ...meals.map((x) => x.eaten_on)]);

  const perDay = new Map<string, number>();
  for (const x of meals) perDay.set(x.eaten_on, (perDay.get(x.eaten_on) ?? 0) + x.proteines_g);
  const proteinesMoy = perDay.size ? [...perDay.values()].reduce((a, b) => a + b, 0) / perDay.size : null;

  const weekly = [...input.weekly]
    .map((w) => ({ week: w.week, tour: Number(w.tour_taille_cm) }))
    .filter((w) => w.week <= m && Number.isFinite(w.tour))
    .sort((a, b) => a.week.localeCompare(b.week));
  const thisWeek = weekly.find((w) => w.week === m);
  const before = weekly.filter((w) => w.week < m).pop();
  const tourDelta = thisWeek && before ? Math.round((thisWeek.tour - before.tour) * 10) / 10 : null;

  const prev = input.checkins.filter((c) => inWeek(c.day, shiftDay(m, -7)));
  const avg = (rows: typeof checkins, k: "energie") => (rows.length ? rows.reduce((s, r) => s + r[k], 0) / rows.length : null);
  const energie = avg(checkins, "energie");
  const energiePrev = avg(prev, "energie");

  const objectifSeances = input.plan.seances_semaine;
  const objectifProteines = input.plan.proteines_jour;
  const progres: string[] = [];
  if (workouts.length >= objectifSeances && objectifSeances > 0) progres.push(`Toutes vos séances sont faites (${workouts.length}/${objectifSeances})`);
  else if (workouts.length > 0) progres.push(`${workouts.length} séance${workouts.length > 1 ? "s" : ""} faite${workouts.length > 1 ? "s" : ""}`);
  if (tourDelta !== null && tourDelta <= -0.5) progres.push(`Tour de taille : ${fmt1(tourDelta)} cm`);
  if (proteinesMoy !== null && perDay.size >= 3 && proteinesMoy >= objectifProteines * 0.9) progres.push("Objectif protéines atteint en moyenne");
  if (energie !== null && energiePrev !== null && energie - energiePrev >= 0.5) progres.push("Votre énergie remonte");
  if (days.size >= 5) progres.push(`${days.size} jours actifs sur 7`);

  let ajustement: string;
  if (workouts.length === 0) ajustement = "Commencez par une séance de 10 minutes, même un jour de fatigue : c'est la régularité qui compte.";
  else if (workouts.length < objectifSeances)
    ajustement = `Visez vos ${objectifSeances} séances : choisissez dès maintenant les jours et notez-les dans votre agenda.`;
  else if (proteinesMoy !== null && perDay.size >= 3 && proteinesMoy < objectifProteines * 0.8)
    ajustement = `Ajoutez une source de protéines au petit-déjeuner (${proteinExamples(input.alimentation)}) : c'est souvent là qu'il en manque.`;
  else if (checkins.length < 4) ajustement = "Faites votre check-in chaque soir : 10 secondes pour repérer ce qui vous aide vraiment.";
  else if (!thisWeek) ajustement = "Notez votre tour de taille dimanche prochain, au même moment de la journée : c'est votre meilleur repère.";
  else ajustement = "Gardez le même rythme la semaine prochaine : vous êtes sur la bonne voie.";

  return {
    joursActifs: days.size,
    seances: workouts.length,
    objectifSeances,
    checkins: checkins.length,
    proteinesMoy: proteinesMoy === null ? null : Math.round(proteinesMoy),
    objectifProteines,
    tourDelta,
    progres: progres.slice(0, 3),
    ajustement,
  };
}

// ---------------------------------------------------------------------------
// Badges sobres de progression
// ---------------------------------------------------------------------------
export interface BadgeStats {
  seances: number;
  checkins: number;
  scans: number;
  tourDepuisDebut: number | null; // cm (négatif = baisse)
  joursActifsMois: number;
}

export interface Badge {
  id: string;
  titre: string;
  detail: string;
  obtenu: boolean;
}

export function badges(s: BadgeStats): Badge[] {
  return [
    { id: "premiere_seance", titre: "Première séance", detail: "Le premier pas, le plus important.", obtenu: s.seances >= 1 },
    { id: "premier_checkin", titre: "Premier check-in", detail: "Vous commencez à vous écouter.", obtenu: s.checkins >= 1 },
    { id: "premier_scan", titre: "Première assiette scannée", detail: "Vos protéines en une photo.", obtenu: s.scans >= 1 },
    { id: "sept_checkins", titre: "7 check-ins", detail: "Assez pour voir ce qui vous aide.", obtenu: s.checkins >= 7 },
    { id: "dix_seances", titre: "10 séances", detail: "Votre corps commence à s'en souvenir.", obtenu: s.seances >= 10 },
    { id: "mois_regulier", titre: "12 jours actifs dans le mois", detail: "La régularité, c'est vous.", obtenu: s.joursActifsMois >= 12 },
    { id: "moins_deux_cm", titre: "−2 cm de tour de taille", detail: "Depuis votre premier bilan.", obtenu: s.tourDepuisDebut !== null && s.tourDepuisDebut <= -2 },
    { id: "vingt_cinq_seances", titre: "25 séances", detail: "Une vraie habitude.", obtenu: s.seances >= 25 },
  ];
}

// ---------------------------------------------------------------------------
// Focus du mois : un thème différent chaque mois, pour que l'app évolue
// ---------------------------------------------------------------------------
export interface Focus {
  id: string;
  titre: string;
  pourquoi: string;
  action: string;
}

export const FOCUS: Focus[] = [
  {
    id: "proteines",
    titre: "Des protéines à chaque repas",
    pourquoi: "Après 40 ans, le muscle a besoin de protéines réparties sur la journée.",
    action: "Ce mois-ci, vérifiez qu'il y en a au petit-déjeuner, pas seulement le soir.",
  },
  {
    id: "sommeil",
    titre: "Des nuits plus calmes",
    pourquoi: "Le sommeil influence l'énergie, l'humeur et les fringales du lendemain.",
    action: "Ce mois-ci, gardez la même heure de coucher, même le week-end.",
  },
  {
    id: "force",
    titre: "Gagner en force",
    pourquoi: "Le renforcement aide à garder muscle et os solides.",
    action: "Ce mois-ci, refaites le test de force chaque dimanche dans votre bilan.",
  },
  {
    id: "declencheurs",
    titre: "Vos déclencheurs",
    pourquoi: "Alcool, café tardif, épices ou stress : chacune a les siens.",
    action: "Ce mois-ci, cochez vos déclencheurs à chaque check-in, puis regardez vos observations.",
  },
  {
    id: "legumes",
    titre: "La moitié de l'assiette en légumes",
    pourquoi: "Les légumes rassasient et accompagnent bien les protéines.",
    action: "Ce mois-ci, ajoutez un légume au déjeuner ET au dîner.",
  },
  {
    id: "mouvement",
    titre: "Bouger un peu chaque jour",
    pourquoi: "En plus des séances, la marche aide l'énergie et le sommeil.",
    action: "Ce mois-ci, ajoutez 15 minutes de marche les jours sans séance.",
  },
];

export function focusDuMois(day: string): Focus {
  const [y, mo] = day.split("-").map(Number);
  return FOCUS[(y * 12 + (mo - 1)) % FOCUS.length];
}

// ---------------------------------------------------------------------------
// Calendrier : rappels et emails d'accompagnement
// ---------------------------------------------------------------------------
export const REMINDER_CATCHUP_MIN = 60; // un rappel manqué part encore dans l'heure qui suit

/** Le rappel quotidien est-il à envoyer maintenant ? */
export function reminderDue(rappelHeure: string, nowMinutes: number, actifAujourdhui: boolean): boolean {
  if (actifAujourdhui) return false;
  const [h, m] = rappelHeure.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return false;
  const at = h * 60 + m;
  return nowMinutes >= at && nowMinutes < at + REMINDER_CATCHUP_MIN;
}

export type EmailKind = "j1" | "j3" | "j7" | "relance" | "dimanche";

export interface LifecycleInput {
  today: string;
  weekday: number;
  minutes: number;
  abonneeDepuis: string; // jour de début d'abonnement (Paris)
  dernierJourActif: string | null;
}

/** Fenêtre d'envoi des emails d'accompagnement : 10 h - 20 h, heure de Paris. */
export const EMAIL_WINDOW = { from: 10 * 60, to: 20 * 60 };

/** Emails dus aujourd'hui, avec leur référence (pour ne jamais envoyer deux fois le même). */
export function lifecycleDue(x: LifecycleInput): Array<{ kind: EmailKind; ref: string }> {
  if (x.minutes < EMAIL_WINDOW.from || x.minutes >= EMAIL_WINDOW.to) return [];
  const out: Array<{ kind: EmailKind; ref: string }> = [];
  const age = dayDiff(x.abonneeDepuis, x.today);
  // Un seul email d'accueil à la fois ; s'il a été manqué, il part le lendemain.
  if (age >= 1 && age <= 2) out.push({ kind: "j1", ref: x.abonneeDepuis });
  else if (age >= 3 && age <= 4) out.push({ kind: "j3", ref: x.abonneeDepuis });
  else if (age >= 7 && age <= 8) out.push({ kind: "j7", ref: x.abonneeDepuis });

  const last = x.dernierJourActif ?? x.abonneeDepuis;
  const inactive = dayDiff(last, x.today);
  // Relance après 4 jours sans activité, une seule fois par période d'inactivité.
  if (age >= 4 && inactive >= 4 && inactive <= 6 && out.length === 0) out.push({ kind: "relance", ref: last });

  // Bilan du dimanche, à partir de la 2e semaine (jamais deux emails le même jour).
  if (x.weekday === 6 && age >= 6 && out.length === 0) out.push({ kind: "dimanche", ref: mondayOfDay(x.today) });
  return out;
}

// ---------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------
export const MEDICAL_NOTICE = "HORMYX est un programme de bien-être et ne remplace pas un avis médical.";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const cleanName = (s: string) => s.replace(/[^\p{L}\p{M}' -]/gu, "").trim().slice(0, 30);

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

interface Layout {
  preheader: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  cta: { label: string; url: string };
  footerLink: { label: string; url: string };
  site: string;
}

function layout(l: Layout): { html: string; text: string } {
  const p = (t: string) => `<p style="font-size:16px;line-height:1.6;margin:0 0 16px;color:#2B1A2E">${esc(t)}</p>`;
  const bullets = l.bullets?.length
    ? `<ul style="margin:0 0 16px;padding-left:20px">${l.bullets.map((b) => `<li style="font-size:16px;line-height:1.6;color:#2B1A2E">${esc(b)}</li>`).join("")}</ul>`
    : "";
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(l.title)}</title></head>
<body style="margin:0;background:#FFF8F5">
<span style="display:none;max-height:0;overflow:hidden">${esc(l.preheader)}</span>
<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#ffffff">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px"><tr>
    <td style="vertical-align:middle;padding-right:12px"><img src="${l.site}/icon-192.png" width="44" height="44" alt="HORMYX" style="display:block;width:44px;height:44px;border:0;border-radius:10px"></td>
    <td style="vertical-align:middle;font-size:19px;font-weight:700;letter-spacing:.06em;color:#2B1A2E">HORMYX</td>
  </tr></table>
  <h1 style="font-size:24px;line-height:1.3;margin:0 0 16px;color:#2B1A2E">${esc(l.title)}</h1>
  ${l.paragraphs.map(p).join("\n  ")}
  ${bullets}
  <p style="margin:24px 0 32px"><a href="${esc(l.cta.url)}" style="display:inline-block;background:#D81B7F;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:16px 28px;border-radius:999px">${esc(l.cta.label)}</a></p>
  <p style="font-size:13px;line-height:1.5;color:#7D6E7B;margin:0 0 8px">${esc(MEDICAL_NOTICE)}</p>
  <p style="font-size:13px;line-height:1.5;color:#7D6E7B;margin:0"><a href="${esc(l.footerLink.url)}" style="color:#7D6E7B">${esc(l.footerLink.label)}</a></p>
</div></body></html>`;
  const text = [l.title, "", ...l.paragraphs, ...(l.bullets ?? []).map((b) => `- ${b}`), "", `${l.cta.label} : ${l.cta.url}`, "", MEDICAL_NOTICE, `${l.footerLink.label} : ${l.footerLink.url}`].join("\n");
  return { html, text };
}

export interface EmailData {
  prenom: string;
  site: string; // https://hormyx.io
  unsubscribeUrl: string;
  recap?: WeekRecap;
  dureeSeance?: number;
}

export function renderEmail(kind: EmailKind | "rappel", d: EmailData): EmailContent {
  const prenom = cleanName(d.prenom) || "Bonjour";
  const hello = cleanName(d.prenom) ? `Bonjour ${prenom},` : "Bonjour,";
  const app = `${d.site}/app`;
  const unsub = { label: "Ne plus recevoir ces emails d'accompagnement", url: d.unsubscribeUrl };
  const reminderFooter = { label: "Modifier ou couper mon rappel", url: `${d.site}/app/profil` };
  const base = { site: d.site, footerLink: unsub };
  let c: { subject: string } & Layout;
  switch (kind) {
    case "j1":
      c = {
        ...base,
        subject: "Votre premier jour avec HORMYX",
        preheader: "Deux gestes simples pour bien démarrer.",
        title: `${hello} bienvenue !`,
        paragraphs: ["Pour bien démarrer, deux gestes suffisent aujourd'hui :"],
        bullets: ["votre check-in du soir : 10 secondes pour noter énergie, sommeil et bouffées ;", "une photo de votre déjeuner ou dîner pour voir vos protéines."],
        cta: { label: "Ouvrir mon programme", url: app },
      };
      break;
    case "j3":
      c = {
        ...base,
        subject: "3 jours : le bon moment pour votre séance",
        preheader: `${d.dureeSeance ?? 15} minutes, à la maison, sans matériel.`,
        title: `${hello} on garde l'élan ?`,
        paragraphs: [
          `Votre séance du jour dure ${d.dureeSeance ?? 15} minutes, avec une chaise et deux bouteilles d'eau.`,
          "Un jour de fatigue ? La séance douce de 10 minutes compte tout autant.",
        ],
        cta: { label: "Lancer ma séance", url: `${d.site}/app/seances` },
      };
      break;
    case "j7":
      c = {
        ...base,
        subject: "Une semaine déjà : faites votre premier bilan",
        preheader: "Tour de taille, force : votre point de départ.",
        title: `${hello} une semaine déjà !`,
        paragraphs: [
          "C'est le moment de faire votre premier bilan de la semaine : tour de taille, poids si vous le souhaitez, et un petit test de force.",
          "Ce sera votre point de départ pour voir vos progrès, semaine après semaine.",
        ],
        cta: { label: "Faire mon bilan", url: `${d.site}/app/suivi` },
      };
      break;
    case "relance":
      c = {
        ...base,
        subject: "On garde votre place",
        preheader: "10 minutes suffisent pour reprendre.",
        title: `${hello} tout va bien ?`,
        paragraphs: [
          "Quelques jours sans HORMYX, ça arrive à tout le monde : rien n'est perdu, vos jours actifs du mois sont toujours là.",
          "Pour reprendre en douceur : la séance de 10 minutes, ou simplement votre check-in de ce soir.",
        ],
        cta: { label: "Reprendre en douceur", url: app },
      };
      break;
    case "dimanche": {
      const r = d.recap;
      const progres = r?.progres.length ? r.progres : ["Chaque jour noté vous aide à mieux comprendre votre corps"];
      c = {
        ...base,
        subject: "Votre bilan de la semaine",
        preheader: r?.ajustement ?? "Ce qui a progressé et l'ajustement de la semaine prochaine.",
        title: `${hello} voici votre semaine`,
        paragraphs: [
          r ? `${r.joursActifs} jour${r.joursActifs > 1 ? "s" : ""} actif${r.joursActifs > 1 ? "s" : ""}, ${r.seances} séance${r.seances > 1 ? "s" : ""} sur ${r.objectifSeances}.` : "Votre semaine est terminée.",
          "Ce qui a progressé :",
        ],
        bullets: [...progres, `Pour la semaine prochaine, un seul ajustement : ${r?.ajustement ?? "gardez le rythme."}`],
        cta: { label: "Voir mon suivi", url: `${d.site}/app/suivi` },
      };
      break;
    }
    case "rappel":
      c = {
        site: d.site,
        footerLink: reminderFooter,
        subject: "Votre rappel HORMYX",
        preheader: "10 secondes pour votre check-in.",
        title: `${hello} c'est l'heure de votre rappel`,
        paragraphs: ["10 secondes pour votre check-in du jour, ou quelques minutes pour votre séance : ce qui vous fait du bien aujourd'hui."],
        cta: { label: "Faire mon check-in", url: `${d.site}/app/suivi` },
      };
      break;
  }
  const { html, text } = layout(c);
  return { subject: c.subject, html, text };
}

/**
 * Relance d'une personne qui a terminé son bilan sans payer (adresse laissée avec son accord).
 * Volontairement générique : aucune réponse du bilan, aucune donnée de santé dans l'email.
 */
export function renderLeadRelance(site: string, unsubscribeUrl: string): EmailContent {
  const url = `${site}/plan?utm_source=relance&utm_medium=email&utm_campaign=bilan_termine`;
  const { html, text } = layout({
    site,
    preheader: "Il est prêt, à partir de vos réponses.",
    title: "Votre plan vous attend",
    paragraphs: [
      "Bonjour,",
      "Vous avez terminé votre bilan HORMYX : votre plan est prêt. Vous pouvez le retrouver en un clic, sur le même téléphone ou ordinateur.",
      "3 gestes par jour, 15 minutes : de quoi manger, des séances à la maison sans matériel, et un journal pour mieux comprendre ce que vous vivez.",
      "Sans engagement, résiliable en 1 clic.",
    ],
    cta: { label: "Voir mon plan", url },
    footerLink: { label: "Ne plus recevoir d'emails de HORMYX", url: unsubscribeUrl },
  });
  return { subject: "Votre plan HORMYX vous attend", html, text };
}

/** Notification du rappel quotidien. */
export function reminderPush(prenom: string): { title: string; body: string; url: string } {
  const p = cleanName(prenom);
  return {
    title: "HORMYX",
    body: p ? `${p}, 10 secondes pour votre check-in du jour ?` : "10 secondes pour votre check-in du jour ?",
    url: "/app/suivi",
  };
}

// ---------------------------------------------------------------------------
// Secret de la tâche planifiée (JOBS_SECRET)
// ---------------------------------------------------------------------------
/** Ignore les espaces, retours à la ligne et guillemets collés par erreur autour du secret. */
export const cleanSecret = (v: string | null | undefined) => (v ?? "").trim().replace(/^["'`]+|["'`]+$/g, "").trim();

/** null si l'appel est autorisé, sinon la raison (sans jamais révéler le secret). */
export function cronAuthProblem(expected: string | null | undefined, received: string | null | undefined): string | null {
  const a = cleanSecret(expected);
  const b = cleanSecret(received);
  if (!a) return "JOBS_SECRET absent des secrets Edge Functions";
  if (!b) return "en-tête x-cron-secret absent ou vide (coffre : nom du secret différent de hormyx_jobs_secret ?)";
  if (a.length !== b.length) return `JOBS_SECRET différent du coffre (${b.length} caractères reçus, ${a.length} attendus)`;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0 ? null : `JOBS_SECRET différent du coffre (même longueur, ${a.length} caractères, mais pas la même valeur)`;
}

// ---------------------------------------------------------------------------
// Lien de désabonnement signé (HMAC-SHA256), sans connexion nécessaire
// ---------------------------------------------------------------------------
const b64url = (buf: ArrayBuffer) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export async function unsubscribeToken(secret: string, userId: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`desabonnement:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(userId)));
}

export async function checkUnsubscribeToken(secret: string, userId: string, token: string): Promise<boolean> {
  const expected = await unsubscribeToken(secret, userId);
  if (expected.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
