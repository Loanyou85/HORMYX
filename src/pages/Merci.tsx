import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import { ButtonLink } from "../components/Button";
import { Loading } from "../components/Loading";
import { track } from "../lib/analytics";
import { syncLocalPlan } from "../lib/access";
import { callFunction, supabase } from "../lib/supabase";

type Claim =
  | { status: "ok"; created: boolean; active: boolean; tokenHash: string; value: number; currency: string }
  | { status: "pending" }
  | { status: "already_claimed"; email: string };

/**
 * Retour de Stripe Checkout. Vérifie le paiement, ouvre la session (compte
 * créé avec l'email du paiement), enregistre le bilan, puis révèle le plan.
 */
export default function Merci() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") ?? "";
  const [state, setState] = useState<"loading" | "slow" | "claimed" | "error">("loading");
  const [maskedEmail, setMaskedEmail] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!supabase || !sessionId) {
      navigate("/plan", { replace: true });
      return;
    }
    void (async () => {
      for (let attempt = 0; attempt < 20; attempt++) {
        try {
          const res = await callFunction<Claim>("claim-checkout", { sessionId });
          if (res.status === "ok") {
            const { error } = await supabase!.auth.verifyOtp({ token_hash: res.tokenHash, type: "magiclink" });
            if (error) throw error;
            const key = `hormyx.purchase.${sessionId}`;
            if (!localStorage.getItem(key)) {
              localStorage.setItem(key, "1");
              if (res.created) track("account_created");
              track("purchase", { value: res.value, currency: res.currency, event_id: `purchase_${sessionId}` });
            }
            await syncLocalPlan().catch(() => null);
            navigate("/plan?debloque=1", { replace: true });
            return;
          }
          if (res.status === "already_claimed") {
            const { data } = await supabase!.auth.getSession();
            if (data.session) {
              navigate("/plan", { replace: true });
              return;
            }
            setMaskedEmail(res.email);
            setState("claimed");
            return;
          }
        } catch {
          /* on réessaie : le paiement peut mettre quelques secondes à être confirmé */
        }
        if (attempt === 4) setState("slow");
        await new Promise((r) => setTimeout(r, 2000));
      }
      setState("error");
    })();
  }, [navigate, sessionId]);

  if (state === "loading") return <Loading label="Paiement reçu, nous débloquons votre plan…" />;
  if (state === "slow") return <Loading label="Votre banque confirme le paiement, encore quelques secondes…" />;

  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5">
      <div className="w-full max-w-md rounded-[24px] bg-surface p-6 text-center shadow-soft">
        <CircleAlert size={36} className="mx-auto text-cta" />
        {state === "claimed" ? (
          <>
            <h1 className="mt-3 text-[24px] font-extrabold">Votre accès est actif</h1>
            <p className="mt-2 text-[16px] text-muted">
              Connectez-vous avec l'adresse utilisée pour le paiement ({maskedEmail}) pour retrouver votre plan.
            </p>
            <ButtonLink to="/connexion" block arrow className="mt-6">
              Me connecter
            </ButtonLink>
          </>
        ) : (
          <>
            <h1 className="mt-3 text-[24px] font-extrabold">Confirmation en cours</h1>
            <p className="mt-2 text-[16px] text-muted">
              Votre paiement est peut-être encore en cours de validation. Si vous avez été prélevée, votre accès sera actif
              d'ici quelques minutes : connectez-vous avec l'email utilisé pour le paiement.
            </p>
            <ButtonLink to="/connexion" block arrow className="mt-6">
              Me connecter
            </ButtonLink>
            <Link to="/legal/contact" className="mt-3 inline-flex min-h-12 items-center text-[15px] font-semibold text-muted underline">
              Contacter le support
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
