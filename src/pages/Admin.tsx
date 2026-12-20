import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, KeyRound, RefreshCw } from "lucide-react";
import { Button } from "../components/Button";
import { Loading } from "../components/Loading";
import { Logo } from "../components/Logo";
import { supabase } from "../lib/supabase";
import { STEPS } from "../onboarding/steps";

/** Libellés courts des étapes du bilan, dans l'ordre réel du questionnaire. */
const STEP_LABELS: Record<string, string> = {
  age: "Âge (si pas choisi sur l'accueil)",
  objectif: "Objectif",
  activite: "Activité physique",
  temps: "Temps par jour",
  alimentation: "Alimentation",
  consentement: "Consentement santé",
  regles: "Cycle",
  gene: "Ce qui gêne",
  info_volonte: "Écran « pas votre volonté »",
  sommeil: "Sommeil",
  grignotage: "Fringales",
  mensurations: "Taille et poids",
  prenom: "Prénom",
  projection: "Projection",
};

/**
 * /admin : tableau de bord protégé (table public.admins + fonction admin_stats côté serveur).
 * Visites et entonnoir : compteurs anonymes agrégés par jour, sans cookie ni identifiant.
 */

interface Stats {
  depuis: string;
  entonnoir: Partial<Record<string, number>>;
  par_jour: Array<{ jour: string; visites: number | null; achats: number | null }>;
  abonnees_actives: number;
  en_essai: number;
  en_pause: number;
  resiliation_programmee: number;
  resiliees_periode: number;
  nouvelles_periode: number;
  comptes: number;
}

const PRIX = 12.99;
const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10} %`.replace(".", ",") : "–");
const jour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[18px] bg-surface p-4 shadow-soft">
      <p className="text-[14px] font-semibold text-muted">{label}</p>
      <p className="mt-1 text-[26px] font-extrabold leading-tight">{value}</p>
      {hint && <p className="mt-1 text-[13px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

function CopyField({ label, value, note }: { label: string; value: string; note: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className="text-[15px] font-bold">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-[12px] bg-cream p-3 text-[13px]">{value}</code>
        <button
          type="button"
          aria-label={`Copier : ${label}`}
          onClick={() => void navigator.clipboard.writeText(value).then(() => setCopied(true))}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-blush text-cta"
        >
          {copied ? <Check size={20} /> : <Copy size={20} />}
        </button>
      </div>
      <p className="mt-1 text-[14px] text-muted">{note}</p>
    </div>
  );
}

function VapidGenerator() {
  const configured = Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY);
  const [open, setOpen] = useState(!configured);
  const [keys, setKeys] = useState<{ publicKey: string; privateKey: string } | null>(null);

  const generate = async () => {
    const { generateVapidKeys } = await import("../../supabase/functions/_shared/webpush");
    setKeys(await generateVapidKeys());
  };

  return (
    <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
      <h2 className="flex items-center gap-2 text-[19px] font-extrabold">
        <KeyRound size={20} className="text-cta" aria-hidden="true" /> Clés des notifications (VAPID)
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        {configured
          ? "Les notifications sont configurées sur ce site. Ne générez de nouvelles clés que si les anciennes sont perdues : les téléphones déjà abonnés devront réactiver les notifications."
          : "À faire une seule fois : générez une paire de clés, puis copiez-les aux bons endroits. La clé privée ne s'affiche qu'ici, gardez-la secrète."}
      </p>
      {!open ? (
        <Button variant="outline" className="mt-4" onClick={() => setOpen(true)}>
          Afficher le générateur
        </Button>
      ) : !keys ? (
        <Button variant="soft" className="mt-4" onClick={generate}>
          Générer les clés
        </Button>
      ) : (
        <div className="mt-4 space-y-4">
          <CopyField
            label="Clé publique"
            value={keys.publicKey}
            note="À coller deux fois : dans Vercel (VITE_VAPID_PUBLIC_KEY) et dans les secrets Supabase (VAPID_PUBLIC_KEY)."
          />
          <CopyField
            label="Clé privée (secrète)"
            value={keys.privateKey}
            note="Uniquement dans les secrets Supabase (VAPID_PRIVATE_KEY). Jamais dans Vercel, jamais dans une variable VITE_."
          />
        </div>
      )}
    </section>
  );
}

export default function Admin() {
  const [days, setDays] = useState(30);
  const [state, setState] = useState<"loading" | "login" | "denied" | "error" | "ok">("loading");
  const [stats, setStats] = useState<Stats | null>(null);

  const load = useCallback(async (n: number) => {
    if (!supabase) {
      setState("error");
      return;
    }
    setState("loading");
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) {
      setState("login");
      return;
    }
    const { data, error } = await supabase.rpc("admin_stats", { p_days: n });
    if (error) {
      setState(error.code === "42501" ? "denied" : "error");
      return;
    }
    setStats(data as Stats);
    setState("ok");
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const shell = (children: React.ReactNode) => (
    <main className="mx-auto min-h-dvh max-w-3xl bg-cream px-5 pb-12 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-3">
        <Logo size={32} />
        <span className="rounded-full bg-surface px-3 py-1 text-[13px] font-bold text-muted shadow-soft">Admin</span>
      </div>
      {children}
    </main>
  );

  if (state === "loading" && !stats) return <Loading />;
  if (state === "login")
    return shell(
      <div className="mt-10 rounded-[20px] bg-surface p-6 shadow-soft">
        <h1 className="text-[24px] font-extrabold">Connexion nécessaire</h1>
        <p className="mt-2 text-[16px] text-muted">Connectez-vous avec votre compte administratrice, puis revenez sur cette page.</p>
        <Link to="/connexion" className="mt-4 inline-flex min-h-12 items-center font-bold text-cta underline underline-offset-4">
          Me connecter
        </Link>
      </div>,
    );
  if (state === "denied")
    return shell(
      <div className="mt-10 rounded-[20px] bg-surface p-6 shadow-soft">
        <h1 className="text-[24px] font-extrabold">Accès réservé</h1>
        <p className="mt-2 text-[16px] text-muted">Ce compte n'est pas administrateur. L'accès se donne depuis Supabase (table admins).</p>
      </div>,
    );
  if (state === "error" || !stats)
    return shell(
      <div className="mt-10 rounded-[20px] bg-surface p-6 shadow-soft">
        <h1 className="text-[24px] font-extrabold">Statistiques indisponibles</h1>
        <p className="mt-2 text-[16px] text-muted">
          Vérifiez que le fichier SQL de l'étape 7 a bien été exécuté dans Supabase (fonction admin_stats), puis réessayez.
        </p>
        <Button variant="soft" className="mt-4" onClick={() => void load(days)}>
          <RefreshCw size={18} /> Réessayer
        </Button>
        <VapidGenerator />
      </div>,
    );

  const f = stats.entonnoir;
  const n = (k: string) => f[k] ?? 0;
  const payantes = Math.max(0, stats.abonnees_actives - stats.en_essai);
  const rows = [...stats.par_jour].reverse();

  return shell(
    <>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[28px] font-extrabold leading-tight">Tableau de bord</h1>
        <div role="group" aria-label="Période" className="flex rounded-full bg-surface p-1 shadow-soft">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => setDays(d)}
              className={`min-h-11 rounded-full px-4 text-[15px] font-bold ${days === d ? "bg-cta text-white" : "text-muted"}`}
            >
              {d} j
            </button>
          ))}
        </div>
      </div>

      <h2 className="mt-6 text-[15px] font-bold uppercase tracking-[0.1em] text-cta">Abonnements (aujourd'hui)</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile label="Abonnées actives" value={String(stats.abonnees_actives)} hint={stats.en_essai ? `dont ${stats.en_essai} en essai` : undefined} />
        <Tile label="MRR" value={eur(payantes * PRIX)} hint={`${payantes} payante${payantes > 1 ? "s" : ""} × ${eur(PRIX)} TTC`} />
        <Tile label="En pause" value={String(stats.en_pause)} />
        <Tile label="Résiliation programmée" value={String(stats.resiliation_programmee)} hint="accès jusqu'à la fin de la période" />
        <Tile label="Comptes créés" value={String(stats.comptes)} />
      </div>

      <h2 className="mt-6 text-[15px] font-bold uppercase tracking-[0.1em] text-cta">Sur {days} jours</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile label="Visites" value={String(n("landing_view"))} hint="arrivées sur la page d'accueil" />
        <Tile label="Bilan terminé" value={pct(n("onboarding_complete"), n("onboarding_start"))} hint={`${n("onboarding_complete")} sur ${n("onboarding_start")} commencés`} />
        <Tile label="Paiement → achat" value={pct(n("purchase"), n("paywall_view"))} hint={`${n("purchase")} achat${n("purchase") > 1 ? "s" : ""} sur ${n("paywall_view")} écrans de paiement`} />
        <Tile label="Visite → achat" value={pct(n("purchase"), n("landing_view"))} />
        <Tile label="Nouveaux abonnements" value={String(stats.nouvelles_periode)} />
        <Tile label="Résiliations" value={String(stats.resiliees_periode)} hint={n("subscription_paused") ? `${n("subscription_paused")} pause${n("subscription_paused") > 1 ? "s" : ""} choisie${n("subscription_paused") > 1 ? "s" : ""} à la place` : undefined} />
      </div>

      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Entonnoir</h2>
        <table className="mt-3 w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-line text-[13px] text-muted">
              <th className="py-2 font-semibold">Étape</th>
              <th className="py-2 text-right font-semibold">Nombre</th>
              <th className="py-2 text-right font-semibold">vs étape précédente</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["landing_view", "Visite"],
                ["onboarding_start", "Bilan commencé"],
                ["onboarding_complete", "Bilan terminé"],
                ["paywall_view", "Écran de paiement"],
                ["checkout_start", "Paiement lancé"],
                ["purchase", "Achat"],
              ] as const
            ).map(([k, label], i, all) => (
              <tr key={k} className="border-b border-line last:border-0">
                <td className="py-2.5 font-semibold">{label}</td>
                <td className="py-2.5 text-right tabular-nums">{n(k)}</td>
                <td className="py-2.5 text-right tabular-nums text-muted">{i === 0 ? "" : pct(n(k), n(all[i - 1][0]))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Abandon par étape du bilan</h2>
        <p className="mt-1 text-[14px] text-muted">
          Nombre de personnes qui ont <strong>validé</strong> chaque étape. La ligne où le pourcentage chute est la question à simplifier.
          {n("landing_view_inapp") > 0 && ` ${pct(n("landing_view_inapp"), n("landing_view"))} des visites viennent du navigateur Instagram / Facebook.`}
        </p>
        <table className="mt-3 w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-line text-[13px] text-muted">
              <th className="py-2 font-semibold">Étape</th>
              <th className="py-2 text-right font-semibold">Validée</th>
              <th className="py-2 text-right font-semibold">vs étape précédente</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line">
              <td className="py-2.5 font-semibold">Bilan commencé</td>
              <td className="py-2.5 text-right tabular-nums">{n("onboarding_start")}</td>
              <td className="py-2.5 text-right tabular-nums text-muted" />
            </tr>
            {STEPS.filter((st) => st.kind !== "generating").map((st, i, all) => {
              const k = `onboarding_step_${st.id}`;
              // L'âge est souvent sauté (choisi sur l'accueil) : on compare à la dernière étape vraiment comptée.
              const prevKey = i === 0 ? "onboarding_start" : `onboarding_step_${all[i - 1].id}`;
              const prev = st.id === "objectif" ? Math.max(n("onboarding_start"), n("onboarding_step_age")) : n(prevKey);
              return (
                <tr key={st.id} className="border-b border-line last:border-0">
                  <td className="py-2.5 font-semibold">{STEP_LABELS[st.id] ?? st.id}</td>
                  <td className="py-2.5 text-right tabular-nums">{n(k)}</td>
                  <td className="py-2.5 text-right tabular-nums text-muted">{st.id === "age" ? "" : pct(n(k), prev)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Par jour</h2>
        {rows.length === 0 ? (
          <p className="mt-2 text-[15px] text-muted">Pas encore de données sur la période.</p>
        ) : (
          <table className="mt-3 w-full text-left text-[15px]">
            <thead>
              <tr className="border-b border-line text-[13px] text-muted">
                <th className="py-2 font-semibold">Jour</th>
                <th className="py-2 text-right font-semibold">Visites</th>
                <th className="py-2 text-right font-semibold">Achats</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.jour} className="border-b border-line last:border-0">
                  <td className="py-2.5 first-letter:uppercase">{jour(r.jour)}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.visites ?? 0}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.achats ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Compteurs anonymes (aucun cookie, aucun identifiant), une fois par visite et par étape. Les achats et résiliations sont comptés par le serveur à
          réception de Stripe.
        </p>
      </section>

      <VapidGenerator />
    </>,
  );
}
