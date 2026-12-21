// @ts-nocheck
// daily-jobs : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/daily-jobs. Ne pas modifier ici.
// supabase/functions/_shared/clients.ts
import Stripe from "npm:stripe@23";
import { createClient } from "npm:@supabase/supabase-js@2";

// supabase/functions/_shared/http.ts
var withWww = (o) => {
  try {
    const u = new URL(o);
    const host = u.host.startsWith("www.") ? u.host.slice(4) : `www.${u.host}`;
    return [
      u.origin,
      `${u.protocol}//${host}`
    ];
  } catch {
    return [];
  }
};
var allowed = [
  Deno.env.get("ALLOWED_ORIGINS") ?? "",
  Deno.env.get("SITE_URL") ?? ""
].join(",").split(",").map((s) => s.trim()).filter(Boolean).flatMap(withWww);
function env(name) {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

// supabase/functions/_shared/clients.ts
var stripeClient = null;
var stripe = new Proxy({}, {
  get(_target, prop) {
    stripeClient ??= new Stripe(env("STRIPE_SECRET_KEY"), {
      httpClient: Stripe.createFetchHttpClient()
    });
    return Reflect.get(stripeClient, prop);
  }
});
var serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? env("SUPABASE_SECRET_KEY");
var admin = createClient(env("SUPABASE_URL"), serviceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

// supabase/functions/_shared/retention.ts
var toDate = (day) => /* @__PURE__ */ new Date(`${day}T12:00:00Z`);
var shiftDay = (day, n) => {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
var dayDiff = (a, b) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 864e5);
var mondayOfDay = (day) => shiftDay(day, -((toDate(day).getUTCDay() + 6) % 7));
var weekdayOf = (day) => (toDate(day).getUTCDay() + 6) % 7;
function parisClock(now = /* @__PURE__ */ new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now).map((p) => [
    p.type,
    p.value
  ]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    day,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    weekday: weekdayOf(day)
  };
}
var inWeek = (day, monday) => day >= monday && day <= shiftDay(monday, 6);
var fmt1 = (n) => (Math.round(n * 10) / 10).toString().replace(".", ",");
function proteinExamples(alimentation = []) {
  if (alimentation.includes("sans_lactose")) return "\u0153ufs, tofu, boisson et dessert au soja";
  if (alimentation.includes("vegetarienne")) return "\u0153ufs, yaourt grec, fromage blanc";
  return "\u0153ufs, yaourt grec, fromage blanc, jambon";
}
function weekRecap(input) {
  const m = input.weekStart;
  const checkins = input.checkins.filter((c) => inWeek(c.day, m));
  const workouts = input.workouts.filter((w) => inWeek(w.done_on, m));
  const meals = input.meals.filter((x) => inWeek(x.eaten_on, m));
  const days = /* @__PURE__ */ new Set([
    ...checkins.map((c) => c.day),
    ...workouts.map((w) => w.done_on),
    ...meals.map((x) => x.eaten_on)
  ]);
  const perDay = /* @__PURE__ */ new Map();
  for (const x of meals) perDay.set(x.eaten_on, (perDay.get(x.eaten_on) ?? 0) + x.proteines_g);
  const proteinesMoy = perDay.size ? [
    ...perDay.values()
  ].reduce((a, b) => a + b, 0) / perDay.size : null;
  const weekly = [
    ...input.weekly
  ].map((w) => ({
    week: w.week,
    tour: Number(w.tour_taille_cm)
  })).filter((w) => w.week <= m && Number.isFinite(w.tour)).sort((a, b) => a.week.localeCompare(b.week));
  const thisWeek = weekly.find((w) => w.week === m);
  const before = weekly.filter((w) => w.week < m).pop();
  const tourDelta = thisWeek && before ? Math.round((thisWeek.tour - before.tour) * 10) / 10 : null;
  const prev = input.checkins.filter((c) => inWeek(c.day, shiftDay(m, -7)));
  const avg = (rows, k) => rows.length ? rows.reduce((s, r) => s + r[k], 0) / rows.length : null;
  const energie = avg(checkins, "energie");
  const energiePrev = avg(prev, "energie");
  const objectifSeances = input.plan.seances_semaine;
  const objectifProteines = input.plan.proteines_jour;
  const progres = [];
  if (workouts.length >= objectifSeances && objectifSeances > 0) progres.push(`Toutes vos s\xE9ances sont faites (${workouts.length}/${objectifSeances})`);
  else if (workouts.length > 0) progres.push(`${workouts.length} s\xE9ance${workouts.length > 1 ? "s" : ""} faite${workouts.length > 1 ? "s" : ""}`);
  if (tourDelta !== null && tourDelta <= -0.5) progres.push(`Tour de taille : ${fmt1(tourDelta)} cm`);
  if (proteinesMoy !== null && perDay.size >= 3 && proteinesMoy >= objectifProteines * 0.9) progres.push("Objectif prot\xE9ines atteint en moyenne");
  if (energie !== null && energiePrev !== null && energie - energiePrev >= 0.5) progres.push("Votre \xE9nergie remonte");
  if (days.size >= 5) progres.push(`${days.size} jours actifs sur 7`);
  let ajustement;
  if (workouts.length === 0) ajustement = "Commencez par une s\xE9ance de 10 minutes, m\xEAme un jour de fatigue : c'est la r\xE9gularit\xE9 qui compte.";
  else if (workouts.length < objectifSeances) ajustement = `Visez vos ${objectifSeances} s\xE9ances : choisissez d\xE8s maintenant les jours et notez-les dans votre agenda.`;
  else if (proteinesMoy !== null && perDay.size >= 3 && proteinesMoy < objectifProteines * 0.8) ajustement = `Ajoutez une source de prot\xE9ines au petit-d\xE9jeuner (${proteinExamples(input.alimentation)}) : c'est souvent l\xE0 qu'il en manque.`;
  else if (checkins.length < 4) ajustement = "Faites votre check-in chaque soir : 10 secondes pour rep\xE9rer ce qui vous aide vraiment.";
  else if (!thisWeek) ajustement = "Notez votre tour de taille dimanche prochain, au m\xEAme moment de la journ\xE9e : c'est votre meilleur rep\xE8re.";
  else ajustement = "Gardez le m\xEAme rythme la semaine prochaine : vous \xEAtes sur la bonne voie.";
  return {
    joursActifs: days.size,
    seances: workouts.length,
    objectifSeances,
    checkins: checkins.length,
    proteinesMoy: proteinesMoy === null ? null : Math.round(proteinesMoy),
    objectifProteines,
    tourDelta,
    progres: progres.slice(0, 3),
    ajustement
  };
}
var REMINDER_CATCHUP_MIN = 60;
function reminderDue(rappelHeure, nowMinutes, actifAujourdhui) {
  if (actifAujourdhui) return false;
  const [h, m] = rappelHeure.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return false;
  const at = h * 60 + m;
  return nowMinutes >= at && nowMinutes < at + REMINDER_CATCHUP_MIN;
}
var EMAIL_WINDOW = {
  from: 10 * 60,
  to: 20 * 60
};
function lifecycleDue(x) {
  if (x.minutes < EMAIL_WINDOW.from || x.minutes >= EMAIL_WINDOW.to) return [];
  const out = [];
  const age = dayDiff(x.abonneeDepuis, x.today);
  if (age >= 1 && age <= 2) out.push({
    kind: "j1",
    ref: x.abonneeDepuis
  });
  else if (age >= 3 && age <= 4) out.push({
    kind: "j3",
    ref: x.abonneeDepuis
  });
  else if (age >= 7 && age <= 8) out.push({
    kind: "j7",
    ref: x.abonneeDepuis
  });
  const last = x.dernierJourActif ?? x.abonneeDepuis;
  const inactive = dayDiff(last, x.today);
  if (age >= 4 && inactive >= 4 && inactive <= 6 && out.length === 0) out.push({
    kind: "relance",
    ref: last
  });
  if (x.weekday === 6 && age >= 6 && out.length === 0) out.push({
    kind: "dimanche",
    ref: mondayOfDay(x.today)
  });
  return out;
}
var MEDICAL_NOTICE = "HORMYX est un programme de bien-\xEAtre et ne remplace pas un avis m\xE9dical.";
var esc = (s) => s.replace(/[&<>"']/g, (c) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);
var cleanName = (s) => s.replace(/[^\p{L}\p{M}' -]/gu, "").trim().slice(0, 30);
function layout(l) {
  const p = (t) => `<p style="font-size:16px;line-height:1.6;margin:0 0 16px;color:#2B1A2E">${esc(t)}</p>`;
  const bullets = l.bullets?.length ? `<ul style="margin:0 0 16px;padding-left:20px">${l.bullets.map((b) => `<li style="font-size:16px;line-height:1.6;color:#2B1A2E">${esc(b)}</li>`).join("")}</ul>` : "";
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
  const text = [
    l.title,
    "",
    ...l.paragraphs,
    ...(l.bullets ?? []).map((b) => `- ${b}`),
    "",
    `${l.cta.label} : ${l.cta.url}`,
    "",
    MEDICAL_NOTICE,
    `${l.footerLink.label} : ${l.footerLink.url}`
  ].join("\n");
  return {
    html,
    text
  };
}
function renderEmail(kind, d) {
  const prenom = cleanName(d.prenom) || "Bonjour";
  const hello = cleanName(d.prenom) ? `Bonjour ${prenom},` : "Bonjour,";
  const app = `${d.site}/app`;
  const unsub = {
    label: "Ne plus recevoir ces emails d'accompagnement",
    url: d.unsubscribeUrl
  };
  const reminderFooter = {
    label: "Modifier ou couper mon rappel",
    url: `${d.site}/app/profil`
  };
  const base = {
    site: d.site,
    footerLink: unsub
  };
  let c;
  switch (kind) {
    case "j1":
      c = {
        ...base,
        subject: "Votre premier jour avec HORMYX",
        preheader: "Deux gestes simples pour bien d\xE9marrer.",
        title: `${hello} bienvenue !`,
        paragraphs: [
          "Pour bien d\xE9marrer, deux gestes suffisent aujourd'hui :"
        ],
        bullets: [
          "votre check-in du soir : 10 secondes pour noter \xE9nergie, sommeil et bouff\xE9es ;",
          "une photo de votre d\xE9jeuner ou d\xEEner pour voir vos prot\xE9ines."
        ],
        cta: {
          label: "Ouvrir mon programme",
          url: app
        }
      };
      break;
    case "j3":
      c = {
        ...base,
        subject: "3 jours : le bon moment pour votre s\xE9ance",
        preheader: `${d.dureeSeance ?? 15} minutes, \xE0 la maison, sans mat\xE9riel.`,
        title: `${hello} on garde l'\xE9lan ?`,
        paragraphs: [
          `Votre s\xE9ance du jour dure ${d.dureeSeance ?? 15} minutes, avec une chaise et deux bouteilles d'eau.`,
          "Un jour de fatigue ? La s\xE9ance douce de 10 minutes compte tout autant."
        ],
        cta: {
          label: "Lancer ma s\xE9ance",
          url: `${d.site}/app/seances`
        }
      };
      break;
    case "j7":
      c = {
        ...base,
        subject: "Une semaine d\xE9j\xE0 : faites votre premier bilan",
        preheader: "Tour de taille, force : votre point de d\xE9part.",
        title: `${hello} une semaine d\xE9j\xE0 !`,
        paragraphs: [
          "C'est le moment de faire votre premier bilan de la semaine : tour de taille, poids si vous le souhaitez, et un petit test de force.",
          "Ce sera votre point de d\xE9part pour voir vos progr\xE8s, semaine apr\xE8s semaine."
        ],
        cta: {
          label: "Faire mon bilan",
          url: `${d.site}/app/suivi`
        }
      };
      break;
    case "relance":
      c = {
        ...base,
        subject: "On garde votre place",
        preheader: "10 minutes suffisent pour reprendre.",
        title: `${hello} tout va bien ?`,
        paragraphs: [
          "Quelques jours sans HORMYX, \xE7a arrive \xE0 tout le monde : rien n'est perdu, vos jours actifs du mois sont toujours l\xE0.",
          "Pour reprendre en douceur : la s\xE9ance de 10 minutes, ou simplement votre check-in de ce soir."
        ],
        cta: {
          label: "Reprendre en douceur",
          url: app
        }
      };
      break;
    case "dimanche": {
      const r = d.recap;
      const progres = r?.progres.length ? r.progres : [
        "Chaque jour not\xE9 vous aide \xE0 mieux comprendre votre corps"
      ];
      c = {
        ...base,
        subject: "Votre bilan de la semaine",
        preheader: r?.ajustement ?? "Ce qui a progress\xE9 et l'ajustement de la semaine prochaine.",
        title: `${hello} voici votre semaine`,
        paragraphs: [
          r ? `${r.joursActifs} jour${r.joursActifs > 1 ? "s" : ""} actif${r.joursActifs > 1 ? "s" : ""}, ${r.seances} s\xE9ance${r.seances > 1 ? "s" : ""} sur ${r.objectifSeances}.` : "Votre semaine est termin\xE9e.",
          "Ce qui a progress\xE9 :"
        ],
        bullets: [
          ...progres,
          `Pour la semaine prochaine, un seul ajustement : ${r?.ajustement ?? "gardez le rythme."}`
        ],
        cta: {
          label: "Voir mon suivi",
          url: `${d.site}/app/suivi`
        }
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
        paragraphs: [
          "10 secondes pour votre check-in du jour, ou quelques minutes pour votre s\xE9ance : ce qui vous fait du bien aujourd'hui."
        ],
        cta: {
          label: "Faire mon check-in",
          url: `${d.site}/app/suivi`
        }
      };
      break;
  }
  const { html, text } = layout(c);
  return {
    subject: c.subject,
    html,
    text
  };
}
function renderLeadRelance(site, unsubscribeUrl) {
  const url = `${site}/plan?utm_source=relance&utm_medium=email&utm_campaign=bilan_termine`;
  const { html, text } = layout({
    site,
    preheader: "Il est pr\xEAt, \xE0 partir de vos r\xE9ponses.",
    title: "Votre plan vous attend",
    paragraphs: [
      "Bonjour,",
      "Vous avez termin\xE9 votre bilan HORMYX : votre plan est pr\xEAt. Vous pouvez le retrouver en un clic, sur le m\xEAme t\xE9l\xE9phone ou ordinateur.",
      "3 gestes par jour, 15 minutes : de quoi manger, des s\xE9ances \xE0 la maison sans mat\xE9riel, et un journal pour mieux comprendre ce que vous vivez.",
      "Sans engagement, r\xE9siliable en 1 clic."
    ],
    cta: {
      label: "Voir mon plan",
      url
    },
    footerLink: {
      label: "Ne plus recevoir d'emails de HORMYX",
      url: unsubscribeUrl
    }
  });
  return {
    subject: "Votre plan HORMYX vous attend",
    html,
    text
  };
}
function reminderPush(prenom) {
  const p = cleanName(prenom);
  return {
    title: "HORMYX",
    body: p ? `${p}, 10 secondes pour votre check-in du jour ?` : "10 secondes pour votre check-in du jour ?",
    url: "/app/suivi"
  };
}
var cleanSecret = (v) => (v ?? "").trim().replace(/^["'`]+|["'`]+$/g, "").trim();
function cronAuthProblem(expected, received) {
  const a = cleanSecret(expected);
  const b = cleanSecret(received);
  if (!a) return "JOBS_SECRET absent des secrets Edge Functions";
  if (!b) return "en-t\xEAte x-cron-secret absent ou vide (coffre : nom du secret diff\xE9rent de hormyx_jobs_secret ?)";
  if (a.length !== b.length) return `JOBS_SECRET diff\xE9rent du coffre (${b.length} caract\xE8res re\xE7us, ${a.length} attendus)`;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0 ? null : `JOBS_SECRET diff\xE9rent du coffre (m\xEAme longueur, ${a.length} caract\xE8res, mais pas la m\xEAme valeur)`;
}
var b64url = (buf) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function unsubscribeToken(secret, userId) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`desabonnement:${secret}`), {
    name: "HMAC",
    hash: "SHA-256"
  }, false, [
    "sign"
  ]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(userId)));
}

// supabase/functions/_shared/stripe-sync.ts
var ACTIVE_STATUSES = [
  "active",
  "trialing"
];
function grantsAccess(row) {
  return ACTIVE_STATUSES.includes(row.status) && !row.paused;
}

// supabase/functions/_shared/webpush.ts
var enc = new TextEncoder();
var bytes = (u) => new Uint8Array(u);
function b64urlEncode(bytes2) {
  let s = "";
  for (const b of bytes2) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(s) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
var concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", bytes(key), {
    name: "HMAC",
    hash: "SHA-256"
  }, false, [
    "sign"
  ]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, bytes(data)));
}
function vapidJwk(keys) {
  const pub = b64urlDecode(keys.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("Cl\xE9 publique VAPID invalide");
  return {
    kty: "EC",
    crv: "P-256",
    x: b64urlEncode(pub.slice(1, 33)),
    y: b64urlEncode(pub.slice(33, 65)),
    d: keys.privateKey,
    ext: true
  };
}
async function vapidAuthorization(endpoint, keys, nowSec = Math.floor(Date.now() / 1e3)) {
  const aud = new URL(endpoint).origin;
  const header = b64urlEncode(enc.encode(JSON.stringify({
    typ: "JWT",
    alg: "ES256"
  })));
  const claims = b64urlEncode(enc.encode(JSON.stringify({
    aud,
    exp: nowSec + 12 * 3600,
    sub: keys.subject
  })));
  const key = await crypto.subtle.importKey("jwk", vapidJwk(keys), {
    name: "ECDSA",
    namedCurve: "P-256"
  }, false, [
    "sign"
  ]);
  const sig = new Uint8Array(await crypto.subtle.sign({
    name: "ECDSA",
    hash: "SHA-256"
  }, key, enc.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64urlEncode(sig)}, k=${keys.publicKey}`;
}
async function encryptPayload(sub, payload, opts = {}) {
  const uaPublic = b64urlDecode(sub.p256dh);
  const authSecret = b64urlDecode(sub.auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error("Abonnement push invalide");
  if (payload.length > 3e3) throw new Error("Message trop long");
  const server = opts.serverKeys ?? await crypto.subtle.generateKey({
    name: "ECDH",
    namedCurve: "P-256"
  }, true, [
    "deriveBits"
  ]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", server.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, {
    name: "ECDH",
    namedCurve: "P-256"
  }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({
    name: "ECDH",
    public: uaKey
  }, server.privateKey, 256));
  const prkKey = await hmac(authSecret, ecdhSecret);
  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hmac(prkKey, concat(keyInfo, new Uint8Array([
    1
  ])));
  const salt = bytes(opts.salt ?? crypto.getRandomValues(new Uint8Array(16)));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([
    1
  ])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([
    1
  ])))).slice(0, 12);
  const plain = concat(payload, new Uint8Array([
    2
  ]));
  const aes = await crypto.subtle.importKey("raw", cek, {
    name: "AES-GCM"
  }, false, [
    "encrypt"
  ]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({
    name: "AES-GCM",
    iv: nonce
  }, aes, plain));
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([
    asPublic.length
  ]), asPublic, cipher);
}
async function sendPush(sub, message, keys, doFetch = fetch) {
  const body = await encryptPayload(sub, enc.encode(JSON.stringify(message)));
  const res = await doFetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthorization(sub.endpoint, keys),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(4 * 3600),
      Urgency: "normal"
    },
    body
  });
  await res.body?.cancel().catch(() => void 0);
  if (res.status === 404 || res.status === 410) return {
    result: "expired",
    status: res.status
  };
  return {
    result: res.ok ? "ok" : "error",
    status: res.status
  };
}

// supabase/functions/daily-jobs/index.ts
var MAX_EMAILS_PER_RUN = 150;
var MAX_PUSH_PER_RUN = 500;
var parisDayOf = (iso) => parisClock(new Date(iso)).day;
async function sendEmail(to, mail, unsubscribeOneClick) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: Deno.env.get("EMAIL_FROM") ?? "HORMYX <bonjour@hormyx.io>",
      to: [
        to
      ],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...unsubscribeOneClick ? {
        headers: {
          "List-Unsubscribe": `<${unsubscribeOneClick}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
        }
      } : {}
    })
  });
  if (!res.ok) console.error("daily-jobs: Resend", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}
async function claim(userId, kind, ref, channel) {
  const { data, error } = await admin.from("message_log").upsert({
    user_id: userId,
    kind,
    ref,
    channel
  }, {
    onConflict: "user_id,kind,ref",
    ignoreDuplicates: true
  }).select("user_id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
var release = (userId, kind, ref) => admin.from("message_log").delete().eq("user_id", userId).eq("kind", kind).eq("ref", ref);
async function emailOf(userId) {
  const { data } = await admin.auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}
Deno.serve(async (req) => {
  const problem = cronAuthProblem(Deno.env.get("JOBS_SECRET"), req.headers.get("x-cron-secret"));
  if (problem) return new Response(`Acc\xE8s refus\xE9 : ${problem}`, {
    status: 401
  });
  const secret = cleanSecret(Deno.env.get("JOBS_SECRET"));
  const site = (Deno.env.get("SITE_URL") ?? "https://hormyx.io").replace(/\/+$/, "");
  const functionsBase = `${(Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "")}/functions/v1`;
  const vapid = {
    publicKey: Deno.env.get("VAPID_PUBLIC_KEY") ?? "",
    privateKey: Deno.env.get("VAPID_PRIVATE_KEY") ?? "",
    subject: Deno.env.get("VAPID_SUBJECT") ?? "mailto:bonjour@hormyx.io"
  };
  const pushReady = Boolean(vapid.publicKey && vapid.privateKey);
  const clock = parisClock();
  const today = clock.day;
  const stats = {
    rappels_push: 0,
    rappels_email: 0,
    emails: 0,
    push_expires: 0,
    relances_bilan: 0,
    erreurs: 0
  };
  try {
    await relanceLeads(site, functionsBase, clock.minutes, stats);
    const { data: subs, error: subErr } = await admin.from("subscriptions").select("user_id, status, paused, created_at");
    if (subErr) throw subErr;
    const active = /* @__PURE__ */ new Map();
    for (const s of subs ?? []) {
      if (!grantsAccess(s)) continue;
      const start = parisDayOf(s.created_at);
      const prev = active.get(s.user_id);
      if (!prev || start < prev) active.set(s.user_id, start);
    }
    const ids = [
      ...active.keys()
    ];
    if (ids.length === 0) return Response.json({
      ok: true,
      ...stats
    });
    const { data: profiles } = await admin.from("profiles").select("id, prenom, rappels_actives, rappel_heure, emails_accompagnement").in("id", ids);
    const since = shiftDay(today, -13);
    const [checkins, workouts, meals] = await Promise.all([
      admin.from("checkins").select("user_id, day").in("user_id", ids).gte("day", since),
      admin.from("workouts").select("user_id, done_on").in("user_id", ids).gte("done_on", since),
      admin.from("meals").select("user_id, eaten_on").in("user_id", ids).gte("eaten_on", since)
    ]);
    const lastActive = /* @__PURE__ */ new Map();
    const activeToday = /* @__PURE__ */ new Set();
    const note = (u, d) => {
      if (d > today) return;
      if (d === today) activeToday.add(u);
      if (!lastActive.has(u) || d > lastActive.get(u)) lastActive.set(u, d);
    };
    for (const r of checkins.data ?? []) note(r.user_id, r.day);
    for (const r of workouts.data ?? []) note(r.user_id, r.done_on);
    for (const r of meals.data ?? []) note(r.user_id, r.eaten_on);
    let emailsLeft = MAX_EMAILS_PER_RUN;
    let pushLeft = MAX_PUSH_PER_RUN;
    for (const p of profiles ?? []) {
      if (!p.rappels_actives || !p.rappel_heure) continue;
      if (!reminderDue(String(p.rappel_heure), clock.minutes, activeToday.has(p.id))) continue;
      try {
        const { data: devices } = pushReady ? await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", p.id) : {
          data: []
        };
        if (devices?.length && pushLeft > 0) {
          if (!await claim(p.id, "rappel", today, "push")) continue;
          let delivered = false;
          for (const d of devices) {
            pushLeft--;
            const r = await sendPush(d, reminderPush(p.prenom ?? ""), vapid).catch(() => ({
              result: "error",
              status: 0
            }));
            if (r.result === "ok") delivered = true;
            if (r.result === "expired") {
              stats.push_expires++;
              await admin.from("push_subscriptions").delete().eq("endpoint", d.endpoint);
            }
          }
          if (delivered) {
            stats.rappels_push++;
            continue;
          }
          await release(p.id, "rappel", today);
        }
        if (emailsLeft <= 0 || !Deno.env.get("RESEND_API_KEY")) continue;
        if (!await claim(p.id, "rappel", today, "email")) continue;
        const to = await emailOf(p.id);
        const ok = to ? await sendEmail(to, renderEmail("rappel", {
          prenom: p.prenom ?? "",
          site,
          unsubscribeUrl: `${site}/app/profil`
        })) : false;
        if (ok) {
          stats.rappels_email++;
          emailsLeft--;
        } else await release(p.id, "rappel", today);
      } catch (e) {
        stats.erreurs++;
        console.error("daily-jobs: rappel", e);
      }
    }
    if (Deno.env.get("RESEND_API_KEY")) {
      for (const p of profiles ?? []) {
        if (emailsLeft <= 0) break;
        if (!p.emails_accompagnement) continue;
        const due = lifecycleDue({
          today,
          weekday: clock.weekday,
          minutes: clock.minutes,
          abonneeDepuis: active.get(p.id),
          dernierJourActif: lastActive.get(p.id) ?? null
        });
        for (const { kind, ref } of due) {
          if (emailsLeft <= 0) break;
          try {
            if (!await claim(p.id, kind, ref, "email")) continue;
            const token = await unsubscribeToken(secret, p.id);
            const q = `u=${encodeURIComponent(p.id)}&t=${token}`;
            const extra = await extraData(p.id, kind, today);
            const mail = renderEmail(kind, {
              prenom: p.prenom ?? "",
              site,
              unsubscribeUrl: `${site}/desabonnement?${q}`,
              ...extra
            });
            const to = await emailOf(p.id);
            const ok = to ? await sendEmail(to, mail, `${functionsBase}/email-preferences?${q}`) : false;
            if (ok) {
              stats.emails++;
              emailsLeft--;
            } else await release(p.id, kind, ref);
          } catch (e) {
            stats.erreurs++;
            console.error("daily-jobs: email", kind, e);
            await release(p.id, kind, ref);
          }
        }
      }
    }
    return Response.json({
      ok: true,
      ...stats
    });
  } catch (e) {
    console.error("daily-jobs", e);
    return Response.json({
      ok: false,
      ...stats
    }, {
      status: 500
    });
  }
});
async function relanceLeads(site, functionsBase, minutes, stats) {
  if (minutes < EMAIL_WINDOW.from || minutes >= EMAIL_WINDOW.to || !Deno.env.get("RESEND_API_KEY")) return;
  const now = Date.now();
  const { data, error } = await admin.from("leads").select("id, email, token").is("relance_sent_at", null).is("unsubscribed_at", null).is("converted_at", null).lte("created_at", new Date(now - 20 * 36e5).toISOString()).gte("created_at", new Date(now - 7 * 864e5).toISOString()).limit(50);
  if (error) {
    console.error("daily-jobs: relance leads", error.message);
    return;
  }
  for (const l of data ?? []) {
    const { data: claimed } = await admin.from("leads").update({
      relance_sent_at: (/* @__PURE__ */ new Date()).toISOString()
    }).eq("id", l.id).is("relance_sent_at", null).select("id");
    if (!claimed?.length) continue;
    const unsubscribe = `${site}/desabonnement?lead=${l.token}`;
    const ok = await sendEmail(l.email, renderLeadRelance(site, unsubscribe), `${functionsBase}/email-preferences?lead=${l.token}`).catch(() => false);
    if (ok) stats.relances_bilan++;
    else {
      stats.erreurs++;
      await admin.from("leads").update({
        relance_sent_at: null
      }).eq("id", l.id);
    }
  }
}
async function extraData(userId, kind, today) {
  if (kind === "j3") {
    const { data } = await admin.from("plans").select("duree_seance").eq("user_id", userId).maybeSingle();
    return {
      dureeSeance: data?.duree_seance ?? 15
    };
  }
  if (kind !== "dimanche") return {};
  const monday = mondayOfDay(today);
  const from = shiftDay(monday, -7);
  const [plan, answers, checkins, workouts, meals, weekly] = await Promise.all([
    admin.from("plans").select("proteines_jour, seances_semaine").eq("user_id", userId).maybeSingle(),
    admin.from("onboarding_answers").select("answers").eq("user_id", userId).maybeSingle(),
    admin.from("checkins").select("day, energie, sommeil, bouffees, humeur, fringales").eq("user_id", userId).gte("day", from),
    admin.from("workouts").select("done_on").eq("user_id", userId).gte("done_on", monday),
    admin.from("meals").select("eaten_on, proteines_g").eq("user_id", userId).gte("eaten_on", monday),
    admin.from("weekly_checks").select("week, tour_taille_cm").eq("user_id", userId).order("week", {
      ascending: false
    }).limit(8)
  ]);
  const alimentation = answers.data?.answers?.alimentation;
  return {
    recap: weekRecap({
      weekStart: monday,
      checkins: checkins.data ?? [],
      workouts: workouts.data ?? [],
      meals: meals.data ?? [],
      weekly: weekly.data ?? [],
      plan: {
        proteines_jour: plan.data?.proteines_jour ?? 90,
        seances_semaine: plan.data?.seances_semaine ?? 3
      },
      alimentation: Array.isArray(alimentation) ? alimentation : []
    })
  };
}
