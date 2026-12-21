import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, Check, ChevronDown, Dumbbell, FileHeart, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "../components/Button";
import { Logo } from "../components/Logo";
import { Orbit } from "../components/Orbit";
import { PreviewNotice } from "../components/PreviewNotice";
import { DISCLAIMER, PRICE } from "../config";
import { track } from "../lib/analytics";
import { checkoutContext, sessionId, variant, type Variant } from "../lib/tunnel";
import { PlanPreview } from "./PlanPreview";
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

const PRIX_ANNUEL = Number(String(import.meta.env.VITE_PRIX_ANNUEL ?? "").replace(",", ".")) || 0;
const MENSUEL = 12.99;
const eur = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));

/** Ce que la visiteuse voit pour chaque offre (le prix réel est fixé par le serveur). */
function offerCopy(variant: Variant, formule: "mensuel" | "annuel") {
  if (formule === "annuel") {
    const remise = Math.round((1 - PRIX_ANNUEL / (MENSUEL * 12)) * 100);
    return {
      big: `${eur(PRIX_ANNUEL)} €`,
      unit: "/ an",
      sub: `Soit ${eur(Math.round((PRIX_ANNUEL / 12) * 100) / 100)} € par mois${remise > 0 ? ` · ${remise} % d'économie` : ""}`,
      cta: "Choisir l'année",
      small: `Prélèvement de ${eur(PRIX_ANNUEL)} € aujourd'hui, puis chaque année.`,
      bar: { price: `${eur(PRIX_ANNUEL)} €`, unit: "/ an" },
    };
  }
  if (variant === "B") {
    return {
      big: "1 €",
      unit: "pour 7 jours",
      sub: "Puis 12,99 € / mois · Sans engagement · Résiliable en 1 clic",
      cta: "Commencer l'essai à 1 €",
      small: "1 € aujourd'hui. Si vous ne résiliez pas avant la fin des 7 jours, 12,99 € par mois ensuite.",
      bar: { price: "1 €", unit: "7 jours" },
    };
  }
  if (TRIAL_DAYS > 0) {
    return {
      big: `${PRICE.amount} €`,
      unit: "/ mois",
      sub: `${TRIAL_DAYS} jours d'essai gratuit · Sans engagement`,
      cta: "Essayer gratuitement",
      small: `0 € aujourd'hui, puis ${PRICE.amount} € par mois à partir du ${TRIAL_DAYS + 1}e jour.`,
      bar: { price: `${PRICE.amount} €`, unit: "/ mois" },
    };
  }
  return {
    big: `${PRICE.amount} €`,
    unit: "/ mois",
    sub: `Soit ${(MENSUEL / 30).toFixed(2).replace(".", ",")} € par jour · Sans engagement · Résiliable en 1 clic`,
    cta: "Débloquer mon plan",
    small: `Prélèvement de ${PRICE.amount} € aujourd'hui, puis chaque mois.`,
    bar: { price: `${PRICE.amount} €`, unit: "/ mois" },
  };
}

/** « Pas encore décidée ? » : un seul email de rappel, seulement avec son accord. */
function LeadCapture() {
  const [email, setEmail] = useState("");
  const [accord, setAccord] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) && accord;
  const env = import.meta.env;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setState("busy");
    try {
      if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
        const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/save_lead`, {
          method: "POST",
          headers: { apikey: env.VITE_SUPABASE_ANON_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ p_email: email.trim(), p_session: sessionId() }),
        });
        if (!res.ok) throw new Error(String(res.status));
      }
      track("lead_saved");
      setState("done");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <p className="mt-6 rounded-[20px] bg-surface p-5 text-center text-[16px] font-semibold shadow-soft" role="status">
        C'est noté : vous recevrez un seul email pour retrouver votre plan.
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
      <p className="text-[17px] font-extrabold">Pas encore décidée ?</p>
      <p className="mt-1 text-[15px] text-muted">Recevez un email pour retrouver votre plan plus tard. Un seul, sans engagement.</p>
      <label className="mt-3 block">
        <span className="sr-only">Votre email</span>
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@exemple.fr"
          className="h-14 w-full rounded-[16px] border-2 border-line bg-cream px-4 text-[17px] outline-none focus:border-cta"
        />
      </label>
      <label className="mt-3 flex cursor-pointer gap-3 text-[14px] leading-snug">
        <input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#D81B7F]" />
        <span>
          J'accepte de recevoir un email de HORMYX au sujet de mon plan. Désinscription en 1 clic.{" "}
          <Link to="/legal/confidentialite" target="_blank" className="font-semibold underline">
            Confidentialité
          </Link>
        </span>
      </label>
      <Button block variant="outline" className="mt-4" disabled={!valid || state === "busy"}>
        {state === "busy" ? "Envoi…" : "M'envoyer un rappel"}
      </Button>
      {state === "error" && (
        <p className="mt-2 text-center text-[14px] font-semibold text-[#b3261e]" role="alert">
          Enregistrement impossible pour le moment. Réessayez plus tard.
        </p>
      )}
    </form>
  );
}

export default function Paywall({ data, prenom, onUnlocked }: { data: MyPlan | null; prenom: string; onUnlocked?: () => Promise<void> }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [variantId] = useState<Variant>(() => variant());
  const [formule, setFormule] = useState<"mensuel" | "annuel">("mensuel");
  const copy = offerCopy(variantId, formule);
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
    track("checkout_start", { variant: variantId, formule });
    if (!backendReady) {
      // Mode aperçu : pas de Stripe configuré, on simule le paiement pour tester le tunnel.
      setPreviewUnlocked(true);
      await onUnlocked?.();
      navigate("/plan?debloque=1", { replace: true });
      return;
    }
    setLoading(true);
    try {
      const res = await callFunction<{ url?: string; alreadySubscribed?: boolean; variant?: string; formule?: string }>("create-checkout-session", {
        renonciation: true,
        variant: variantId,
        formule,
        tunnel: checkoutContext(),
      });
      if (res.alreadySubscribed) navigate("/app", { replace: true });
      else if (
        res.url &&
        // Ancienne fonction serveur (pas de réponse sur l'offre) : seule l'offre de base est sûre.
        (res.variant ? res.variant !== variantId || res.formule !== formule : variantId !== "A" || formule !== "mensuel")
      ) {
        // Le serveur n'applique pas l'offre affichée (réglages différents) : on ne part pas vers un autre prix.
        setError("Cette offre n'est pas disponible pour le moment.");
        setErrorCode(`offre_non_active_${variantId}_${formule}`);
        setLoading(false);
      } else if (res.url) window.location.assign(res.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Paiement momentanément indisponible");
      setErrorCode(e instanceof FunctionError ? e.code : "");
      setLoading(false);
    }
  };

  const benefits = [
    { icon: Dumbbell, t: "Une séance guidée chaque jour", d: `${data?.plan.dureeSeance ?? 15} min à la maison, la difficulté suit vos progrès` },
    { icon: Camera, t: "Scanner d'assiette", d: "Vos protéines en une photo" },
    { icon: FileHeart, t: "Journal + rapport médecin", d: "Comprendre vos symptômes, en parler mieux" },
    { icon: Sparkles, t: "Coach disponible tous les jours", d: "Vos questions, des réponses à partir de votre plan" },
  ];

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

        {data ? (
          <>
            <Recap a={data.answers} />
            <PlanPreview data={data} />
          </>
        ) : (
          <LockedVerdict duree={15} />
        )}

        <section className="mt-7">
          <h2 className="text-[20px] font-extrabold">Avec l'app, chaque jour</h2>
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

        <section ref={payRef} id="paiement" className="mt-7 scroll-mt-6 rounded-[24px] border-2 border-cta bg-surface p-5">
          {PRIX_ANNUEL > 0 && (
            <div role="radiogroup" aria-label="Formule" className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-cream p-1">
              {(["mensuel", "annuel"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={formule === f}
                  onClick={() => setFormule(f)}
                  className={`min-h-12 rounded-full text-[15px] font-bold transition-colors ${formule === f ? "bg-surface text-ink shadow-soft" : "text-muted"}`}
                >
                  {f === "mensuel" ? "Mensuel" : "Annuel"}
                </button>
              ))}
            </div>
          )}
          <p className="flex items-baseline gap-2">
            <span className="text-[42px] font-extrabold leading-none">{copy.big}</span>
            <span className="text-[17px] font-semibold text-muted">{copy.unit}</span>
          </p>
          <p className="mt-1.5 text-[15px] font-semibold">{copy.sub}</p>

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
              Je demande l'accès immédiat à mon programme et je reconnais perdre mon droit de rétractation de 14 jours
              dès cet accès.
            </span>
          </label>
          {needConsent && !renonciation && (
            <p className="mt-2 text-[14px] font-semibold text-[#b3261e]" role="alert">
              Cochez cette case pour accéder immédiatement à votre plan.
            </p>
          )}

          <Button block arrow className="mt-5 h-16 text-[18px]" onClick={pay} disabled={loading}>
            {loading ? "Ouverture du paiement…" : copy.cta}
          </Button>
          <p className="mt-3 text-center text-[13px] leading-snug text-muted">
            {copy.small} Résiliez quand vous voulez depuis votre profil. En continuant, vous acceptez les{" "}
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

        <LeadCapture />

        <div className="mt-6 space-y-2">
          {[
            { q: "Puis-je résilier facilement ?", a: "Oui, en 1 clic depuis votre profil, sans justification. Vous gardez l'accès jusqu'à la fin de la période payée." },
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
            <p className="text-[18px] font-extrabold leading-none">{copy.bar.price}</p>
            <p className="text-[12px] font-semibold text-muted">{copy.bar.unit}</p>
          </div>
          <button
            type="button"
            tabIndex={payVisible ? -1 : 0}
            onClick={() => payRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="bg-cta-gradient flex h-13 min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[16px] font-bold text-white shadow-[0_8px_22px_-10px_rgb(238_15_140/.6)]"
          >
            {copy.cta} <ArrowRight size={18} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
