import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { Button } from "../../components/Button";
import { ProteinRing } from "../../components/ProteinRing";
import { Loading } from "../../components/Loading";
import { useAppData } from "../AppData";
import { Figure } from "../Figure";
import { InstallPrompt } from "../InstallPrompt";
import { ErrorNote, Sheet } from "../ui";
import { buildWorkout, totalSeconds, type SessionType, type StepKind } from "../workout";

const KIND_LABEL: Record<StepKind, string> = {
  warmup: "Échauffement",
  work: "Effort",
  rest: "Récupération",
  cooldown: "Retour au calme",
};

/** Petit bip (WebAudio), discret. */
function useBeep() {
  const ctx = useRef<AudioContext | null>(null);
  const unlock = useCallback(() => {
    if (!ctx.current && typeof AudioContext !== "undefined") ctx.current = new AudioContext();
    void ctx.current?.resume();
  }, []);
  const beep = useCallback((freq = 880, ms = 120) => {
    const c = ctx.current;
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, c.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + ms / 1000 + 0.02);
  }, []);
  return { unlock, beep };
}

/** Garde l'écran allumé pendant la séance (si le navigateur le permet). */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
      } catch {
        /* refusé (économie d'énergie) : sans conséquence */
      }
    };
    void request();
    const onVisible = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [active]);
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function PlayerInner() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const d = useAppData();
  const type = (["bas", "haut", "complet", "doux"].includes(params.get("type") ?? "") ? params.get("type") : d.nextType) as SessionType;
  const min = Number(params.get("min"));
  const minutes = (min === 10 || min === 15 || min === 20 ? min : (d.plan?.plan.dureeSeance ?? 15)) as 10 | 15 | 20;
  const w = useMemo(() => buildWorkout(type, minutes, d.level), [type, minutes, d.level]);
  const total = totalSeconds(w) * 1000;

  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(w.steps[0].seconds * 1000);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [first, setFirst] = useState(false);
  const endAt = useRef<number | null>(null);
  const lastBeep = useRef<number | null>(null);
  const { unlock, beep } = useBeep();
  useWakeLock(running);

  const step = w.steps[idx];
  const elapsed = w.steps.slice(0, idx).reduce((s, x) => s + x.seconds * 1000, 0) + (step.seconds * 1000 - remaining);
  const workSteps = w.steps.filter((s) => s.kind === "work").length;
  const workIndex = w.steps.slice(0, idx + 1).filter((s) => s.kind === "work").length;

  const goTo = useCallback(
    (i: number, keepRunning = true) => {
      if (i >= w.steps.length) {
        setRunning(false);
        setFinished(true);
        endAt.current = null;
        return;
      }
      const ms = w.steps[Math.max(0, i)].seconds * 1000;
      setIdx(Math.max(0, i));
      setRemaining(ms);
      lastBeep.current = null;
      endAt.current = keepRunning ? Date.now() + ms : null;
      navigator.vibrate?.(60);
    },
    [w.steps],
  );

  // Minuteur basé sur l'heure réelle : reste juste si l'écran se met en veille.
  useEffect(() => {
    if (!running) return;
    if (endAt.current === null) endAt.current = Date.now() + remaining;
    const id = window.setInterval(() => {
      const rem = endAt.current! - Date.now();
      const sec = Math.ceil(rem / 1000);
      if (sec <= 3 && sec >= 1 && lastBeep.current !== sec) {
        lastBeep.current = sec;
        beep(sec === 1 ? 660 : 880);
      }
      if (rem <= 0) {
        beep(1320, 220);
        goTo(idx + 1);
      } else setRemaining(rem);
    }, 200);
    return () => window.clearInterval(id);
    // remaining volontairement absent : il ne sert qu'au démarrage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, idx, goTo, beep]);

  const toggle = () => {
    unlock();
    if (!started) setStarted(true);
    if (running) {
      setRunning(false);
      endAt.current = null;
    } else {
      setRunning(true);
    }
  };

  const save = useCallback(async () => {
    setSaving("saving");
    try {
      const r = await d.addWorkout({ type: w.type, niveau: w.level, duree_min: w.minutes });
      setFirst(r.first);
      setSaving("saved");
    } catch {
      setSaving("error");
    }
  }, [d, w]);

  useEffect(() => {
    if (finished && saving === "idle") void save();
  }, [finished, saving, save]);

  /* ------------------------- Fin de séance ------------------------- */
  if (finished) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-cream px-5 py-10 text-center">
        <div className="animate-fade-up w-full max-w-md">
          <span className="bg-cta-gradient mx-auto grid size-20 place-items-center rounded-full text-white shadow-glow">
            <Check size={40} strokeWidth={3} />
          </span>
          <h1 className="mt-6 text-[32px] font-extrabold leading-tight">Séance terminée{d.plan?.answers.prenom ? `, ${d.plan.answers.prenom}` : ""}.</h1>
          <p className="mt-2 text-[17px] text-muted">
            {w.name} · {w.minutes} min · {workSteps} exercices. Vos muscles vous remercient.
          </p>
          {saving === "error" && (
            <div className="mt-5 space-y-3">
              <ErrorNote>La séance n'a pas pu être enregistrée. Vérifiez votre connexion.</ErrorNote>
              <Button block variant="soft" onClick={() => void save()}>
                Réessayer
              </Button>
            </div>
          )}
          {saving === "saved" && first && (
            <div className="mt-6 text-left">
              <InstallPrompt />
            </div>
          )}
          <Button block arrow className="mt-6" disabled={saving === "saving"} onClick={() => navigate("/app", { replace: true })}>
            {saving === "saving" ? "Enregistrement…" : "Retour à Aujourd'hui"}
          </Button>
        </div>
      </div>
    );
  }

  /* ------------------------- Séance en cours ------------------------- */
  const shown = step.kind === "rest" && step.next ? step.next.exercise : step.exercise;
  const ringMax = step.seconds * 1000;

  return (
    <div className="flex min-h-dvh flex-col bg-cream pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      <header className="mx-auto flex w-full max-w-md items-center gap-3 px-4">
        <button type="button" onClick={() => (started ? setQuitting(true) : navigate(-1))} className="grid size-12 place-items-center rounded-full hover:bg-blush" aria-label="Quitter la séance">
          <X size={24} />
        </button>
        <div className="flex-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-blush" role="progressbar" aria-valuenow={Math.round((elapsed / total) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement de la séance">
            <div className="bg-brand h-full rounded-full" style={{ width: `${(elapsed / total) * 100}%` }} />
          </div>
          <p className="mt-1 text-[13px] font-semibold text-muted">
            {w.name} · {step.kind === "work" || step.kind === "rest" ? `exercice ${workIndex} / ${workSteps}` : KIND_LABEL[step.kind].toLowerCase()}
          </p>
        </div>
        <span className="w-12 text-right text-[14px] font-bold tabular-nums text-muted">{fmt(total - elapsed)}</span>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5">
        <div className={`relative mt-3 rounded-[24px] bg-surface shadow-soft ${step.kind === "rest" ? "opacity-70" : ""}`}>
          <span
            className={`ml-4 mt-4 inline-block rounded-full px-3 py-1 text-[13px] font-bold ${
              step.kind === "work" ? "bg-cta text-white" : step.kind === "rest" ? "bg-success/15 text-success" : "bg-peach text-[#8d4a12] dark:text-orange"
            }`}
          >
            {KIND_LABEL[step.kind]}
          </span>
          <Figure exercise={shown} playing={running || !started} className="mx-auto -mt-2 h-[min(32dvh,250px)] w-full" />
        </div>

        <div className="mt-4 text-center" aria-live="polite">
          {step.kind === "rest" ? (
            <>
              <p className="text-[15px] font-semibold text-muted">Ensuite</p>
              <h1 className="text-[24px] font-extrabold leading-tight">{step.next?.name ?? "Retour au calme"}</h1>
              <p className="mt-1 text-[15px] text-muted">{step.cue}</p>
            </>
          ) : (
            <>
              <h1 className="text-[26px] font-extrabold leading-tight">{step.name}</h1>
              <p className="mt-1 text-[16px] font-bold text-cta">{step.target}</p>
              <p className="mx-auto mt-1 max-w-sm text-[15px] leading-snug text-muted">{step.cue}</p>
            </>
          )}
        </div>

        <div className="mt-auto flex items-center justify-center gap-6 pt-5">
          <button type="button" onClick={() => goTo(idx - 1, running)} disabled={idx === 0} className="grid size-14 place-items-center rounded-full bg-surface shadow-soft disabled:opacity-40" aria-label="Exercice précédent">
            <SkipBack size={22} />
          </button>
          <button type="button" onClick={toggle} className="relative grid place-items-center" aria-label={running ? "Pause" : started ? "Reprendre" : "Commencer"}>
            <ProteinRing value={ringMax - remaining} max={ringMax} size={128} stroke={10}>
              <span className="text-[30px] font-extrabold leading-none tabular-nums">{fmt(remaining)}</span>
              <span className="mt-1 flex items-center gap-1 text-[13px] font-bold text-cta">
                {running ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                {running ? "Pause" : started ? "Reprendre" : "Go"}
              </span>
            </ProteinRing>
          </button>
          <button type="button" onClick={() => goTo(idx + 1, running)} className="grid size-14 place-items-center rounded-full bg-surface shadow-soft" aria-label="Exercice suivant">
            <SkipForward size={22} />
          </button>
        </div>
        {!started && <p className="mt-3 text-center text-[15px] font-semibold text-muted">Touchez le minuteur pour commencer</p>}
      </main>

      {quitting && (
        <Sheet title="Arrêter la séance ?" onClose={() => setQuitting(false)}>
          <p className="text-[16px] text-muted">
            {elapsed >= total / 2 ? "Vous avez fait plus de la moitié : elle peut compter comme faite." : "Votre progression de séance ne sera pas enregistrée."}
          </p>
          <div className="mt-5 space-y-2">
            <Button block onClick={() => setQuitting(false)}>
              Continuer la séance
            </Button>
            {elapsed >= total / 2 && (
              <Button
                block
                variant="soft"
                onClick={() => {
                  setQuitting(false);
                  setRunning(false);
                  setFinished(true);
                }}
              >
                Terminer et enregistrer
              </Button>
            )}
            <Button block variant="ghost" onClick={() => navigate("/app/seances", { replace: true })}>
              Quitter sans enregistrer
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** Attend le chargement des données : le niveau détermine la séance. */
export default function Player() {
  const d = useAppData();
  if (d.loading) return <Loading />;
  if (!d.plan) return <Navigate to="/app" replace />;
  return <PlayerInner />;
}
