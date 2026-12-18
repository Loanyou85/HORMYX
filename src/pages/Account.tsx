import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Mail } from "lucide-react";
import { Button } from "../components/Button";
import { PreviewNotice } from "../components/PreviewNotice";
import { loadOnboarding } from "../lib/storage";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.6-4.2Zm-2.5-7.7c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4Z" />
    </svg>
  );
}

/** Création de compte : « Sauvegardez votre plan ». Auth Supabase branchée à l'étape 2. */
export default function Account({ mode = "signup" }: { mode?: "signup" | "login" }) {
  const navigate = useNavigate();
  const { answers } = loadOnboarding();
  const [email, setEmail] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const login = mode === "login";
  const proceed = () => navigate(login ? "/" : "/abonnement");

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="mx-auto flex h-16 w-full max-w-md items-center px-4">
        <button type="button" onClick={() => navigate(-1)} className="grid size-12 place-items-center rounded-full hover:bg-blush" aria-label="Retour">
          <ChevronLeft size={26} />
        </button>
      </header>
      <main className="animate-fade-up mx-auto w-full max-w-md flex-1 px-5 pb-10">
        <h1 className="mt-2 text-[30px] font-extrabold leading-tight">
          {login ? "Bon retour parmi nous" : answers.prenom ? `Sauvegardez votre plan, ${answers.prenom}` : "Sauvegardez votre plan"}
        </h1>
        <p className="mt-2 text-[17px] text-muted">
          {login ? "Recevez un lien de connexion par email, sans mot de passe." : "Pour le retrouver sur tous vos appareils. Pas de mot de passe à retenir."}
        </p>

        <div className="mt-8 space-y-3">
          <Button block variant="outline" onClick={proceed}>
            <AppleIcon /> Continuer avec Apple
          </Button>
          <Button block variant="outline" onClick={proceed}>
            <GoogleIcon /> Continuer avec Google
          </Button>
        </div>

        <div className="my-6 flex items-center gap-3 text-[14px] font-semibold text-muted">
          <span className="h-px flex-1 bg-line" /> ou <span className="h-px flex-1 bg-line" />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) proceed();
          }}
          className="space-y-3"
        >
          <label className="block">
            <span className="text-[15px] font-semibold text-muted">Votre email</span>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value.trim())}
              placeholder="vous@exemple.fr"
              className="mt-1.5 h-14 w-full rounded-[18px] border-2 border-transparent bg-cream px-5 text-[17px] font-semibold outline-none focus:border-cta"
            />
          </label>
          <Button block type="submit" disabled={!valid}>
            <Mail size={19} /> Recevoir mon lien
          </Button>
        </form>

        <div className="mt-8">
          <PreviewNotice>
            Aperçu : la connexion (lien magique, Google, Apple) sera branchée à l'étape 2. Les boutons passent à l'écran suivant.
          </PreviewNotice>
        </div>
      </main>
    </div>
  );
}
