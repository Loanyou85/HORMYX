import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera, ChevronLeft, Dumbbell, FileHeart } from "lucide-react";
import { Button } from "../components/Button";
import { Orbit } from "../components/Orbit";
import { PreviewNotice } from "../components/PreviewNotice";
import { DISCLAIMER, PRICE } from "../config";
import { track } from "../lib/analytics";
import { computePlan } from "../lib/plan";
import { loadAdjustments, loadOnboarding } from "../lib/storage";

export default function Paywall() {
  const navigate = useNavigate();
  const { answers, completed } = loadOnboarding();
  const plan = completed && answers.tailleCm && answers.poidsKg ? computePlan(answers, loadAdjustments()) : null;
  const [cgv, setCgv] = useState(false);
  const [renonciation, setRenonciation] = useState(false);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    track("paywall_view");
  }, []);

  const benefits = [
    { icon: Camera, t: "Scanner d'assiette", d: "Vos protéines en une photo" },
    { icon: Dumbbell, t: "Séance du jour", d: `${plan?.dureeSeance ?? 15} min à la maison, sans matériel` },
    { icon: FileHeart, t: "Journal + rapport médecin", d: "Comprendre vos symptômes, en parler mieux" },
  ];

  const checkout = () => {
    if (!cgv || !renonciation) return;
    track("checkout_start");
    // Étape 2 : appel de l'Edge Function `create-checkout-session` puis redirection Stripe Checkout.
    setNotice(true);
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-bg">
      <Orbit className="absolute -right-32 -top-10 w-[440px]" opacity={0.2} />
      <header className="relative mx-auto flex h-16 max-w-md items-center px-4">
        <button type="button" onClick={() => navigate(-1)} className="grid size-12 place-items-center rounded-full hover:bg-blush" aria-label="Retour">
          <ChevronLeft size={26} />
        </button>
      </header>

      <main className="animate-fade-up relative mx-auto max-w-md px-5 pb-12">
        {plan && (
          <span className="inline-flex rounded-full bg-blush px-3.5 py-1.5 text-[14px] font-bold text-cta">Profil : {plan.profil.nom}</span>
        )}
        <h1 className="mt-3 text-[32px] font-extrabold leading-tight">
          Votre plan est prêt{answers.prenom ? `, ${answers.prenom}` : ""}.
        </h1>

        <ul className="mt-7 space-y-4">
          {benefits.map((b) => (
            <li key={b.t} className="flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blush text-cta">
                <b.icon size={23} />
              </span>
              <div>
                <p className="text-[17px] font-bold">{b.t}</p>
                <p className="text-[15px] text-muted">{b.d}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-8 rounded-[20px] border-2 border-cta bg-surface p-5">
          <p className="flex items-baseline gap-2">
            <span className="text-[40px] font-extrabold leading-none">{PRICE.amount} €</span>
            <span className="text-[17px] font-semibold text-muted">/ mois</span>
          </p>
          <p className="mt-1.5 text-[15px] font-semibold text-ink">Sans engagement · Résiliable en 1 clic</p>
        </div>

        <div className="mt-5 space-y-3">
          <label className="flex cursor-pointer gap-3 text-[15px] leading-snug">
            <input type="checkbox" checked={cgv} onChange={(e) => setCgv(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#D81B7F]" />
            <span>
              J'ai lu et j'accepte les{" "}
              <Link to="/legal/cgv" target="_blank" className="font-semibold text-cta underline">
                conditions générales de vente
              </Link>
              .
            </span>
          </label>
          <label className="flex cursor-pointer gap-3 text-[15px] leading-snug">
            <input
              type="checkbox"
              checked={renonciation}
              onChange={(e) => setRenonciation(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[#D81B7F]"
            />
            <span>
              Je demande l'accès immédiat au programme et je reconnais perdre mon droit de rétractation de 14 jours dès
              cet accès.
            </span>
          </label>
        </div>

        <Button block arrow className="mt-6" onClick={checkout} disabled={!cgv || !renonciation}>
          Commencer maintenant
        </Button>
        <p className="mt-3 text-center text-[14px] leading-snug text-muted">
          Prélèvement de {PRICE.amount} € aujourd'hui, puis chaque mois. Résiliez quand vous voulez depuis votre profil.{" "}
          <Link to="/legal/cgv" className="font-semibold underline">
            CGV
          </Link>
        </p>

        {notice && (
          <div className="mt-5">
            <PreviewNotice>
              Aperçu : le paiement Stripe (carte, Apple Pay, Google Pay) sera branché à l'étape 2. Aucun prélèvement n'a été
              effectué.
            </PreviewNotice>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link to="/connexion" className="inline-flex min-h-12 items-center text-[15px] font-semibold text-muted underline">
            Restaurer mon accès
          </Link>
        </div>
        <p className="mt-4 text-center text-[13px] text-muted">{DISCLAIMER}</p>
      </main>
    </div>
  );
}
