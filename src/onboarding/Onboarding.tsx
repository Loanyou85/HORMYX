import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Button } from "../components/Button";
import { track } from "../lib/analytics";
import type { Answers } from "../lib/plan";
import { loadOnboarding, saveOnboarding, type OnboardingState } from "../lib/storage";
import { BLOCKS, resolve, visibleSteps, type Step } from "./steps";
import {
  AgePicker,
  ConsentField,
  Generating,
  NotificationsField,
  NumberField,
  OptionCard,
  ProjectionChart,
  WaistIllustration,
  requestNotificationPermission,
  toggleMulti,
} from "./fields";

function isValid(step: Step, a: Answers): boolean {
  switch (step.kind) {
    case "text":
      return a.prenom.trim().length >= 1;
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

export default function Onboarding() {
  const navigate = useNavigate();
  const [state, setState] = useState<OnboardingState>(() => loadOnboarding());
  const STEPS = useMemo(() => visibleSteps(Boolean(state.ageFromLanding)), [state.ageFromLanding]);
  const index = Math.max(0, STEPS.findIndex((s) => s.id === state.stepId));
  const step = STEPS[index];
  const a = state.answers;

  useEffect(() => {
    if (state.stepId === null) track("onboarding_start");
  }, [state.stepId]);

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

  const back = () => (index === 0 ? navigate("/") : goTo(index - 1));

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

  const progress = useMemo(() => (index + 1) / STEPS.length, [index, STEPS.length]);
  const title = resolve(step.title, a);
  const subtitle = resolve(step.subtitle, a);
  const valid = isValid(step, a);

  const enableReminders = async () => {
    const granted = await requestNotificationPermission();
    set("rappels", { ...a.rappels, actives: granted });
    next();
  };

  const isInfo = step.kind === "info";

  return (
    <div className={`flex min-h-dvh flex-col ${isInfo ? "bg-cream" : "bg-bg"}`}>
      {/* Barre haute : retour + progression */}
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
              aria-valuemin={1}
              aria-valuemax={STEPS.length}
              aria-valuenow={index + 1}
              aria-label={`Étape ${index + 1} sur ${STEPS.length}`}
            >
              <div className="bg-brand h-full rounded-full transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-muted">{BLOCKS[step.block]}</p>
          </div>
          <span className="size-12" />
        </div>
      </header>

      <main key={step.id} className="animate-fade-up mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-36">
        {isInfo ? (
          <div className="flex flex-1 flex-col justify-center py-10">
            <h1 className="text-brand text-[38px] font-extrabold leading-[1.1]">{title}</h1>
            <p className="mt-5 text-[21px] font-semibold leading-snug">{subtitle}</p>
            {step.source && <p className="mt-6 text-[14px] text-muted">{step.source}</p>}
          </div>
        ) : (
          <>
            <h1 className="mt-4 text-[28px] font-extrabold leading-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-[17px] leading-relaxed text-muted">{subtitle}</p>}
            <div className="mt-7">
              <StepBody step={step} answers={a} set={set} patch={patch} onDone={finish} onSubmit={next} onPicked={() => setPicked(step.id)} />
            </div>
          </>
        )}
      </main>

      {step.kind !== "generating" && (
        <footer className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-bg via-bg to-bg/0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
          <div className="mx-auto max-w-md space-y-1 px-5">
            {step.kind === "notifications" ? (
              <>
                <Button block arrow onClick={enableReminders}>
                  Activer mon rappel
                </Button>
                <Button block variant="ghost" onClick={next}>
                  Plus tard
                </Button>
              </>
            ) : (
              <>
                <Button block arrow onClick={next} disabled={!valid}>
                  Continuer
                </Button>
                {step.kind === "waist" && (
                  <Button
                    block
                    variant="ghost"
                    onClick={() => {
                      set("tourTailleCm", null);
                      next();
                    }}
                  >
                    Je le ferai plus tard
                  </Button>
                )}
              </>
            )}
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
  onSubmit,
  onPicked,
}: {
  step: Step;
  answers: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  patch: (values: Partial<Answers>) => void;
  onDone: () => void;
  onSubmit: () => void;
  onPicked: () => void;
}) {
  switch (step.kind) {
    case "text":
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <input
            autoFocus
            autoComplete="given-name"
            maxLength={30}
            value={a.prenom}
            onChange={(e) => set("prenom", e.target.value.replace(/^\s+/, ""))}
            placeholder="Votre prénom"
            aria-label="Votre prénom"
            className="h-16 w-full rounded-[18px] border-2 border-transparent bg-cream px-5 text-[22px] font-bold outline-none placeholder:font-semibold placeholder:text-muted/60 focus:border-cta"
          />
        </form>
      );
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
              selected={
                o.sets
                  ? Object.entries(o.sets).every(([k, v]) => a[k as keyof Answers] === v)
                  : String(current) === o.value
              }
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
    case "waist":
      return (
        <div className="space-y-5">
          <WaistIllustration />
          <NumberField label="Tour de taille" unit="cm" value={a.tourTailleCm} onChange={(v) => set("tourTailleCm", v)} min={50} max={180} />
        </div>
      );
    case "projection":
      return <ProjectionChart />;
    case "notifications":
      return <NotificationsField value={a.rappels} onChange={(v) => set("rappels", v)} />;
    case "generating":
      return <Generating answers={a} onDone={onDone} />;
    default:
      return null;
  }
}
