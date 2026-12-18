import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, CreditCard, Dumbbell, HeartPulse, LogOut } from "lucide-react";
import { Logo } from "../components/Logo";
import { ProteinRing } from "../components/ProteinRing";
import { PreviewNotice } from "../components/PreviewNotice";
import { DISCLAIMER } from "../config";
import { backendReady, loadMyPlan, setPreviewUnlocked, type MyPlan } from "../lib/access";
import { callFunction, supabase } from "../lib/supabase";

/**
 * Espace abonnée (étape 2 : accès débloqué, gestion de l'abonnement).
 * L'écran « Aujourd'hui » complet, les séances et le check-in arrivent à l'étape 3.
 */
export default function AppHome() {
  const navigate = useNavigate();
  const [data, setData] = useState<MyPlan | null>(null);
  const [portalError, setPortalError] = useState("");

  useEffect(() => {
    void loadMyPlan().then(setData);
  }, []);

  const openPortal = async () => {
    setPortalError("");
    if (!backendReady) {
      setPortalError("Aperçu : le portail Stripe sera disponible une fois Stripe configuré.");
      return;
    }
    try {
      const { url } = await callFunction<{ url: string }>("create-portal-session", {});
      window.location.assign(url);
    } catch (e) {
      setPortalError(e instanceof Error ? e.message : "Portail indisponible");
    }
  };

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    else setPreviewUnlocked(false);
    navigate("/", { replace: true });
  };

  const cards = [
    { icon: Camera, t: "Scanner mon repas", s: "Photo de votre assiette" },
    { icon: Dumbbell, t: "Ma séance", s: data ? `${data.plan.dureeSeance} min` : "" },
    { icon: HeartPulse, t: "Mon check-in", s: "10 secondes" },
  ];

  return (
    <div className="min-h-dvh bg-cream">
      <header className="mx-auto flex h-16 max-w-md items-center justify-between px-5">
        <Logo size={30} to="/app" />
        <button type="button" onClick={signOut} className="grid size-12 place-items-center rounded-full hover:bg-blush" aria-label="Se déconnecter">
          <LogOut size={21} />
        </button>
      </header>
      <main className="mx-auto max-w-md px-5 pb-12">
        <h1 className="mt-2 text-[30px] font-extrabold">Bonjour {data?.answers.prenom ?? ""}</h1>
        {data && (
          <section className="mt-5 flex items-center gap-5 rounded-[20px] bg-surface p-5 shadow-soft">
            <ProteinRing value={0} max={data.plan.proteinesJour} size={104}>
              <span className="text-[24px] font-extrabold leading-none">0</span>
              <span className="text-[12px] font-semibold text-muted">/ {data.plan.proteinesJour} g</span>
            </ProteinRing>
            <div>
              <p className="text-[17px] font-bold">Protéines du jour</p>
              <p className="mt-0.5 text-[15px] text-muted">Environ {data.plan.proteinesRepas} g à chaque repas</p>
            </div>
          </section>
        )}
        <div className="mt-4 space-y-3">
          {cards.map((c) => (
            <div key={c.t} className="flex min-h-[72px] items-center gap-4 rounded-[20px] bg-surface p-4 shadow-soft">
              <span className="grid size-11 place-items-center rounded-full bg-blush text-cta">
                <c.icon size={21} />
              </span>
              <div className="flex-1">
                <p className="text-[17px] font-bold">{c.t}</p>
                <p className="text-[14px] text-muted">{c.s}</p>
              </div>
              <span className="rounded-full bg-peach px-2.5 py-1 text-[12px] font-bold text-[#8d4a12]">Bientôt</span>
            </div>
          ))}
        </div>
        <div className="mt-5">
          <PreviewNotice>Votre accès est actif. L'écran Aujourd'hui, les séances et le check-in arrivent à la prochaine étape.</PreviewNotice>
        </div>
        <button
          type="button"
          onClick={openPortal}
          className="mt-6 flex min-h-14 w-full items-center gap-3 rounded-[18px] bg-surface px-5 text-[16px] font-semibold shadow-soft"
        >
          <CreditCard size={20} className="text-cta" /> Gérer mon abonnement
        </button>
        {portalError && <p className="mt-2 text-[15px] font-semibold text-[#b3261e]">{portalError}</p>}
        <p className="mt-8 text-center text-[13px] text-muted">{DISCLAIMER}</p>
      </main>
    </div>
  );
}
