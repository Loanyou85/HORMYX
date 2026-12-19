import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Mail } from "lucide-react";
import { Button } from "../components/Button";
import { PreviewNotice } from "../components/PreviewNotice";
import { destinationAfterLogin } from "../lib/postLogin";
import { backendReady, supabase } from "../lib/supabase";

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

/** Google / Apple : affichés seulement s'ils sont activés dans Supabase (sinon le bouton mène à une erreur). */
const PROVIDERS = (import.meta.env.VITE_AUTH_PROVIDERS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter((s): s is "google" | "apple" => s === "google" || s === "apple");

/**
 * Connexion des abonnées (le compte est créé automatiquement au paiement).
 * Code reçu par email (6 à 10 chiffres selon le réglage Supabase « Email OTP Length ») : fiable sur mobile, même quand l'email
 * s'ouvre dans une autre application que le navigateur. Le lien fonctionne aussi.
 */
export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  // La longueur du code dépend du réglage Supabase (6 par défaut, 8 sur certains projets) : on accepte 6 à 10 chiffres.
  const codeOk = code.length >= 6 && code.length <= 10;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const redirectTo = `${window.location.origin}/auth/callback`;

  const sendCode = async () => {
    if (!supabase || !validEmail) return;
    setBusy(true);
    setError("");
    setErrorCode("");
    const { error: e } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: redirectTo } });
    setBusy(false);
    if (e) {
      setError(
        /signups not allowed|not found|user/i.test(e.message)
          ? "Aucun abonnement avec cet email. Utilisez l'adresse saisie lors du paiement, ou faites votre bilan pour commencer."
          : /rate|limit|seconds|too many/i.test(e.message)
            ? "Un email vient déjà de partir. Patientez une minute avant d'en redemander un."
            : "Envoi impossible pour le moment. Réessayez dans une minute.",
      );
      // Code technique pour savoir quoi régler (ex. erreur du service d'envoi d'emails).
      const status = "status" in e ? (e as { status?: number }).status : undefined;
      const raw = ("code" in e ? (e as { code?: string }).code : undefined) ?? (status ? `http_${status}` : "inconnu");
      setErrorCode(/sending|smtp|email/i.test(e.message) && status && status >= 500 ? `envoi_email_${raw}` : raw);
      return;
    }
    setStep("code");
  };

  const verify = async () => {
    if (!supabase || !codeOk) return;
    setBusy(true);
    setError("");
    const { error: e } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    if (e) {
      setBusy(false);
      setError("Code incorrect ou expiré. Vérifiez le dernier email reçu.");
      return;
    }
    navigate(await destinationAfterLogin(), { replace: true });
  };

  const oauth = async (provider: "google" | "apple") => {
    if (!supabase) return;
    setError("");
    const { error: e } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (e) setError("Connexion indisponible pour le moment.");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="mx-auto flex h-16 w-full max-w-md items-center px-4">
        <button
          type="button"
          onClick={() => (step === "code" ? setStep("email") : navigate(-1))}
          className="grid size-12 place-items-center rounded-full hover:bg-blush"
          aria-label="Retour"
        >
          <ChevronLeft size={26} />
        </button>
      </header>
      <main className="animate-fade-up mx-auto w-full max-w-md flex-1 px-5 pb-10">
        {step === "email" ? (
          <>
            <h1 className="mt-2 text-[30px] font-extrabold leading-tight">Bon retour parmi nous</h1>
            <p className="mt-2 text-[17px] text-muted">Utilisez l'adresse email saisie lors de votre paiement. Pas de mot de passe.</p>
            <form
              className="mt-8 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void sendCode();
              }}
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
              <Button block type="submit" disabled={!validEmail || busy || !backendReady}>
                <Mail size={19} /> {busy ? "Envoi…" : "Recevoir mon lien de connexion"}
              </Button>
            </form>
            {PROVIDERS.length > 0 && (
              <>
                <div className="my-6 flex items-center gap-3 text-[14px] font-semibold text-muted">
                  <span className="h-px flex-1 bg-line" /> ou <span className="h-px flex-1 bg-line" />
                </div>
                <div className="space-y-3">
                  {PROVIDERS.includes("apple") && (
                    <Button block variant="outline" onClick={() => void oauth("apple")} disabled={!backendReady}>
                      <AppleIcon /> Continuer avec Apple
                    </Button>
                  )}
                  {PROVIDERS.includes("google") && (
                    <Button block variant="outline" onClick={() => void oauth("google")} disabled={!backendReady}>
                      <GoogleIcon /> Continuer avec Google
                    </Button>
                  )}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <h1 className="mt-2 text-[30px] font-extrabold leading-tight">Ouvrez votre email</h1>
            <p className="mt-2 text-[17px] text-muted">
              Nous venons d'écrire à <strong className="text-ink">{email}</strong>. Appuyez sur le <strong className="text-ink">lien de connexion</strong> de l'email. Vous pouvez aussi saisir ci-dessous le code qu'il contient.
            </p>
            <p className="mt-2 text-[15px] text-muted">Rien reçu après 2 minutes ? Regardez dans les spams ou « Promotions ».</p>
            <form
              className="mt-8 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void verify();
              }}
            >
              <input
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
                aria-label="Code reçu par email"
                placeholder="••••••••"
                className="h-16 w-full rounded-[18px] border-2 border-transparent bg-cream text-center text-[28px] font-extrabold tracking-[0.3em] outline-none focus:border-cta"
              />
              <Button block arrow type="submit" disabled={!codeOk || busy}>
                {busy ? "Vérification…" : "Me connecter"}
              </Button>
              <Button block variant="ghost" type="button" onClick={() => void sendCode()} disabled={busy}>
                Renvoyer l'email
              </Button>
            </form>
          </>
        )}
        {error && (
          <p className="mt-4 text-[15px] font-semibold text-[#b3261e]" role="alert">
            {error}
            {errorCode && <span className="mt-1 block text-[14px] font-medium text-muted">Code : {errorCode}</span>}
          </p>
        )}
        <p className="mt-8 text-center text-[15px] text-muted">
          Pas encore de plan ?{" "}
          <Link to="/bilan" className="font-semibold text-cta underline">
            Faire mon bilan gratuit
          </Link>
        </p>
        {!backendReady && (
          <div className="mt-6">
            <PreviewNotice>Aperçu : la connexion sera active une fois Supabase configuré (voir docs/MISE-EN-LIGNE.md).</PreviewNotice>
          </div>
        )}
      </main>
    </div>
  );
}
