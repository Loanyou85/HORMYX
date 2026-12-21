/** Fenêtre du coach IA (chargée seulement quand on l'ouvre). */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, Phone, Stethoscope, Trash2, X } from "lucide-react";
import { track } from "../lib/analytics";
import { useAppData } from "./AppData";
import { FunctionError } from "../lib/supabase";
import { askCoach, clearCoachHistory, loadHistory, MAX_USER_CHARS, saveHistory, SUGGESTIONS, type Alerte, type CoachMsg } from "./coach";

function AlertCard({ alerte }: { alerte: Alerte }) {
  if (alerte === "medecin") {
    return (
      <p className="mt-2 flex items-start gap-2 rounded-2xl bg-peach px-4 py-3 text-[15px] leading-snug">
        <Stethoscope size={20} className="mt-0.5 shrink-0 text-cta" aria-hidden />
        <span>Pour ce point, l'avis de votre médecin ou de votre gynécologue compte : parlez-lui-en, sans attendre si ça vous inquiète.</span>
      </p>
    );
  }
  const urgence = alerte === "urgence";
  return (
    <div className="mt-2 rounded-2xl border-2 border-[#c62828] bg-surface p-4">
      <p className="text-[15px] font-bold text-[#c62828] dark:text-[#ff8a80]">{urgence ? "Urgence possible" : "Vous n'êtes pas seule"}</p>
      <a
        href={urgence ? "tel:15" : "tel:3114"}
        className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#c62828] px-5 text-[16px] font-bold text-white"
      >
        <Phone size={20} aria-hidden /> {urgence ? "Appeler le 15" : "Appeler le 3114"}
      </a>
      <a href="tel:112" className="mt-2 flex min-h-12 items-center justify-center text-[15px] font-bold underline">
        ou le 112
      </a>
    </div>
  );
}

export default function Coach({ onClose }: { onClose: () => void }) {
  const d = useAppData();
  const plan = d.plan!;
  const [msgs, setMsgs] = useState<CoachMsg[]>(loadHistory);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [restants, setRestants] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    track("coach_open");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    input.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      root?.removeAttribute("inert");
    };
  }, [onClose]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy, error]);

  // Zone de saisie qui grandit jusqu'à 4 lignes.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [text]);

  const send = async (history: CoachMsg[]) => {
    setBusy(true);
    setError("");
    setErrorCode("");
    try {
      const r = await askCoach(history, plan.plan.proteinesRepas);
      const next = [...history, { role: "assistant" as const, content: r.reply, alerte: r.alerte }];
      setMsgs(next);
      saveHistory(next);
      if (r.restants !== null && r.restants !== undefined) setRestants(r.restants);
      track("coach_message");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le coach est momentanément indisponible.");
      // Code technique (ex. fonction_non_deployee_coach) pour savoir quoi régler.
      setErrorCode(e instanceof FunctionError && /_coach$|^site_/.test(e.code) ? e.code : "");
    } finally {
      setBusy(false);
    }
  };

  const submit = (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    const history = [...msgs, { role: "user" as const, content: q.slice(0, MAX_USER_CHARS) }];
    setMsgs(history);
    saveHistory(history);
    setText("");
    void send(history);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(text);
  };

  const clear = () => {
    clearCoachHistory();
    setMsgs([]);
    setError("");
    setConfirmClear(false);
    input.current?.focus();
  };

  const prenom = plan.answers.prenom;
  const last = msgs[msgs.length - 1];
  const waitingRetry = !busy && error && last?.role === "user";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#2B1A2E]/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coach-title"
        className="animate-fade-up flex h-[100dvh] w-full max-w-md flex-col bg-cream sm:h-[88dvh] sm:overflow-hidden sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <h2 id="coach-title" className="text-[20px] font-extrabold">
              Votre coach
            </h2>
            <p className="text-[14px] leading-snug text-muted">Conseils de bien-être. Ne remplace pas un avis médical.</p>
          </div>
          {msgs.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="grid size-12 shrink-0 place-items-center rounded-full hover:bg-blush"
              aria-label="Effacer la conversation"
            >
              <Trash2 size={20} />
            </button>
          )}
          <button type="button" onClick={onClose} className="grid size-12 shrink-0 place-items-center rounded-full hover:bg-blush" aria-label="Fermer le coach">
            <X size={22} />
          </button>
        </header>

        {confirmClear && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-blush px-4 py-3 text-[15px]">
            <span className="flex-1">Effacer toute la conversation de ce téléphone ?</span>
            <button type="button" onClick={clear} className="min-h-12 rounded-full bg-cta px-5 font-bold text-white">
              Effacer
            </button>
            <button type="button" onClick={() => setConfirmClear(false)} className="min-h-12 rounded-full px-4 font-bold">
              Annuler
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Conversation avec le coach">
          {msgs.length === 0 && (
            <div>
              <p className="max-w-[88%] rounded-[20px] rounded-bl-md bg-surface px-4 py-3 text-[16px] leading-relaxed shadow-soft">
                Bonjour{prenom ? ` ${prenom}` : ""} ! Posez-moi vos questions sur l'alimentation, les séances, le sommeil ou les bouffées de chaleur. Je réponds en quelques lignes, à partir de votre plan.
              </p>
              <p className="mt-5 text-[14px] font-bold text-muted">Pour commencer</p>
              <ul className="mt-2 flex flex-col gap-2">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => submit(s)}
                      className="min-h-12 w-full rounded-2xl border border-line bg-surface px-4 py-2 text-left text-[16px] font-semibold hover:border-cta"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ol className="flex flex-col gap-3">
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <li key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-cta px-4 py-3 text-[16px] leading-relaxed text-white">
                  <span className="sr-only">Vous : </span>
                  {m.content}
                </li>
              ) : (
                <li key={i} className="max-w-[92%]">
                  <div className="whitespace-pre-wrap rounded-[20px] rounded-bl-md bg-surface px-4 py-3 text-[16px] leading-relaxed shadow-soft">
                    <span className="sr-only">Coach : </span>
                    {m.content}
                  </div>
                  {m.alerte && <AlertCard alerte={m.alerte} />}
                </li>
              ),
            )}
          </ol>
          {busy && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-[20px] bg-surface px-4 py-3 text-[15px] text-muted shadow-soft">
              <span className="flex gap-1" aria-hidden>
                <span className="size-2 animate-pulse rounded-full bg-cta" />
                <span className="size-2 animate-pulse rounded-full bg-cta [animation-delay:150ms]" />
                <span className="size-2 animate-pulse rounded-full bg-cta [animation-delay:300ms]" />
              </span>
              Le coach écrit…
            </p>
          )}
          {error && (
            <div className="mt-3 rounded-2xl bg-blush px-4 py-3 text-[15px]" role="alert">
              <p>{error}</p>
              {errorCode && <p className="mt-1 text-[14px] text-muted">Code : {errorCode}</p>}
              {waitingRetry && (
                <button type="button" onClick={() => void send(msgs)} className="mt-2 min-h-12 rounded-full bg-surface px-5 font-bold">
                  Réessayer
                </button>
              )}
            </div>
          )}
          <div ref={end} />
        </div>

        <form onSubmit={onSubmit} className="border-t border-line bg-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {restants !== null && restants <= 5 && (
            <p className="px-2 pb-2 text-[14px] text-muted">
              {restants === 0 ? "C'était votre dernière question aujourd'hui." : `Encore ${restants} question${restants > 1 ? "s" : ""} aujourd'hui.`}
            </p>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor="coach-input" className="sr-only">
              Votre question
            </label>
            <textarea
              id="coach-input"
              ref={input}
              rows={1}
              value={text}
              maxLength={MAX_USER_CHARS}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit(text);
                }
              }}
              placeholder="Posez votre question…"
              className="min-h-12 flex-1 resize-none rounded-[24px] border border-line bg-cream px-4 py-3 text-[16px] leading-snug outline-none focus:border-cta"
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-cta text-white disabled:opacity-40"
              aria-label="Envoyer"
            >
              <ArrowUp size={22} />
            </button>
          </div>
          {text.length > MAX_USER_CHARS - 100 && (
            <p className="px-2 pt-1 text-right text-[14px] text-muted" aria-live="polite">
              {text.length} / {MAX_USER_CHARS}
            </p>
          )}
        </form>
      </div>
    </div>,
    document.body,
  );
}
