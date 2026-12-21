import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Lightbulb } from "lucide-react";
import { Button } from "../components/Button";
import { track } from "../lib/analytics";
import type { Answers } from "../lib/plan";
import { loadOnboarding, saveOnboarding, type OnboardingState } from "../lib/storage";
import { QUESTION_COUNT, STEPS, questionNumber, resolve, type Step } from "./steps";
import { AgePicker, ConsentField, Generating, NumberField, OptionCard, toggleMulti } from "./fields";

function isValid(step: Step, a: Answers): boolean {
  switch (step.kind) {
    case "consent":
      return a.consentementSante;
    case "single":
      return a[step.field!] !== null;
    case "multi":
      return (a[step.field!] as string[]).length > 0;
    case "body":
      return a.tailleCm !== null && a.poidsKg !== null;
    default:
      return true;
  }
}

/** Premier écran à afficher : l'âge est sauté s'il a été choisi sur la page d'accueil. */
const firstIndex = (s: OnboardingState) => (s.ageChoisi ? 1 : 0);

export default function Onboarding() {
  const navigate = useNavigate();
  const [state, setState] = useState<OnboardingState>(() => loadOnboarding());
  const found = STEPS.findIndex((s) => s.id === state.stepId);
  const index = found >= 0 ? found : firstIndex(state);
  const step = STEPS[index];
  const a = state.answers;

  useEffect(() => {
    if (state.stepId === null) track("onboarding_start");
  }, [state.stepId]);

  // Une mesure par écran atteint : la page admin montre à quelle question on abandonne.
  useEffect(() => {
    if (index === 1 && state.ageChoisi) track("bilan_step_1"); // âge répondu sur la page d'accueil
    track(`bilan_step_${index + 1}`);
  }, [index, state.ageChoisi]);

  useEffect(() => {
    saveOnboarding(state);
  }, [state]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [index]);

  const set = useCallback(<K extends keyof Answers>(key: K, value: Answers[K]) => {
    setState((s) => ({ ...s, answers: { ...s.answers, [key]: value } }));
  }, []);
  const patch = useCallback((values: Partial<Answers>) => {
    setState((s) => ({ ...s, answers: { ...s.answers, ...values } }));
  }, []);

  const goTo = (i: number) => setState((s) => ({ ...s, stepId: STEPS[i].id }));

  const next = () => {
    if (!isValid(step, a)) return;
    track(`onboarding_step_${step.id}`, { step: index + 1 });
    goTo(Math.min(index + 1, STEPS.length - 1));
  };

  const back = () => (index <= firstIndex(state) ? navigate("/") : goTo(index - 1));

  // Choix unique : on passe seule à la question suivante, après un court temps pour voir la sélection.
  const [picked, setPicked] = useState<string | null>(null);
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    if (picked !== step.id) return;
    const t = window.setTimeout(() => {
      setPicked(null);
      nextRef.current();
    }, 320);
    return () => window.clearTimeout(t);
  }, [picked, step.id]);

  const finish = useCallback(() => {
    setState((s) => ({ ...s, completed: true }));
    track("onboarding_complete");
    navigate("/plan", { replace: true });
  }, [navigate]);

  const n = questionNumber(index);
  const progress = step.kind === "generating" ? 1 : n / QUESTION_COUNT;
  const label =
    step.kind === "generating" ? "Votre plan" : step.kind === "consent" ? "Avant les questions santé" : `Question ${Math.max(1, n)} sur ${QUESTION_COUNT}`;
  const title = resolve(step.title, a);
  const subtitle = resolve(step.subtitle, a);
  const valid = isValid(step, a);

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      {/* Barre haute : retour + progression honnête (questions réelles, pas les écrans) */}
      <header className="sticky top-0 z-10 bg-inherit pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-md items-center gap-3 px-4">
          {step.kind !== "generating" ? (
            <button type="button" onClick={back} className="grid size-12 shrink-0 place-items-center rounded-full hover:bg-blush" aria-label="Retour">
              <ChevronLeft size={26} />
            </button>
          ) : (
            <span className="size-12" />
          )}
          <div className="flex-1">
            <div
              className="h-1.5 overflow-hidden rounded-full bg-blush"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={QUESTION_COUNT}
              aria-valuenow={Math.max(1, n)}
              aria-label={label}
            >
              <div className="bg-brand h-full rounded-full transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-muted">{label}</p>
          </div>
          <span className="size-12" />
        </div>
      </header>

      <main key={step.id} className="animate-fade-up mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-36">
        {step.kind === "insight" ? (
          <div className="flex flex-1 flex-col justify-center py-8">
            <div className="rounded-[24px] bg-surface p-6 shadow-soft ring-1 ring-line">
              <span className="bg-cta-gradient grid size-12 place-items-center rounded-2xl text-white">
                <Lightbulb size={24} />
              </span>
              <p className="mt-4 text-[14px] font-bold uppercase tracking-[0.08em] text-cta">{title}</p>
              <p className="mt-2 text-[21px] font-bold leading-snug">{subtitle}</p>
            </div>
          </div>
        ) : (
          <>
            <h1 className="mt-4 text-[28px] font-extrabold leading-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-[17px] leading-relaxed text-muted">{subtitle}</p>}
            <div className="mt-7">
              <StepBody step={step} answers={a} set={set} patch={patch} onDone={finish} onPicked={() => setPicked(step.id)} />
            </div>
          </>
        )}
      </main>

      {step.kind !== "generating" && (
        <footer className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-bg via-bg to-bg/0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
          <div className="mx-auto max-w-md px-5">
            <Button block arrow onClick={next} disabled={!valid}>
              {step.kind === "consent" ? "J'accepte et je continue" : "Continuer"}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}

function StepBody({
  step,
  answers: a,
  set,
  patch,
  onDone,
  onPicked,
}: {
  step: Step;
  answers: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  patch: (values: Partial<Answers>) => void;
  onDone: () => void;
  onPicked: () => void;
}) {
  switch (step.kind) {
    case "age":
      return <AgePicker value={a.age} onChange={(v) => set("age", v)} />;
    case "consent":
      return <ConsentField checked={a.consentementSante} onChange={(v) => set("consentementSante", v)} />;
    case "single": {
      const field = step.field!;
      const current = a[field];
      return (
        <div role="radiogroup" aria-label={resolve(step.title, a)} className="space-y-3">
          {step.options!.map((o) => (
            <OptionCard
              key={o.value}
              option={o}
              selected={o.sets ? Object.entries(o.sets).every(([k, v]) => a[k as keyof Answers] === v) : String(current) === o.value}
              onClick={() => {
                if (o.sets) patch(o.sets);
                else set(field, (step.numeric ? Number(o.value) : o.value) as never);
                onPicked();
              }}
            />
          ))}
        </div>
      );
    }
    case "multi": {
      const field = step.field!;
      const current = a[field] as string[];
      const full = step.max !== undefined && current.length >= step.max;
      return (
        <div className="space-y-3">
          {step.options!.map((o) => (
            <OptionCard
              key={o.value}
              option={o}
              multi
              selected={current.includes(o.value)}
              disabled={full && !current.includes(o.value)}
              onClick={() => set(field, toggleMulti(current, o, step.options!, step.max) as never)}
            />
          ))}
          {step.max && (
            <p className="pt-1 text-center text-[14px] font-semibold text-muted" aria-live="polite">
              {current.length} / {step.max} sélectionnée{current.length > 1 ? "s" : ""}
            </p>
          )}
        </div>
      );
    }
    case "body":
      return (
        <div className="space-y-5">
          <NumberField label="Taille" unit="cm" value={a.tailleCm} onChange={(v) => set("tailleCm", v)} min={130} max={210} autoFocus />
          <NumberField label="Poids" unit="kg" value={a.poidsKg} onChange={(v) => set("poidsKg", v)} min={35} max={220} />
        </div>
      );
    case "generating":
      return <Generating answers={a} onDone={onDone} />;
    default:
      return null;
  }
}
