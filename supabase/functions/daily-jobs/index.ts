/**
 * Tâches planifiées (appelées toutes les 15 minutes par pg_cron, voir docs/MISE-EN-LIGNE.md) :
 * 1. rappel quotidien à l'heure choisie : notification, sinon email de secours ;
 * 2. emails d'accompagnement : J+1, J+3, J+7, relance après 4 jours, bilan du dimanche ;
 * 3. relance unique des bilans terminés sans paiement (adresse laissée avec accord), le lendemain.
 * Protégée par l'en-tête x-cron-secret (secret JOBS_SECRET). Chaque message est noté dans
 * message_log AVANT l'envoi : deux appels simultanés ne peuvent pas envoyer deux fois.
 */
import { admin } from "../_shared/clients.ts";
import {
  cleanSecret,
  cronAuthProblem,
  lifecycleDue,
  mondayOfDay,
  parisClock,
  reminderDue,
  reminderPush,
  renderEmail,
  renderLeadRelance,
  EMAIL_WINDOW,
  shiftDay,
  unsubscribeToken,
  weekRecap,
  type EmailContent,
  type EmailKind,
} from "../_shared/retention.ts";
import { grantsAccess } from "../_shared/stripe-sync.ts";
import { sendPush } from "../_shared/webpush.ts";

const MAX_EMAILS_PER_RUN = 150;
const MAX_PUSH_PER_RUN = 500;

type Row = Record<string, unknown>;
const parisDayOf = (iso: string) => parisClock(new Date(iso)).day;

async function sendEmail(to: string, mail: EmailContent, unsubscribeOneClick?: string): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("EMAIL_FROM") ?? "HORMYX <bonjour@hormyx.io>",
      to: [to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(unsubscribeOneClick
        ? { headers: { "List-Unsubscribe": `<${unsubscribeOneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
        : {}),
    }),
  });
  if (!res.ok) console.error("daily-jobs: Resend", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

/** Réserve un message (false s'il a déjà été envoyé). */
async function claim(userId: string, kind: string, ref: string, channel: "push" | "email"): Promise<boolean> {
  const { data, error } = await admin
    .from("message_log")
    .upsert({ user_id: userId, kind, ref, channel }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true })
    .select("user_id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
const release = (userId: string, kind: string, ref: string) =>
  admin.from("message_log").delete().eq("user_id", userId).eq("kind", kind).eq("ref", ref);

async function emailOf(userId: string): Promise<string | null> {
  const { data } = await admin.auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

Deno.serve(async (req) => {
  const problem = cronAuthProblem(Deno.env.get("JOBS_SECRET"), req.headers.get("x-cron-secret"));
  if (problem) return new Response(`Accès refusé : ${problem}`, { status: 401 });
  const secret = cleanSecret(Deno.env.get("JOBS_SECRET"));

  const site = (Deno.env.get("SITE_URL") ?? "https://hormyx.io").replace(/\/+$/, "");
  const functionsBase = `${(Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "")}/functions/v1`;
  const vapid = {
    publicKey: Deno.env.get("VAPID_PUBLIC_KEY") ?? "",
    privateKey: Deno.env.get("VAPID_PRIVATE_KEY") ?? "",
    subject: Deno.env.get("VAPID_SUBJECT") ?? "mailto:bonjour@hormyx.io",
  };
  const pushReady = Boolean(vapid.publicKey && vapid.privateKey);
  const clock = parisClock();
  const today = clock.day;
  const stats = { rappels_push: 0, rappels_email: 0, emails: 0, push_expires: 0, relances_bilan: 0, erreurs: 0 };

  try {
    await relanceLeads(site, functionsBase, clock.minutes, stats);
    // Abonnées avec accès, et leur profil
    const { data: subs, error: subErr } = await admin.from("subscriptions").select("user_id, status, paused, created_at");
    if (subErr) throw subErr;
    const active = new Map<string, string>(); // user_id -> jour de début (le plus ancien abonnement actif)
    for (const s of subs ?? []) {
      if (!grantsAccess(s)) continue;
      const start = parisDayOf(s.created_at as string);
      const prev = active.get(s.user_id as string);
      if (!prev || start < prev) active.set(s.user_id as string, start);
    }
    const ids = [...active.keys()];
    if (ids.length === 0) return Response.json({ ok: true, ...stats });

    const { data: profiles } = await admin
      .from("profiles")
      .select("id, prenom, rappels_actives, rappel_heure, emails_accompagnement")
      .in("id", ids);
    const since = shiftDay(today, -13);
    const [checkins, workouts, meals] = await Promise.all([
      admin.from("checkins").select("user_id, day").in("user_id", ids).gte("day", since),
      admin.from("workouts").select("user_id, done_on").in("user_id", ids).gte("done_on", since),
      admin.from("meals").select("user_id, eaten_on").in("user_id", ids).gte("eaten_on", since),
    ]);
    const lastActive = new Map<string, string>();
    const activeToday = new Set<string>();
    const note = (u: string, d: string) => {
      if (d > today) return;
      if (d === today) activeToday.add(u);
      if (!lastActive.has(u) || d > lastActive.get(u)!) lastActive.set(u, d);
    };
    for (const r of checkins.data ?? []) note(r.user_id, r.day);
    for (const r of workouts.data ?? []) note(r.user_id, r.done_on);
    for (const r of meals.data ?? []) note(r.user_id, r.eaten_on);

    let emailsLeft = MAX_EMAILS_PER_RUN;
    let pushLeft = MAX_PUSH_PER_RUN;

    // 1. Rappel quotidien
    for (const p of profiles ?? []) {
      if (!p.rappels_actives || !p.rappel_heure) continue;
      if (!reminderDue(String(p.rappel_heure), clock.minutes, activeToday.has(p.id))) continue;
      try {
        const { data: devices } = pushReady
          ? await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", p.id)
          : { data: [] as Row[] };
        if (devices?.length && pushLeft > 0) {
          if (!(await claim(p.id, "rappel", today, "push"))) continue;
          let delivered = false;
          for (const d of devices) {
            pushLeft--;
            const r = await sendPush(d as { endpoint: string; p256dh: string; auth: string }, reminderPush(p.prenom ?? ""), vapid).catch(() => ({
              result: "error" as const,
              status: 0,
            }));
            if (r.result === "ok") delivered = true;
            if (r.result === "expired") {
              stats.push_expires++;
              await admin.from("push_subscriptions").delete().eq("endpoint", (d as Row).endpoint as string);
            }
          }
          if (delivered) {
            stats.rappels_push++;
            continue;
          }
          await release(p.id, "rappel", today);
        }
        // Email de secours (aucune notification possible)
        if (emailsLeft <= 0 || !Deno.env.get("RESEND_API_KEY")) continue;
        if (!(await claim(p.id, "rappel", today, "email"))) continue;
        const to = await emailOf(p.id);
        const ok = to ? await sendEmail(to, renderEmail("rappel", { prenom: p.prenom ?? "", site, unsubscribeUrl: `${site}/app/profil` })) : false;
        if (ok) {
          stats.rappels_email++;
          emailsLeft--;
        } else await release(p.id, "rappel", today);
      } catch (e) {
        stats.erreurs++;
        console.error("daily-jobs: rappel", e);
      }
    }

    // 2. Emails d'accompagnement
    if (Deno.env.get("RESEND_API_KEY")) {
      for (const p of profiles ?? []) {
        if (emailsLeft <= 0) break;
        if (!p.emails_accompagnement) continue;
        const due = lifecycleDue({
          today,
          weekday: clock.weekday,
          minutes: clock.minutes,
          abonneeDepuis: active.get(p.id)!,
          dernierJourActif: lastActive.get(p.id) ?? null,
        });
        for (const { kind, ref } of due) {
          if (emailsLeft <= 0) break;
          try {
            if (!(await claim(p.id, kind, ref, "email"))) continue;
            const token = await unsubscribeToken(secret, p.id);
            const q = `u=${encodeURIComponent(p.id)}&t=${token}`;
            const extra = await extraData(p.id, kind, today);
            const mail = renderEmail(kind, { prenom: p.prenom ?? "", site, unsubscribeUrl: `${site}/desabonnement?${q}`, ...extra });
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
    return Response.json({ ok: true, ...stats });
  } catch (e) {
    console.error("daily-jobs", e);
    return Response.json({ ok: false, ...stats }, { status: 500 });
  }
});

/**
 * Relance des bilans terminés sans paiement : une seule fois, 20 h à 7 jours après,
 * entre 10 h et 20 h (heure de Paris), si l'adresse n'a ni payé ni demandé à ne plus rien recevoir.
 */
async function relanceLeads(site: string, functionsBase: string, minutes: number, stats: { relances_bilan: number; erreurs: number }) {
  if (minutes < EMAIL_WINDOW.from || minutes >= EMAIL_WINDOW.to || !Deno.env.get("RESEND_API_KEY")) return;
  const now = Date.now();
  const { data, error } = await admin
    .from("leads")
    .select("id, email, token")
    .is("relance_sent_at", null)
    .is("unsubscribed_at", null)
    .is("converted_at", null)
    .lte("created_at", new Date(now - 20 * 3_600_000).toISOString())
    .gte("created_at", new Date(now - 7 * 86_400_000).toISOString())
    .limit(50);
  if (error) {
    // Table absente tant que la migration « tunnel » n'est pas lancée : on n'empêche pas le reste.
    console.error("daily-jobs: relance leads", error.message);
    return;
  }
  for (const l of data ?? []) {
    // Réservation avant l'envoi : deux appels simultanés n'envoient pas deux fois.
    const { data: claimed } = await admin
      .from("leads")
      .update({ relance_sent_at: new Date().toISOString() })
      .eq("id", l.id)
      .is("relance_sent_at", null)
      .select("id");
    if (!claimed?.length) continue;
    const unsubscribe = `${site}/desabonnement?lead=${l.token}`;
    const ok = await sendEmail(l.email as string, renderLeadRelance(site, unsubscribe), `${functionsBase}/email-preferences?lead=${l.token}`).catch(() => false);
    if (ok) stats.relances_bilan++;
    else {
      stats.erreurs++;
      await admin.from("leads").update({ relance_sent_at: null }).eq("id", l.id);
    }
  }
}

/** Données propres à certains emails (durée de séance, bilan de la semaine). */
async function extraData(userId: string, kind: EmailKind, today: string) {
  if (kind === "j3") {
    const { data } = await admin.from("plans").select("duree_seance").eq("user_id", userId).maybeSingle();
    return { dureeSeance: data?.duree_seance ?? 15 };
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
    admin.from("weekly_checks").select("week, tour_taille_cm").eq("user_id", userId).order("week", { ascending: false }).limit(8),
  ]);
  const alimentation = (answers.data?.answers as { alimentation?: unknown } | undefined)?.alimentation;
  return {
    recap: weekRecap({
      weekStart: monday,
      checkins: checkins.data ?? [],
      workouts: workouts.data ?? [],
      meals: meals.data ?? [],
      weekly: weekly.data ?? [],
      plan: { proteines_jour: plan.data?.proteines_jour ?? 90, seances_semaine: plan.data?.seances_semaine ?? 3 },
      alimentation: Array.isArray(alimentation) ? alimentation : [],
    }),
  };
}
