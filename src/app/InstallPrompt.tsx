import { useEffect, useState } from "react";
import { Share, Smartphone } from "lucide-react";
import { Button } from "../components/Button";

import type { BeforeInstallPromptEvent } from "./installEvent";

const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/** Proposé après la première séance (cahier des charges, section 3). */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(window.__hxInstall ?? null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => window.__hxInstall && setEvt(window.__hxInstall), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (standalone() || done) return null;
  if (!evt && !isIos()) return null;

  return (
    <section className="rounded-[20px] bg-surface p-5 shadow-soft">
      <p className="flex items-center gap-2 text-[17px] font-bold">
        <Smartphone size={20} className="text-cta" /> Gardez HORMYX à portée de main
      </p>
      <p className="mt-1 text-[15px] text-muted">Ajoutez l'app sur votre écran d'accueil pour retrouver votre séance en un geste.</p>
      {evt ? (
        <Button
          block
          variant="soft"
          className="mt-4"
          onClick={async () => {
            await evt.prompt();
            await evt.userChoice;
            window.__hxInstall = null;
            setDone(true);
          }}
        >
          Ajouter à l'écran d'accueil
        </Button>
      ) : (
        <p className="mt-3 rounded-2xl bg-cream px-4 py-3 text-[15px] leading-relaxed">
          Dans Safari, touchez <Share size={16} className="inline -translate-y-0.5 text-cta" aria-label="Partager" /> Partager, puis
          « Sur l'écran d'accueil ».
        </p>
      )}
    </section>
  );
}
