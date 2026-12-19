import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loading } from "../components/Loading";
import { destinationAfterLogin } from "../lib/postLogin";
import { supabase } from "../lib/supabase";

/** Retour du lien email ou de Google / Apple (supabase-js lit la session dans l'URL). */
export default function AuthCallback() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const hasError =
      new URLSearchParams(window.location.search).has("error") || new URLSearchParams(window.location.hash.slice(1)).has("error");
    if (!supabase || hasError) {
      setFailed(true);
      return;
    }
    void (async () => {
      // getSession attend la fin de l'échange du code présent dans l'URL.
      const { data } = await supabase!.auth.getSession();
      if (!data.session) {
        setFailed(true);
        return;
      }
      navigate(await destinationAfterLogin(), { replace: true });
    })();
  }, [navigate]);

  if (!failed) return <Loading label="Connexion…" />;
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 text-center">
      <div className="max-w-sm">
        <h1 className="text-[24px] font-extrabold">Ce lien a expiré</h1>
        <p className="mt-2 text-[16px] text-muted">
          Les liens de connexion sont valables peu de temps et une seule fois. Demandez-en un nouveau : il arrive en quelques secondes.
        </p>
        <Link to="/connexion" className="mt-6 inline-flex h-14 items-center rounded-full bg-cta px-7 font-bold text-white">
          Recevoir un nouveau lien
        </Link>
      </div>
    </div>
  );
}
