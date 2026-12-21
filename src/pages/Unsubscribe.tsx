import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MailX } from "lucide-react";
import { Button, ButtonLink } from "../components/Button";
import { Logo } from "../components/Logo";
import { DISCLAIMER } from "../config";
import { callFunction } from "../lib/supabase";

/**
 * /desabonnement?u=…&t=… : lien en bas des emails d'accompagnement.
 * Confirmation par un bouton (les antivirus de messagerie ouvrent parfois les liens tout seuls).
 */
export default function Unsubscribe() {
  const [params] = useSearchParams();
  const u = params.get("u") ?? "";
  const t = params.get("t") ?? "";
  const lead = params.get("lead") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const confirm = async () => {
    setState("busy");
    try {
      await callFunction("email-preferences", lead ? { lead } : { u, t });
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Désabonnement impossible");
      setState("error");
    }
  };

  const valid = Boolean(lead || (u && t));
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-cream px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <Logo size={36} />
      <div className="mt-10 rounded-[24px] bg-surface p-6 shadow-soft">
        <MailX size={40} className="text-cta" aria-hidden="true" />
        {state === "done" ? (
          <>
            <h1 className="mt-3 text-[26px] font-extrabold leading-tight">C'est fait</h1>
            <p className="mt-3 text-[16px] leading-relaxed">
              {lead
                ? "Vous ne recevrez plus d'emails de HORMYX."
                : "Vous ne recevrez plus les emails d'accompagnement. Votre rappel quotidien, si vous l'avez choisi, se règle dans votre profil."}
            </p>
            <ButtonLink to="/app/profil" variant="soft" block className="mt-6">
              Ouvrir mon profil
            </ButtonLink>
          </>
        ) : (
          <>
            <h1 className="mt-3 text-[26px] font-extrabold leading-tight">{lead ? "Ne plus recevoir d'emails de HORMYX ?" : "Ne plus recevoir nos emails d'accompagnement ?"}</h1>
            <p className="mt-3 text-[16px] leading-relaxed">
              Conseils des premiers jours, relances et bilan du dimanche. Les emails liés à votre compte et à votre abonnement continueront d'arriver.
            </p>
            {!valid && (
              <p role="alert" className="mt-4 rounded-2xl bg-blush px-4 py-3 text-[15px] font-semibold text-[#8d1155]">
                Ce lien est incomplet. Vous pouvez aussi couper ces emails depuis votre profil.
              </p>
            )}
            {state === "error" && (
              <p role="alert" className="mt-4 rounded-2xl bg-blush px-4 py-3 text-[15px] font-semibold text-[#8d1155]">
                {error} Vous pouvez aussi couper ces emails depuis votre profil.
              </p>
            )}
            <Button block className="mt-6" disabled={!valid || state === "busy"} onClick={confirm}>
              {state === "busy" ? "Un instant…" : "Me désabonner"}
            </Button>
            <ButtonLink to="/app/profil" variant="ghost" block className="mt-2">
              Gérer depuis mon profil
            </ButtonLink>
          </>
        )}
      </div>
      <p className="mt-auto pt-8 text-center text-[13px] leading-relaxed text-muted">{DISCLAIMER}</p>
    </main>
  );
}
