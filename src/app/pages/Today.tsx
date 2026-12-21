import { Link, useNavigate } from "react-router-dom";
import {
  Award,
  CalendarCheck,
  Camera,
  Check,
  ChevronRight,
  Compass,
  Dumbbell,
  HeartPulse,
  Lightbulb,
  Sparkles,
} from "lucide-react";
import { ProteinRing } from "../../components/ProteinRing";
import { useAppData } from "../AppData";
import { frenchDate } from "../dates";
import { PhotoPicker } from "../PhotoPicker";
import { PageHeader } from "../ui";
import { SESSIONS } from "../workout";

function ActionCard({
  to,
  icon,
  title,
  subtitle,
  done,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  done?: boolean;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-[76px] items-center gap-4 rounded-[20px] bg-surface p-4 shadow-soft active:scale-[.99]"
    >
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-full ${done ? "bg-success text-white" : "bg-blush text-cta"}`}
      >
        {done ? <Check size={22} strokeWidth={3} /> : icon}
      </span>
      <span className="flex-1">
        <span className="block text-[17px] font-bold leading-tight">
          {title}
        </span>
        <span className="block text-[14px] text-muted">{subtitle}</span>
      </span>
      <ChevronRight size={20} className="text-muted" />
    </Link>
  );
}

function RecapCard({
  titre,
  data,
}: NonNullable<ReturnType<typeof useAppData>["recap"]>) {
  const stats: Array<[string, string]> = [
    [`${data.seances}/${data.objectifSeances}`, "séances"],
    [`${data.joursActifs}/7`, "jours actifs"],
    [
      data.proteinesMoy === null ? "–" : `${data.proteinesMoy} g`,
      "protéines / jour",
    ],
  ];
  return (
    <section
      className="mt-4 rounded-[20px] bg-surface p-5 shadow-soft"
      aria-labelledby="recap-titre"
    >
      <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.1em] text-cta">
        <CalendarCheck size={16} aria-hidden="true" /> Bilan
      </p>
      <h2 id="recap-titre" className="mt-1 text-[20px] font-extrabold">
        {titre}
      </h2>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {stats.map(([v, l]) => (
          <div key={l} className="rounded-[14px] bg-cream px-1 py-3">
            <dt className="sr-only">{l}</dt>
            <dd className="text-[18px] font-extrabold">{v}</dd>
            <dd className="text-[12px] font-semibold text-muted">{l}</dd>
          </div>
        ))}
      </dl>
      {data.progres.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {data.progres.map((p) => (
            <li key={p} className="flex gap-2 text-[16px] font-medium">
              <Check
                size={20}
                strokeWidth={3}
                className="mt-0.5 shrink-0 text-success"
                aria-hidden="true"
              />
              {p}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 rounded-[16px] bg-blush p-4">
        <p className="text-[14px] font-bold text-cta">
          Le seul ajustement de la semaine
        </p>
        <p className="mt-1 text-[16px] font-medium leading-relaxed">
          {data.ajustement}
        </p>
      </div>
    </section>
  );
}

export default function Today() {
  const d = useAppData();
  const navigate = useNavigate();
  const plan = d.plan!;
  const target = plan.plan.proteinesJour;
  const left = Math.max(0, target - d.proteinsToday);
  const session = SESSIONS[d.nextType];

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={plan.answers.prenom ? `Bonjour ${plan.answers.prenom}` : "Bonjour"}
        subtitle={frenchDate(d.today)}
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <p className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[14px] font-bold shadow-soft">
          <Sparkles size={16} className="text-cta" />
          {d.activeDays === 0
            ? "Premier jour actif du mois à venir"
            : `${d.activeDays} jour${d.activeDays > 1 ? "s" : ""} actif${d.activeDays > 1 ? "s" : ""} ce mois-ci`}
        </p>
        {d.newBadge && (
          <Link
            to="/app/suivi#badges"
            className="inline-flex min-h-9 items-center gap-2 rounded-full bg-blush px-3.5 py-1.5 text-[14px] font-bold text-cta"
          >
            <Award size={16} aria-hidden="true" /> Nouveau badge :{" "}
            {d.newBadge.titre}
          </Link>
        )}
      </div>

      <Link
        to="/app/assiette"
        className="mt-4 flex items-center gap-5 rounded-[20px] bg-surface p-5 shadow-soft"
        aria-label="Protéines du jour, voir mon assiette"
      >
        <ProteinRing value={d.proteinsToday} max={target} size={112}>
          <span className="text-[28px] font-extrabold leading-none">
            {d.proteinsToday}
          </span>
          <span className="text-[13px] font-semibold text-muted">
            / {target} g
          </span>
        </ProteinRing>
        <div className="flex-1">
          <p className="text-[17px] font-bold">Protéines du jour</p>
          <p className="mt-1 text-[15px] leading-snug text-muted">
            {left === 0
              ? "Objectif atteint, bravo !"
              : d.proteinsToday === 0
                ? `Visez environ ${plan.plan.proteinesRepas} g à chaque repas.`
                : `Encore ${left} g pour atteindre votre objectif.`}
          </p>
        </div>
      </Link>

      <div className="mt-4 space-y-3">
        <PhotoPicker
          onPick={(photo) => navigate("/app/assiette", { state: { photo } })}
          className="flex min-h-[76px] items-center gap-4 rounded-[20px] bg-surface p-4 shadow-soft active:scale-[.99]"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-cta-gradient text-white">
            <Camera size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[17px] font-bold leading-tight">
              Scanner mon repas
            </span>
            <span className="block text-[14px] text-muted">
              {d.mealsToday.length
                ? `${d.mealsToday.length} repas noté${d.mealsToday.length > 1 ? "s" : ""} aujourd'hui`
                : "Une photo, et c'est noté"}
            </span>
          </span>
          <ChevronRight size={20} className="text-muted" />
        </PhotoPicker>
        <ActionCard
          to="/app/seances"
          icon={<Dumbbell size={22} />}
          title={d.workoutToday ? "Séance faite" : "Ma séance"}
          subtitle={
            d.workoutToday
              ? `${SESSIONS[d.workoutToday.type].name} · ${d.workoutToday.duree_min} min`
              : `${plan.plan.dureeSeance} min · ${session.name.toLowerCase()}`
          }
          done={Boolean(d.workoutToday)}
        />
        <ActionCard
          to="/app/suivi"
          icon={<HeartPulse size={22} />}
          title={d.checkinToday ? "Check-in fait" : "Mon check-in"}
          subtitle={
            d.checkinToday ? "Modifiable jusqu'à ce soir" : "10 secondes"
          }
          done={Boolean(d.checkinToday)}
        />
      </div>

      {d.recap && <RecapCard {...d.recap} />}

      <section
        className="mt-4 rounded-[20px] bg-surface p-5 shadow-soft"
        aria-labelledby="focus-titre"
      >
        <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.1em] text-cta">
          <Compass size={16} aria-hidden="true" /> Focus du mois
        </p>
        <h2 id="focus-titre" className="mt-1 text-[19px] font-extrabold">
          {d.focus.titre}
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          {d.focus.pourquoi}
        </p>
        <p className="mt-2 text-[16px] font-medium leading-relaxed">
          {d.focus.action}
        </p>
      </section>

      <section className="mt-4 rounded-[20px] bg-peach p-5">
        <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.1em] text-[#8d4a12] dark:text-orange">
          <Lightbulb size={16} /> Conseil du jour
        </p>
        <p className="mt-2 text-[16px] font-medium leading-relaxed">{d.tip}</p>
      </section>

      <p className="mt-4 text-center text-[14px] font-semibold text-muted">
        {d.weekWorkouts} / {plan.plan.seancesSemaine} séances cette semaine
      </p>
    </div>
  );
}
