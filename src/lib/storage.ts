import { emptyAnswers, type Answers, type PlanAdjustments } from "./plan";

const KEY = "hormyx.onboarding.v1";
const ADJ_KEY = "hormyx.plan-adjustments.v1";

export interface OnboardingState {
  answers: Answers;
  stepId: string | null;
  completed: boolean;
  /** Âge choisi sur la page d'accueil : la question de l'âge est alors sautée dans le bilan. */
  ageFromLanding?: boolean;
}

const fresh = (): OnboardingState => ({ answers: { ...emptyAnswers }, stepId: null, completed: false });

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function loadOnboarding(): OnboardingState {
  const s = read<OnboardingState>(KEY);
  if (!s) return fresh();
  return { ...fresh(), ...s, answers: { ...emptyAnswers, ...s.answers } };
}

export function saveOnboarding(s: OnboardingState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* stockage indisponible (navigation privée) : on continue sans sauvegarde */
  }
}

export function resetOnboarding() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(ADJ_KEY);
}

export function loadAdjustments(): PlanAdjustments {
  return read<PlanAdjustments>(ADJ_KEY) ?? {};
}

export function saveAdjustments(a: PlanAdjustments) {
  localStorage.setItem(ADJ_KEY, JSON.stringify(a));
}
