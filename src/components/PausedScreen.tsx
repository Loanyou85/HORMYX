import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PauseCircle } from "lucide-react";
import { Button } from "./Button";
import { Logo } from "./Logo";
import { DISCLAIMER } from "../config";
import { callFunction, supabase } from "../lib/supabase";

const frDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** Abonnement en pause : rappel de la date de reprise et reprise immédiate possible. */
export default function PausedScreen({ onResumed }: { onResumed: () => Promise<void> }) {
  const navigate = useNavigate();
  const [resumesAt, setResumesAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    callFunction<{ resumesAt: string | null }>("pause-subscription", { action: "status" })
      .then((r) => setResumesAt(r.resumesAt))
      .catch(() => undefined);
  }, []);

  const resume = async () => {
    setBusy(true);
    setError("");
    try {
      await callFunction("pause-subscription", { action: "resume" });
      await onResumed();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reprise impossible pour le moment");
      setBusy(false);
    }
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    navigate("/", { replace: true });
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-cream px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <Logo size={36} />
      <div className="mt-10 rounded-[24px] bg-surface p-6 shadow-soft">
        <PauseCircle size={40} className="text-cta" aria-hidden="true" />
        <h1 className="mt-3 text-[26px] font-extrabold leading-tight">Votre abonnement est en pause</h1>
        <p className="mt-3 text-[16px] leading-relaxed">
          {resumesAt ? `Il reprendra automatiquement le ${frDate(resumesAt)}.` : "Il reprendra automatiquement à la fin de la pause."} Aucun prélèvement d'ici là, et vos
          progrès sont conservés.
        </p>
        <p className="mt-2 text-[16px] leading-relaxed text-muted">Envie de reprendre plus tôt ? Votre programme vous attend.</p>
        {error && <p role="alert" className="mt-4 rounded-2xl bg-blush px-4 py-3 text-[15px] font-semibold text-[#8d1155]">{error}</p>}
        <Button block className="mt-6" disabled={busy} onClick={resume}>
          {busy ? "Reprise…" : "Reprendre maintenant"}
        </Button>
        <Button variant="ghost" block className="mt-2" onClick={signOut}>
          Se déconnecter
        </Button>
      </div>
      <p className="mt-auto pt-8 text-center text-[13px] leading-relaxed text-muted">{DISCLAIMER}</p>
    </main>
  );
}
