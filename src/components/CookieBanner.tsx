import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getConsent, setConsent } from "../lib/consent";

/**
 * Bandeau cookies CNIL : « Tout refuser » a le même poids visuel que « Tout accepter ».
 * Volontairement compact : il ne doit jamais cacher la première question de l'accueil.
 */
export function CookieBanner() {
  const [open, setOpen] = useState(() => getConsent() === null);
  const [details, setDetails] = useState(false);
  const [mesure, setMesure] = useState(false);
  const [pub, setPub] = useState(false);

  useEffect(() => {
    const reopen = () => {
      const c = getConsent();
      setMesure(c?.mesure ?? false);
      setPub(c?.publicite ?? false);
      setDetails(true);
      setOpen(true);
    };
    window.addEventListener("hormyx:open-consent", reopen);
    return () => window.removeEventListener("hormyx:open-consent", reopen);
  }, []);

  if (!open) return null;
  const choose = (m: boolean, p: boolean) => {
    setConsent(m, p);
    setOpen(false);
  };
  const btn = "h-11 flex-1 whitespace-nowrap rounded-full border-2 border-cta px-3 text-[15px] font-bold";

  return (
    <div role="dialog" aria-label="Gestion des cookies" className="fixed inset-x-0 bottom-0 z-50 p-2 sm:left-auto sm:w-[340px] sm:p-4">
      <div className="mx-auto max-w-xl rounded-[20px] border border-line bg-surface px-4 py-3 shadow-soft">
        <p className="text-[14px] leading-snug">
          Cookies de mesure et de publicité, seulement si vous l'acceptez.{" "}
          <Link to="/cookies" className="font-semibold text-cta underline">
            En savoir plus
          </Link>
          {!details && (
            <>
              {" · "}
              <button className="font-semibold text-cta underline" onClick={() => setDetails(true)}>
                Personnaliser
              </button>
            </>
          )}
        </p>
        {details && (
          <div className="mt-3 space-y-2">
            <p className="text-[14px] leading-snug text-muted">Vos réponses au bilan ne sont jamais transmises aux régies publicitaires.</p>
            {[
              { label: "Mesure d'audience (PostHog, hébergé en UE)", v: mesure, set: setMesure },
              { label: "Publicité (Meta, TikTok)", v: pub, set: setPub },
            ].map((o) => (
              <label key={o.label} className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-cream px-4">
                <span className="text-[15px] font-medium">{o.label}</span>
                <input type="checkbox" checked={o.v} onChange={(e) => o.set(e.target.checked)} className="size-5 accent-[#D81B7F]" />
              </label>
            ))}
          </div>
        )}
        <div className="mt-2.5 flex gap-2.5">
          <button className={`${btn} text-cta`} onClick={() => choose(false, false)}>
            Tout refuser
          </button>
          <button className={`${btn} bg-cta text-white`} onClick={() => choose(true, true)}>
            Tout accepter
          </button>
        </div>
        {details && (
          <div className="mt-1 text-center">
            <button className="min-h-11 text-[15px] font-semibold text-ink underline" onClick={() => choose(mesure, pub)}>
              Enregistrer mes choix
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
