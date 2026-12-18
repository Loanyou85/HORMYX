import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Info, Minus, PartyPopper, Plus, SlidersHorizontal, X } from "lucide-react";
import { Logo } from "../components/Logo";
import { Button, ButtonLink } from "../components/Button";
import { ProteinRing } from "../components/ProteinRing";
import { Orbit } from "../components/Orbit";
import { DISCLAIMER } from "../config";
import { track } from "../lib/analytics";
import { saveMyAdjustments, type MyPlan } from "../lib/access";
import { computePlan, perMeal, type PlanAdjustments, type Temps } from "../lib/plan";

/** Verdict et plan complets : affichés uniquement après paiement (voir PlanGate). */
export default function PlanReveal({ data, justUnlocked }: { data: MyPlan; justUnlocked?: boolean }) {
  const { answers } = data;
  const [adj, setAdj] = useState<PlanAdjustments>(data.adjustments);
  const [adjusting, setAdjusting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const plan = useMemo(() => computePlan(answers, adj), [answers, adj]);

  useEffect(() => {
    track("plan_view");
  }, []);

  const persist = async (v: PlanAdjustments) => {
    const previous = adj;
    setAdj(v);
    setAdjusting(false);
    setSaveError("");
    try {
      await saveMyAdjustments(v);
    } catch (e) {
      setAdj(previous);
      setSaveError(e instanceof Error ? e.message : "Enregistrement impossible");
    }
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-cream">
      <Orbit className="absolute -right-28 -top-16 w-[420px]" opacity={0.25} />
      <header className="relative mx-auto flex h-16 max-w-md items-center px-5">
        <Logo size={32} />
      </header>

      <main className="relative mx-auto max-w-md px-5 pb-40">
        {justUnlocked && (
          <p className="animate-fade-up mt-2 inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[14px] font-bold text-success shadow-soft">
            <PartyPopper size={17} /> Paiement confirmé, votre plan est débloqué
          </p>
        )}
        <h1 className="animate-fade-up mt-4 text-[32px] font-extrabold leading-tight">
          {answers.prenom}, voici votre <span className="text-brand">plan HORMYX</span>
        </h1>

        {/* Profil */}
        <section className="animate-fade-up mt-6 rounded-[20px] bg-surface p-5 shadow-soft" style={{ animationDelay: ".08s" }}>
          <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-cta">Votre profil</p>
          <h2 className="mt-1.5 text-[24px] font-extrabold">{plan.profil.nom}</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-muted">{plan.profil.description}</p>
        </section>

        {/* Protéines + séances */}
        <section className="animate-fade-up mt-4 grid grid-cols-1 gap-4" style={{ animationDelay: ".16s" }}>
          <div className="flex items-center gap-5 rounded-[20px] bg-surface p-5 shadow-soft">
            <ProteinRing value={plan.proteinesJour} max={plan.proteinesJour} size={112}>
              <span className="text-[28px] font-extrabold leading-none">{plan.proteinesJour}</span>
              <span className="text-[13px] font-semibold text-muted">g / jour</span>
            </ProteinRing>
            <div>
              <p className="text-[17px] font-bold">Objectif protéines</p>
              <p className="mt-1 text-[16px] text-muted">
                Environ <strong className="text-ink">{plan.proteinesRepas} g</strong> à chaque repas
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-[20px] bg-surface p-5 shadow-soft">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-blush text-cta">
              <CalendarDays size={26} />
            </span>
            <div>
              <p className="text-[17px] font-bold">
                {plan.seancesSemaine} séances / semaine · {plan.dureeSeance} min
              </p>
              <p className="mt-0.5 text-[16px] text-muted">
                Niveau {plan.niveau === "debutante" ? "débutante" : "intermédiaire"}, sans matériel. Ça progresse toutes les 2 semaines.
              </p>
            </div>
          </div>
        </section>

        {/* Priorités */}
        <section className="animate-fade-up mt-4 rounded-[20px] bg-surface p-5 shadow-soft" style={{ animationDelay: ".24s" }}>
          <h2 className="text-[19px] font-extrabold">Vos 3 priorités</h2>
          <ol className="mt-4 space-y-4">
            {plan.priorites.map((p, i) => (
              <li key={p.id} className="flex gap-4">
                <span className="bg-brand grid size-9 shrink-0 place-items-center rounded-full text-[16px] font-extrabold text-white">{i + 1}</span>
                <div>
                  <p className="text-[17px] font-bold leading-snug">{p.titre}</p>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-muted">{p.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <button
          type="button"
          onClick={() => setAdjusting(true)}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold text-cta hover:bg-blush"
        >
          <SlidersHorizontal size={18} /> Ajuster mon plan
        </button>

        <details className="mt-2 rounded-[18px] bg-surface/70 px-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-[15px] font-semibold text-muted">
            <Info size={17} /> Comment est calculé mon plan ?
          </summary>
          <p className="pb-4 text-[15px] leading-relaxed text-muted">
            Protéines : {String(plan.facteurProteines).replace(".", ",")} g par kilo
            {plan.poidsReference !== answers.poidsKg ? ` d'un poids de référence de ${plan.poidsReference} kg` : " de poids"}, arrondi
            à 5 g, réparti sur 3 repas (25 g minimum par repas). Aucun objectif de calories. Votre niveau de séance dépend
            de votre activité et de votre pratique du renforcement.
          </p>
        </details>

        {saveError && <p className="mt-3 text-center text-[15px] font-semibold text-[#c0392b]">{saveError}</p>}
        <p className="mt-6 text-center text-[14px] text-muted">{DISCLAIMER}</p>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-cream via-cream to-cream/0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
        <div className="mx-auto max-w-md px-5">
          <ButtonLink to="/app" block arrow>
            Commencer mon programme
          </ButtonLink>
        </div>
      </footer>

      {adjusting && (
        <AdjustSheet
          initial={{ proteinesJour: plan.proteinesJour, seancesSemaine: plan.seancesSemaine, dureeSeance: plan.dureeSeance }}
          onClose={() => setAdjusting(false)}
          onSave={(v) => void persist(v)}
          onReset={() => void persist({})}
        />
      )}
    </div>
  );
}

function Stepper({ label, value, display, onChange, min, max, step }: {
  label: string;
  value: number;
  display: string;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
}) {
  const btn = "grid size-12 place-items-center rounded-full bg-blush text-cta disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-3 rounded-[18px] bg-cream p-3 pl-4">
      <span className="text-[16px] font-semibold">{label}</span>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - step)} aria-label={`Diminuer : ${label}`}>
          <Minus size={20} />
        </button>
        <span className="w-20 text-center text-[17px] font-extrabold tabular-nums">{display}</span>
        <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + step)} aria-label={`Augmenter : ${label}`}>
          <Plus size={20} />
        </button>
      </div>
    </div>
  );
}

function AdjustSheet({
  initial,
  onClose,
  onSave,
  onReset,
}: {
  initial: Required<PlanAdjustments>;
  onClose: () => void;
  onSave: (v: PlanAdjustments) => void;
  onReset: () => void;
}) {
  const [v, setV] = useState(initial);
  const durations: Temps[] = [10, 15, 20];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#2B1A2E]/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Ajuster mon plan">
      <div className="animate-fade-up w-full max-w-md rounded-t-[28px] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-[28px]">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-extrabold">Ajuster mon plan</h2>
          <button type="button" onClick={onClose} className="grid size-12 place-items-center rounded-full hover:bg-blush" aria-label="Fermer">
            <X size={22} />
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <Stepper
            label="Protéines / jour"
            value={v.proteinesJour}
            display={`${v.proteinesJour} g`}
            min={Math.min(50, initial.proteinesJour)}
            max={Math.max(160, initial.proteinesJour)}
            step={5}
            onChange={(n) => setV({ ...v, proteinesJour: n })}
          />
          <p className="px-1 text-[14px] text-muted">Soit environ {perMeal(v.proteinesJour)} g par repas.</p>
          <Stepper
            label="Séances / semaine"
            value={v.seancesSemaine}
            display={String(v.seancesSemaine)}
            min={2}
            max={5}
            step={1}
            onChange={(n) => setV({ ...v, seancesSemaine: n })}
          />
          <div className="rounded-[18px] bg-cream p-3 pl-4">
            <span className="text-[16px] font-semibold">Durée des séances</span>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Durée des séances">
              {durations.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={v.dureeSeance === d}
                  onClick={() => setV({ ...v, dureeSeance: d })}
                  className={`h-12 rounded-full border-2 text-[16px] font-bold ${v.dureeSeance === d ? "border-cta bg-blush text-cta" : "border-transparent bg-surface"}`}
                >
                  {d} min
                </button>
              ))}
            </div>
          </div>
        </div>
        <Button block className="mt-5" onClick={() => onSave(v)}>
          Enregistrer
        </Button>
        <Button block variant="ghost" onClick={onReset}>
          Revenir au plan recommandé
        </Button>
      </div>
    </div>
  );
}
