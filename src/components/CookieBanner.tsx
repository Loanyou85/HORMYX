import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getConsent, setConsent } from "../lib/consent";

/** Bandeau cookies CNIL : « Tout refuser » a le même poids visuel que « Tout accepter ». */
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
  const btn = "h-12 flex-1 rounded-full border-2 border-cta px-4 text-[15px] font-bold";

  return (
    <div role="dialog" aria-label="Gestion des cookies" className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-5">
      <div className="mx-auto max-w-xl rounded-[20px] border border-line bg-surface p-5 shadow-soft">
        <p className="text-[15px] leading-relaxed">
          Nous utilisons des cookies pour mesurer l'audience et, si vous l'acceptez, mesurer l'efficacité de nos
          publicités. Vos réponses au bilan ne sont jamais transmises aux régies publicitaires.{" "}
          <Link to="/cookies" className="font-semibold text-cta underline">
            En savoir plus
          </Link>
        </p>
        {details && (
          <div className="mt-4 space-y-3">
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
        <div className="mt-4 flex gap-3">
          <button className={`${btn} text-cta`} onClick={() => choose(false, false)}>
            Tout refuser
          </button>
          <button className={`${btn} bg-cta text-white`} onClick={() => choose(true, true)}>
            Tout accepter
          </button>
        </div>
        <div className="mt-3 text-center">
          {details ? (
            <button className="min-h-12 text-[15px] font-semibold text-ink underline" onClick={() => choose(mesure, pub)}>
              Enregistrer mes choix
            </button>
          ) : (
            <button className="min-h-12 text-[15px] font-semibold text-ink underline" onClick={() => setDetails(true)}>
              Personnaliser
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
