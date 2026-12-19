import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Loading } from "../components/Loading";
import { loadMyPlan, useAccess, type MyPlan } from "../lib/access";
import { supabase } from "../lib/supabase";
import Paywall from "./Paywall";
import PlanReveal from "./PlanReveal";

/**
 * /plan : fin du questionnaire.
 * - abonnée : verdict et plan complets ;
 * - sinon : écran de paiement avec le verdict verrouillé.
 */
export default function PlanGate() {
  const access = useAccess();
  const [params] = useSearchParams();
  const [data, setData] = useState<MyPlan | null | undefined>(undefined);
  const [prenom, setPrenom] = useState("");

  useEffect(() => {
    if (access.loading) return;
    let alive = true;
    void (async () => {
      const d = await loadMyPlan();
      let p = d?.answers.prenom ?? "";
      if (!p && supabase && access.session) {
        const { data: prof } = await supabase.from("profiles").select("prenom").maybeSingle();
        p = prof?.prenom ?? "";
      }
      if (alive) {
        setData(d);
        setPrenom(p);
      }
    })();
    return () => {
      alive = false;
    };
  }, [access.loading, access.session]);

  if (access.loading || data === undefined) return <Loading />;
  // Abonnement en pause : pas de second abonnement, on propose la reprise dans l'app.
  if (access.paused) return <Navigate to="/app" replace />;
  if (access.subscriber) {
    if (!data) return <Navigate to="/bilan" replace />;
    return <PlanReveal data={data} justUnlocked={params.has("debloque")} />;
  }
  // Ni bilan ni compte : on commence par le bilan.
  if (!data && !access.session) return <Navigate to="/bilan" replace />;
  return <Paywall data={data} prenom={prenom} onUnlocked={access.refresh} />;
}
