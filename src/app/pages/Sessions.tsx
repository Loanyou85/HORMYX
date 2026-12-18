import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BatteryLow, Check, Play, TrendingUp } from "lucide-react";
import { Button } from "../../components/Button";
import { useAppData } from "../AppData";
import { addDays, daysBetween } from "../dates";
import { Figure } from "../Figure";
import { Card, PageHeader } from "../ui";
import { buildWorkout, MAX_LEVEL, SESSIONS, type SessionType } from "../workout";

type Minutes = 10 | 15 | 20;

export default function Sessions() {
  const navigate = useNavigate();
  const d = useAppData();
  const plan = d.plan!.plan;
  const [minutes, setMinutes] = useState<Minutes>(plan.dureeSeance);
  const [fatigue, setFatigue] = useState(false);
  const type: SessionType = fatigue ? "doux" : d.nextType;
  const w = buildWorkout(type, minutes, d.level);

  // Prochain palier : fin du bloc de 2 semaines en cours
  const elapsed = Math.max(0, daysBetween(d.startDay, d.today));
  const nextStep = 14 - (elapsed % 14);
  const blockStart = addDays(d.startDay, elapsed - (elapsed % 14));
  const doneInBlock = d.workouts.filter((x) => x.done_on >= blockStart).length;
  const needed = Math.ceil(plan.seancesSemaine * 1.5);

  const start = () => navigate(`/app/seance?type=${type}&min=${w.minutes}`);

  return (
    <div className="animate-fade-up">
      <PageHeader title="Séances" subtitle={`Niveau ${d.level} sur ${MAX_LEVEL}`} />

      {d.workoutToday && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[15px] font-semibold shadow-soft">
          <span className="grid size-7 place-items-center rounded-full bg-success text-white">
            <Check size={16} strokeWidth={3} />
          </span>
          Séance du jour faite. Une autre ? Elle compte aussi.
        </p>
      )}

      <Card className="mt-4">
        <p className="text-[13px] font-bold uppercase tracking-[0.1em] text-cta">{fatigue ? "Jour de fatigue" : "Séance du jour"}</p>
        <h2 className="mt-1 text-[24px] font-extrabold leading-tight">{w.name}</h2>
        <p className="text-[15px] text-muted">
          {SESSIONS[type].short} · {w.minutes} min · sans matériel
        </p>

        {!fatigue && (
          <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Durée">
            {([10, 15, 20] as Minutes[]).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={minutes === m}
                onClick={() => setMinutes(m)}
                className={`h-12 rounded-full border-2 text-[16px] font-bold ${minutes === m ? "border-cta bg-blush text-cta" : "border-transparent bg-cream"}`}
              >
                {m} min
              </button>
            ))}
          </div>
        )}

        <ul className="mt-5 space-y-2.5">
          {w.circuit.map((c) => (
            <li key={c.exercise.id} className="flex items-center gap-3 rounded-2xl bg-cream p-2 pr-3">
              <span className="w-[72px] shrink-0 rounded-xl bg-surface">
                <Figure exercise={c.exercise} frozenAt={0.55} className="h-[58px] w-full" />
              </span>
              <span>
                <span className="block text-[16px] font-bold leading-tight">{c.name}</span>
                <span className="block text-[14px] text-muted">{c.target}</span>
              </span>
            </li>
          ))}
        </ul>

        <Button block arrow className="mt-5" onClick={start}>
          <span className="inline-flex items-center gap-2">
            <Play size={18} fill="currentColor" /> Commencer
          </span>
        </Button>
      </Card>

      <button
        type="button"
        onClick={() => setFatigue((f) => !f)}
        aria-pressed={fatigue}
        className={`mt-4 flex min-h-16 w-full items-center gap-3 rounded-[20px] px-5 text-left shadow-soft ${fatigue ? "bg-blush" : "bg-surface"}`}
      >
        <BatteryLow size={22} className="shrink-0 text-cta" />
        <span className="flex-1">
          <span className="block text-[16px] font-bold">{fatigue ? "Revenir à la séance prévue" : "Jour de fatigue ?"}</span>
          {!fatigue && <span className="block text-[14px] text-muted">Une séance douce de 10 min, qui compte aussi.</span>}
        </span>
      </button>

      <Card className="mt-4">
        <p className="flex items-center gap-2 text-[16px] font-bold">
          <TrendingUp size={19} className="text-cta" /> Votre progression
        </p>
        {d.level >= MAX_LEVEL ? (
          <p className="mt-2 text-[15px] text-muted">Vous êtes au niveau maximum. Continuez à ce rythme.</p>
        ) : (
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Passage au niveau {d.level + 1} dans {nextStep} jour{nextStep > 1 ? "s" : ""} si vous faites {needed} séances sur ces 2 semaines.{" "}
            <strong className="text-ink">
              {Math.min(doneInBlock, needed)} / {needed}
            </strong>{" "}
            pour l'instant.
          </p>
        )}
      </Card>
    </div>
  );
}
