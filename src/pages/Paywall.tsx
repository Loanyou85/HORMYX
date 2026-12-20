import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, Check, ChevronDown, Crown, Dumbbell, FileHeart, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "../components/Button";
import { Logo } from "../components/Logo";
import { Orbit } from "../components/Orbit";
import { PreviewNotice } from "../components/PreviewNotice";
import { DISCLAIMER, MAX_INCLUS, OFFRES, type Offre } from "../config";
import { track } from "../lib/analytics";
import { backendReady, setPreviewUnlocked, type MyPlan } from "../lib/access";
import { callFunction, FunctionError } from "../lib/supabase";
import type { Answers } from "../lib/plan";

const TRIAL_DAYS = Number(import.meta.env.VITE_TRIAL_DAYS ?? 0);

const OBJECTIF: Record<string, string> = {
  ventre: "Perdre du ventre",
  poids: "Perdre du poids",
  energie: "Retrouver de l'énergie",
  forte: "Me sentir forte",
};
const GENE: Record<string, string> = {
  ventre: "Ventre",
  kilos: "Kilos en plus",
  fatigue: "Fatigue",
  sommeil: "Sommeil",
  bouffees: "Bouffées de chaleur",
  fringales: "Fringales",
  articulations: "Articulations",
  humeur: "Humeur",
};

/** Ce qu'elle a dit : on le lui renvoie, c'est ce qui rend le plan crédible. */
function Recap({ a }: { a: Answers }) {
  const chips = [
    a.objectif && { k: "Objectif", v: OBJECTIF[a.objectif] },
    a.gene.length > 0 && { k: "À travailler", v: a.gene.map((g) => GENE[g]).join(", ") },
    a.temps && { k: "Temps", v: `${a.temps} min par jour` },
  ].filter(Boolean) as { k: string; v: string }[];
  if (chips.length === 0) return null;
  return (
    <ul className="mt-5 space-y-2">
      {chips.map((c) => (
        <li key={c.k} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-soft">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success/15 text-success">
            <Check size={14} strokeWidth={3} />
          </span>
          <span className="text-[15px]">
            <span className="text-muted">{c.k} : </span>
            <strong className="font-bold">{c.v}</strong>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Verdict verrouillé. Les valeurs réelles ne sont PAS dans la page (texte de
 * remplacement flouté) : impossible de les lire en inspectant le code.
 */
function LockedVerdict({ duree }: { duree: number }) {
  const blur = "select-none blur-[7px]";
  return (
    <section className="relative mt-6 overflow-hidden rounded-[24px] bg-surface p-5 shadow-soft" aria-label="Votre plan, verrouillé">
      <div aria-hidden="true">
        <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-cta">Votre profil</p>
        <p className={`mt-1 text-[24px] font-extrabold ${blur}`}>Profil personnalisé</p>
        <p className={`mt-1 text-[15px] text-muted ${blur}`}>Ce qui explique votre fatigue et votre ventre en ce moment.</p>
        <div className="mt-5 flex items-center gap-4">
          <div className="bg-brand grid size-20 shrink-0 place-items-center rounded-full p-[9px]">
            <div className="grid size-full place-items-center rounded-full bg-surface">
              <span className={`text-[22px] font-extrabold ${blur}`}>00</span>
            </div>
          </div>
          <div>
            <p className="text-[16px] font-bold">Objectif protéines</p>
            <p className={`text-[15px] text-muted ${blur}`}>00 g à chaque repas</p>
          </div>
        </div>
        <p className="mt-5 text-[16px] font-bold">Vos 3 priorités</p>
        <ol className="mt-2 space-y-2.5">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="bg-brand grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white">{i + 1}</span>
              <span className={`h-3.5 flex-1 rounded-full bg-ink/15 ${blur}`} style={{ maxWidth: `${85 - i * 15}%` }} />
            </li>
          ))}
        </ol>
        <p className="mt-5 text-[15px] font-semibold">+ votre programme de séances de {duree} min, au bon niveau</p>
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-surface/35 p-5">
        <div className="w-full max-w-[290px] rounded-[20px] bg-surface/95 px-5 py-5 text-center shadow-[0_16px_40px_-16px_rgb(43_26_46/.35)]">
          <span className="bg-cta-gradient mx-auto grid size-12 place-items-center rounded-full text-white">
            <Lock size={22} />
          </span>
          <p className="mt-3 text-[18px] font-extrabold">Votre verdict est prêt</p>
          <p className="mt-1 text-[15px] leading-snug text-ink/75">Débloquez-le pour découvrir votre profil, votre objectif et vos 3 priorités.</p>
        </div>
      </div>
    </section>
  );
}

export default function Paywall({ data, prenom, onUnlocked }: { data: MyPlan | null; prenom: string; onUnlocked?: () => Promise<void> }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [offre, setOffre] = useState<Offre>(() => {
    if (params.get("offre") === "max") return "max";
    try {
      return localStorage.getItem("hormyx.offre") === "max" ? "max" : "mensuel";
    } catch {
      return "mensuel";
    }
  });
  const o = OFFRES[offre];
  const max = offre === "max";
  const trial = max ? 0 : TRIAL_DAYS;
  const [renonciation, setRenonciation] = useState(false);
  const [needConsent, setNeedConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const consentRef = useRef<HTMLLabelElement>(null);
  const payRef = useRef<HTMLElement>(null);
  const [payVisible, setPayVisible] = useState(false);

  // Barre fixe en bas tant que le bloc de paiement n'est pas à l'écran
  useEffect(() => {
    const el = payRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setPayVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cancelled = params.get("paiement") === "annule";

  useEffect(() => {
    track("paywall_view");
  }, []);

  const pay = async () => {
    if (!renonciation) {
      setNeedConsent(true);
      consentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setError("");
    setErrorCode("");
    track("checkout_start", { offre, value: o.value });
    try {
      localStorage.setItem("hormyx.offre", offre);
    } catch {
      /* sans importance */
    }
    if (!backendReady) {
      // Mode aperçu : pas de Stripe configuré, on simule le paiement pour tester le tunnel.
      setPreviewUnlocked(true);
      await onUnlocked?.();
      navigate("/plan?debloque=1", { replace: true });
      return;
    }
    setLoading(true);
    try {
      const res = await callFunction<{ url?: string; alreadySubscribed?: boolean; offre?: string }>("create-checkout-session", { renonciation: true, offre });
      if (res.alreadySubscribed) navigate("/app", { replace: true });
      else if (res.url && max && res.offre !== "max") {
        // Fonction serveur pas à jour : elle ignorerait le choix Max. On ne part pas vers le mauvais prix.
        setError("L'offre Max n'est pas encore disponible. Réessayez un peu plus tard.");
        setErrorCode("fonction_pas_a_jour_create-checkout-session");
        setLoading(false);
      } else if (res.url) window.location.assign(res.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Paiement momentanément indisponible");
      setErrorCode(e instanceof FunctionError ? e.code : "");
      setLoading(false);
    }
  };

  const benefits = [
    { icon: Sparkles, t: "Votre verdict et votre plan complet", d: "Profil, objectif protéines, 3 priorités" },
    { icon: Camera, t: "Scanner d'assiette", d: "Vos protéines en une photo" },
    { icon: Dumbbell, t: "Séance du jour", d: `${data?.plan.dureeSeance ?? 15} min à la maison, sans matériel` },
    { icon: FileHeart, t: "Journal + rapport médecin", d: "Comprendre vos symptômes, en parler mieux" },
  ];
  const parJour = (12.99 / 30).toFixed(2).replace(".", ",");

  return (
    <div className="relative min-h-dvh overflow-hidden bg-cream">
      <Orbit className="absolute -right-32 -top-10 w-[440px]" opacity={0.22} />
      <header className="relative mx-auto flex h-16 max-w-md items-center px-5">
        <Logo size={30} />
      </header>

      <main className="animate-fade-up relative mx-auto max-w-md px-5 pb-28">
        {cancelled && (
          <p className="mb-4 rounded-2xl bg-surface px-4 py-3 text-[15px] font-medium shadow-soft">
            Paiement annulé, aucun montant n'a été prélevé. Votre plan vous attend toujours.
          </p>
        )}
        <p className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[14px] font-bold text-success shadow-soft">
          <Check size={16} strokeWidth={3} /> Analyse terminée
        </p>
        <h1 className="mt-3 text-[34px] font-extrabold leading-[1.08] tracking-[-0.02em]">
          {prenom ? `${prenom}, votre plan est prêt.` : "Votre plan est prêt."}
        </h1>
        <p className="mt-2 text-[17px] leading-relaxed text-ink/70">Construit à partir de vos réponses, pour votre corps d'aujourd'hui.</p>

        {data && <Recap a={data.answers} />}
        <LockedVerdict duree={data?.plan.dureeSeance ?? 15} />

        <section className="mt-6">
          <h2 className="text-[20px] font-extrabold">Ce que vous débloquez</h2>
          <ul className="mt-4 space-y-3.5">
            {benefits.map((b) => (
              <li key={b.t} className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blush text-cta">
                  <b.icon size={21} />
                </span>
                <div>
                  <p className="text-[16px] font-bold leading-snug">{b.t}</p>
                  <p className="text-[14px] text-muted">{b.d}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-7" aria-labelledby="offres-titre">
          <h2 id="offres-titre" className="text-[20px] font-extrabold">Choisissez votre formule</h2>
          <div role="radiogroup" aria-labelledby="offres-titre" className="mt-3 space-y-3">
            {(["mensuel", "max"] as const).map((id) => {
              const of = OFFRES[id];
              const on = offre === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setOffre(id);
                    setRenonciation(false);
                    setNeedConsent(false);
                  }}
                  className={`flex w-full items-start gap-3 rounded-[20px] border-2 p-4 text-left transition-colors ${on ? "border-cta bg-surface shadow-soft" : "border-line bg-surface/70"}`}
                >
                  <span className={`mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2 ${on ? "border-cta bg-cta text-white" : "border-muted/50"}`}>
                    {on && <Check size={14} strokeWidth={3.5} />}
                  </span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2 text-[17px] font-extrabold">
                      {id === "max" && <Crown size={18} className="text-[#ff8c2e]" />}
                      {of.nom}
                    </span>
                    <span className="mt-0.5 block text-[14px] leading-snug text-muted">
                      {id === "max" ? "Le programme + un coach personnel chez vous, tous les jours" : "Le programme complet dans l'app"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[20px] font-extrabold leading-none">{of.amount} €</span>
                    <span className="text-[13px] font-semibold text-muted">{of.unit}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section ref={payRef} id="paiement" className="mt-5 scroll-mt-6 rounded-[24px] border-2 border-cta bg-surface p-5">
          {trial > 0 && (
            <p className="mb-2 inline-flex rounded-full bg-blush px-3 py-1 text-[13px] font-bold text-cta">{trial} jours d'essai gratuit</p>
          )}
          {max && <p className="mb-1 text-[14px] font-bold uppercase tracking-[0.08em] text-cta">{o.nom}</p>}
          <p className="flex items-baseline gap-2">
            <span className="text-[42px] font-extrabold leading-none">{o.amount} €</span>
            <span className="text-[17px] font-semibold text-muted">{o.unit}</span>
          </p>
          {max ? (
            <ul className="mt-3 space-y-1.5">
              {MAX_INCLUS.map((i) => (
                <li key={i} className="flex items-start gap-2 text-[15px] font-semibold">
                  <Check size={18} className="mt-0.5 shrink-0 text-cta" strokeWidth={2.5} />
                  {i}
                </li>
              ))}
              <li className="text-[14px] text-muted">Sans engagement · Résiliable en 1 clic</li>
            </ul>
          ) : (
            <p className="mt-1.5 text-[15px] font-semibold">Soit {parJour} € par jour · Sans engagement · Résiliable en 1 clic</p>
          )}

          <label
            ref={consentRef}
            className={`mt-5 flex cursor-pointer gap-3 rounded-2xl p-3 text-[14px] leading-snug transition-colors ${needConsent && !renonciation ? "bg-blush ring-2 ring-cta" : "bg-cream"}`}
          >
            <input
              type="checkbox"
              checked={renonciation}
              onChange={(e) => {
                setRenonciation(e.target.checked);
                setNeedConsent(false);
              }}
              className="mt-0.5 size-5 shrink-0 accent-[#D81B7F]"
            />
            <span>
              {max
                ? "Je demande que mon accompagnement commence avant la fin du délai de rétractation de 14 jours. Si je me rétracte, je paierai les journées déjà effectuées."
                : "Je demande l'accès immédiat à mon programme et je reconnais perdre mon droit de rétractation de 14 jours dès cet accès."}
            </span>
          </label>
          {needConsent && !renonciation && (
            <p className="mt-2 text-[14px] font-semibold text-[#b3261e]" role="alert">
              {max ? "Cochez cette case pour démarrer votre accompagnement." : "Cochez cette case pour accéder immédiatement à votre plan."}
            </p>
          )}

          <Button block arrow className="mt-5 h-16 text-[18px]" onClick={pay} disabled={loading}>
            {loading ? "Ouverture du paiement…" : max ? "Choisir HORMYX Max" : trial > 0 ? "Essayer gratuitement" : "Débloquer mon plan"}
          </Button>
          <p className="mt-3 text-center text-[13px] leading-snug text-muted">
            {trial > 0
              ? `0 € aujourd'hui, puis ${o.amount} € par mois à partir du ${trial + 1}e jour.`
              : `Prélèvement de ${o.amount} € aujourd'hui, puis ${o.rythme}.`}{" "}
            {max && "Nous vous contactons après le paiement pour organiser la venue de votre coach. "}
            Résiliez quand vous voulez depuis votre profil. En continuant, vous acceptez les{" "}
            <Link to="/legal/cgv" target="_blank" className="font-semibold underline">
              CGV
            </Link>
            .
          </p>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-muted">
            <ShieldCheck size={15} /> Paiement sécurisé par Stripe · Carte, Apple Pay, Google Pay
          </p>
          {error && (
            <p className="mt-3 text-center text-[15px] font-semibold text-[#b3261e]" role="alert">
              {error}
              {errorCode && <span className="mt-1 block text-[13px] font-medium text-muted">Code : {errorCode}</span>}
            </p>
          )}
          {!backendReady && (
            <div className="mt-4">
              <PreviewNotice>Aperçu : Stripe n'est pas encore configuré. Le bouton simule le paiement pour tester la suite du tunnel.</PreviewNotice>
            </div>
          )}
        </section>

        <div className="mt-6 space-y-2">
          {[
            { q: "Puis-je résilier facilement ?", a: "Oui, en 1 clic depuis votre profil, sans justification. Vous gardez l'accès jusqu'à la fin du mois payé." },
            { q: "Et si je n'ai jamais fait de sport ?", a: "Votre programme démarre à votre niveau et progresse seulement si vous faites vos séances." },
            { q: "Est-ce un avis médical ?", a: "Non. HORMYX est un programme de bien-être qui ne remplace pas votre médecin." },
          ].map((f) => (
            <details key={f.q} className="group rounded-2xl bg-surface px-4">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold">
                {f.q}
                <ChevronDown size={18} className="shrink-0 text-cta transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-4 text-[15px] text-muted">{f.a}</p>
            </details>
          ))}
        </div>

        <div className="mt-6 text-center">
          <Link to="/connexion" className="inline-flex min-h-12 items-center text-[15px] font-semibold text-muted underline">
            Déjà abonnée ? Restaurer mon accès
          </Link>
        </div>
        <p className="mt-3 text-center text-[13px] text-muted">{DISCLAIMER}</p>
      </main>

      <div
        className={`fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md transition-transform duration-300 ${payVisible ? "translate-y-full" : "translate-y-0"}`}
        aria-hidden={payVisible}
      >
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="shrink-0">
            <p className="text-[18px] font-extrabold leading-none">{o.amount} €</p>
            <p className="text-[12px] font-semibold text-muted">{o.unit}</p>
          </div>
          <button
            type="button"
            tabIndex={payVisible ? -1 : 0}
            onClick={() => payRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="bg-cta-gradient flex h-13 min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[16px] font-bold text-white shadow-[0_8px_22px_-10px_rgb(238_15_140/.6)]"
          >
            {max ? "Choisir HORMYX Max" : trial > 0 ? "Essayer gratuitement" : "Débloquer mon plan"} <ArrowRight size={18} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
