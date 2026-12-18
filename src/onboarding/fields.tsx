import { useEffect, useState } from "react";
import { Bell, Check, Minus, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import type { Option } from "./steps";
import { computePlan, type Answers } from "../lib/plan";

/* ---------- Options (grandes cartes cliquables) ---------- */

export function OptionCard({
  option,
  selected,
  disabled,
  multi,
  onClick,
}: {
  option: Option;
  selected: boolean;
  disabled?: boolean;
  multi?: boolean;
  onClick: () => void;
}) {
  const Icon = option.icon;
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-[60px] w-full items-center gap-3.5 rounded-[18px] border-2 px-4 py-3 text-left text-[17px] font-semibold transition-colors disabled:opacity-40 ${
        selected ? "border-cta bg-blush" : "border-transparent bg-cream hover:bg-blush/60"
      }`}
    >
      {Icon && (
        <span className={`grid size-9 shrink-0 place-items-center rounded-full ${selected ? "bg-cta text-white" : "bg-surface text-cta"}`}>
          <Icon size={19} strokeWidth={2} />
        </span>
      )}
      <span className="flex-1 leading-snug">{option.label}</span>
      {multi && (
        <span
          className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${selected ? "border-cta bg-cta text-white" : "border-line bg-surface"}`}
        >
          {selected && <Check size={15} strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}

/** Logique de sélection multiple : max, options exclusives, groupes. */
export function toggleMulti(current: string[], opt: Option, all: Option[], max?: number): string[] {
  if (current.includes(opt.value)) return current.filter((v) => v !== opt.value);
  if (opt.exclusive) return [opt.value];
  let next = current.filter((v) => !all.find((o) => o.value === v)?.exclusive);
  if (opt.group) next = next.filter((v) => all.find((o) => o.value === v)?.group !== opt.group);
  if (max && next.length >= max) return current;
  return [...next, opt.value];
}

/* ---------- Champ numérique (taille, poids, tour de taille) ---------- */

export function NumberField({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  autoFocus,
}: {
  label: string;
  unit: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min: number;
  max: number;
  autoFocus?: boolean;
}) {
  const [raw, setRaw] = useState(value?.toString() ?? "");
  const n = Number(raw.replace(",", "."));
  const invalid = raw !== "" && (Number.isNaN(n) || n < min || n > max);
  return (
    <label className="block">
      <span className="text-[15px] font-semibold text-muted">{label}</span>
      <div
        className={`mt-1.5 flex h-16 items-center rounded-[18px] border-2 bg-cream px-5 focus-within:border-cta ${invalid ? "border-[#c0392b]" : "border-transparent"}`}
      >
        <input
          inputMode="decimal"
          autoFocus={autoFocus}
          value={raw}
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d,.]/g, "").slice(0, 5);
            setRaw(v);
            const num = Number(v.replace(",", "."));
            onChange(v === "" || Number.isNaN(num) || num < min || num > max ? null : Math.round(num * 10) / 10);
          }}
          className="w-full bg-transparent text-[26px] font-bold outline-none placeholder:text-muted/50"
          placeholder="—"
          aria-invalid={invalid}
        />
        <span className="text-[18px] font-semibold text-muted">{unit}</span>
      </div>
      {invalid && (
        <span className="mt-1 block text-[14px] font-medium text-[#c0392b]">
          Entre {min} et {max} {unit}
        </span>
      )}
    </label>
  );
}

/* ---------- Âge ---------- */

export function AgePicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.min(75, Math.max(35, v)));
  const btn = "grid size-14 place-items-center rounded-full bg-blush text-cta disabled:opacity-40";
  return (
    <div className="flex flex-col items-center pt-6">
      <div className="flex items-center gap-8">
        <button type="button" className={btn} onClick={() => set(value - 1)} disabled={value <= 35} aria-label="Diminuer">
          <Minus size={24} />
        </button>
        <div className="w-28 text-center">
          <span className="text-[64px] font-extrabold leading-none tabular-nums">{value}</span>
          <span className="block text-[16px] font-semibold text-muted">ans</span>
        </div>
        <button type="button" className={btn} onClick={() => set(value + 1)} disabled={value >= 75} aria-label="Augmenter">
          <Plus size={24} />
        </button>
      </div>
      <input
        type="range"
        min={35}
        max={75}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-10 w-full accent-[#D81B7F]"
        aria-label="Âge"
      />
      <div className="mt-1 flex w-full justify-between text-[14px] text-muted">
        <span>35</span>
        <span>75</span>
      </div>
    </div>
  );
}

/* ---------- Consentement données de santé ---------- */

export function ConsentField({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="space-y-4">
      <ul className="space-y-2.5 text-[16px]">
        {[
          "Hébergées dans l'Union européenne, chiffrées",
          "Jamais vendues, jamais transmises aux régies publicitaires",
          "Supprimables à tout moment, avec votre compte",
        ].map((t) => (
          <li key={t} className="flex gap-3">
            <Check size={20} className="mt-0.5 shrink-0 text-success" strokeWidth={2.5} />
            {t}
          </li>
        ))}
      </ul>
      <label className={`flex cursor-pointer gap-3.5 rounded-[18px] border-2 p-4 ${checked ? "border-cta bg-blush" : "border-transparent bg-cream"}`}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[#D81B7F]" />
        <span className="text-[16px] leading-snug">
          J'accepte que HORMYX traite mes données de santé (cycle, symptômes, mensurations) dans le seul but de
          personnaliser mon programme.{" "}
          <Link to="/legal/donnees-de-sante" target="_blank" className="font-semibold text-cta underline">
            En savoir plus
          </Link>
        </span>
      </label>
      <p className="text-[14px] text-muted">Vous pourrez retirer votre accord à tout moment depuis votre profil.</p>
    </div>
  );
}

/* ---------- Illustration tour de taille ---------- */

export function WaistIllustration() {
  return (
    <figure className="flex items-center justify-center gap-5 rounded-[20px] bg-cream py-4">
      <svg viewBox="0 0 120 160" className="h-36" aria-hidden="true">
        <defs>
          <linearGradient id="hx-waist" x1="0" x2="1">
            <stop offset="0" stopColor="#FF8C2E" />
            <stop offset=".5" stopColor="#FF5A5A" />
            <stop offset="1" stopColor="#EE0F8C" />
          </linearGradient>
        </defs>
        <path
          d="M30 4 C30 24 22 40 26 60 C29 74 22 92 18 112 C15 128 16 146 18 158 L102 158 C104 146 105 128 102 112 C98 92 91 74 94 60 C98 40 90 24 90 4"
          fill="#FFF0E3"
          stroke="#e9cfc2"
          strokeWidth="2"
        />
        <circle cx="60" cy="84" r="2.5" fill="#b9978a" />
        <ellipse cx="60" cy="84" rx="38" ry="8" fill="none" stroke="url(#hx-waist)" strokeWidth="4" strokeDasharray="6 4" />
      </svg>
      <figcaption className="max-w-[150px] text-[15px] font-semibold leading-snug">
        Mètre ruban <span className="text-cta">au niveau du nombril</span>, debout, en expirant.
      </figcaption>
    </figure>
  );
}

/* ---------- Projection (illustrative) ---------- */

export function ProjectionChart() {
  return (
    <figure className="rounded-[20px] bg-cream p-5">
      <figcaption className="mb-2 text-[15px] font-bold">Tour de taille</figcaption>
      <svg viewBox="0 0 320 190" className="w-full" role="img" aria-label="Illustration : avec HORMYX, le tour de taille a tendance à diminuer ; sans changement, il a tendance à augmenter.">
        <defs>
          <linearGradient id="hx-proj" x1="0" x2="1">
            <stop offset="0" stopColor="#FF8C2E" />
            <stop offset=".5" stopColor="#FF5A5A" />
            <stop offset="1" stopColor="#EE0F8C" />
          </linearGradient>
        </defs>
        <line x1="20" y1="168" x2="305" y2="168" stroke="#e8dce2" strokeWidth="2" />
        <path d="M24 95 C110 92 200 78 300 50" fill="none" stroke="#b9acb6" strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
        <path d="M24 95 C100 100 170 128 300 140" fill="none" stroke="url(#hx-proj)" strokeWidth="5" strokeLinecap="round" />
        <circle cx="24" cy="95" r="6" fill="#2B1A2E" />
        <circle cx="300" cy="140" r="6" fill="#EE0F8C" />
        <text x="296" y="40" textAnchor="end" fontSize="12" fontWeight="700" fill="#7D6E7B" fontFamily="Plus Jakarta Sans Variable">Sans changement</text>
        <text x="296" y="158" textAnchor="end" fontSize="12" fontWeight="800" fill="#D81B7F" fontFamily="Plus Jakarta Sans Variable">Avec HORMYX</text>
        <text x="20" y="186" fontSize="11" fontWeight="600" fill="#7D6E7B" fontFamily="Plus Jakarta Sans Variable">Aujourd'hui</text>
        <text x="305" y="186" textAnchor="end" fontSize="11" fontWeight="600" fill="#7D6E7B" fontFamily="Plus Jakarta Sans Variable">Dans quelques mois</text>
      </svg>
      <p className="mt-3 text-[14px] leading-snug text-muted">
        Illustration, pas une promesse : chaque corps évolue à son rythme. La régularité des 3 gestes fait la différence.
      </p>
    </figure>
  );
}

/* ---------- Rappels ---------- */

export function NotificationsField({
  value,
  onChange,
}: {
  value: Answers["rappels"];
  onChange: (v: Answers["rappels"]) => void;
}) {
  const supported = typeof window !== "undefined" && "Notification" in window;
  return (
    <div className="space-y-5">
      <div className="mx-auto grid size-24 place-items-center rounded-full bg-blush text-cta">
        <Bell size={42} />
      </div>
      <label className="block">
        <span className="text-[15px] font-semibold text-muted">Heure du rappel</span>
        <input
          type="time"
          value={value.heure}
          onChange={(e) => onChange({ ...value, heure: e.target.value })}
          className="mt-1.5 h-16 w-full rounded-[18px] border-2 border-transparent bg-cream px-5 text-[24px] font-bold outline-none focus:border-cta"
        />
      </label>
      {!supported && (
        <p className="text-[14px] text-muted">
          Votre navigateur ne gère pas les notifications. Vous recevrez votre rappel par email.
        </p>
      )}
    </div>
  );
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  try {
    const r = await Notification.requestPermission();
    return r === "granted";
  } catch {
    return false;
  }
}

/* ---------- Génération du plan (étapes réelles, pas de faux pourcentage) ---------- */

const DIET_LABEL: Record<string, string> = {
  tout: "de tout",
  peu_viande: "peu de viande",
  vegetarienne: "végétarienne",
  sans_lactose: "sans lactose",
  sans_gluten: "sans gluten",
};

export function Generating({ answers, onDone }: { answers: Answers; onDone: () => void }) {
  const plan = computePlan(answers);
  const diet = answers.alimentation.map((d) => DIET_LABEL[d]).join(", ") || "de tout";
  const steps = [
    `Objectif protéines : ${plan.proteinesJour} g par jour`,
    `Niveau de séance : ${plan.niveau === "debutante" ? "débutante" : "intermédiaire"}, ${plan.dureeSeance} min`,
    `Sélection des repas : alimentation ${diet}`,
    `Vos 3 priorités : profil « ${plan.profil.nom} »`,
  ];
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done >= steps.length) {
      const t = setTimeout(onDone, 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDone((d) => d + 1), 950);
    return () => clearTimeout(t);
  }, [done, steps.length, onDone]);

  return (
    <ul className="space-y-3" aria-live="polite">
      {steps.map((s, i) => {
        const state = i < done ? "done" : i === done ? "active" : "todo";
        return (
          <li
            key={s}
            className={`flex min-h-[60px] items-center gap-3.5 rounded-[18px] px-4 transition-colors ${state === "done" ? "bg-blush" : "bg-cream"}`}
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full ${
                state === "done" ? "bg-cta text-white" : state === "active" ? "border-[3px] border-cta border-t-transparent animate-spin" : "border-2 border-line"
              }`}
            >
              {state === "done" && <Check size={17} strokeWidth={3} />}
            </span>
            <span className={`text-[16px] font-semibold ${state === "todo" ? "text-muted" : ""}`}>{s}</span>
          </li>
        );
      })}
    </ul>
  );
}
