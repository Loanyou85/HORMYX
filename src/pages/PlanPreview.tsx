import { CalendarDays, Dumbbell, Sparkles, Target } from "lucide-react";
import { excludedTags, fits, IDEAS, type Moment } from "../app/foods";
import { ex } from "../app/exercises";
import { SESSIONS } from "../app/workout";
import type { MyPlan } from "../lib/access";

const DAY: { moment: Moment; label: string }[] = [
  { moment: "petit_dej", label: "Petit-déjeuner" },
  { moment: "dejeuner", label: "Déjeuner" },
  { moment: "diner", label: "Dîner" },
];

function Card({ icon: Icon, eyebrow, children }: { icon: typeof Target; eyebrow: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] bg-surface p-5 shadow-soft">
      <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.1em] text-cta">
        <Icon size={16} /> {eyebrow}
      </p>
      {children}
    </section>
  );
}

/**
 * Aperçu du plan AVANT le paiement : ce qu'elle va recevoir, calculé à partir de ses réponses.
 * Le suivi au quotidien (séances guidées, scan, journal, coach, rapport) reste dans l'app.
 */
export function PlanPreview({ data }: { data: MyPlan }) {
  const { plan, answers } = data;
  const excluded = excludedTags(answers.alimentation);
  const day = DAY.map((d) => ({ ...d, idea: IDEAS.find((i) => i.moment === d.moment && fits(i, excluded)) })).filter((d) => d.idea);
  const session = SESSIONS.bas;
  const exercises = session.exercises.slice(0, 4).map((id) => ex(id).name);

  return (
    <div className="mt-6 space-y-4">
      <Card icon={Sparkles} eyebrow="Votre profil">
        <p className="mt-1.5 text-[22px] font-extrabold leading-tight">{plan.profil.nom}</p>
        <p className="mt-1.5 text-[16px] leading-relaxed text-ink/75">{plan.profil.description}</p>
      </Card>

      <Card icon={Target} eyebrow="Votre repère protéines">
        <div className="mt-3 flex items-center gap-4">
          <div className="bg-brand grid size-[84px] shrink-0 place-items-center rounded-full p-[9px]">
            <div className="grid size-full place-items-center rounded-full bg-surface">
              <span className="text-[24px] font-extrabold leading-none">{plan.proteinesJour}</span>
              <span className="-mt-3 text-[12px] font-semibold text-muted">g / jour</span>
            </div>
          </div>
          <p className="text-[16px] leading-snug">
            Environ <strong>{plan.proteinesRepas} g à chaque repas</strong>, pour garder votre muscle.
          </p>
        </div>
      </Card>

      <Card icon={Target} eyebrow="Vos 3 priorités">
        <ol className="mt-3 space-y-3">
          {plan.priorites.slice(0, 3).map((p, i) => (
            <li key={p.id} className="flex gap-3">
              <span className="bg-brand grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white">{i + 1}</span>
              <span>
                <span className="block text-[16px] font-bold leading-snug">{p.titre}</span>
                <span className="block text-[15px] leading-snug text-muted">{p.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <Card icon={Dumbbell} eyebrow={`Exemple de séance · ${plan.dureeSeance} min`}>
        <p className="mt-1.5 text-[18px] font-extrabold">{session.name}</p>
        <p className="text-[15px] text-muted">À la maison, sans matériel, au niveau {plan.niveau === "debutante" ? "débutante" : "intermédiaire"}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {exercises.map((e) => (
            <li key={e} className="rounded-full bg-cream px-3 py-1.5 text-[14px] font-semibold">
              {e}
            </li>
          ))}
        </ul>
      </Card>

      {day.length > 0 && (
        <Card icon={CalendarDays} eyebrow="Exemple de journée">
          <ul className="mt-3 space-y-2.5">
            {day.map((d) => (
              <li key={d.moment} className="flex items-start justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0">
                <span>
                  <span className="block text-[13px] font-bold uppercase tracking-[0.06em] text-muted">{d.label}</span>
                  <span className="block text-[16px] font-semibold leading-snug">{d.idea!.name}</span>
                </span>
                <span className="shrink-0 text-[15px] font-bold text-cta">≈ {d.idea!.g} g</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">Quantités indicatives, adaptées à votre alimentation.</p>
        </Card>
      )}
    </div>
  );
}
