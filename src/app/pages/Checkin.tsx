import { useState } from "react";
import { Cookie, Flame, Moon, Pencil, Sun, Zap } from "lucide-react";
import { Button } from "../../components/Button";
import { useAppData } from "../AppData";
import { addDays, parseDay } from "../dates";
import { TRIGGERS, type CheckinRow, type TriggerId } from "../repo";
import { Badges, DoctorReport, Evolution, Insights, WeeklyCheck } from "../SuiviSections";
import { Card, ErrorNote, PageHeader, Scale } from "../ui";

type Values = Omit<CheckinRow, "day">;
type ScaleKey = "energie" | "sommeil" | "bouffees" | "humeur" | "fringales";

const SCALES: { key: ScaleKey; label: string; icon: React.ReactNode; low: string; high: string }[] = [
  { key: "energie", label: "Énergie", icon: <Zap size={18} />, low: "Épuisée", high: "En forme" },
  { key: "sommeil", label: "Sommeil", icon: <Moon size={18} />, low: "Très mauvais", high: "Très bon" },
  { key: "bouffees", label: "Bouffées de chaleur", icon: <Flame size={18} />, low: "Aucune", high: "Très fréquentes" },
  { key: "humeur", label: "Humeur", icon: <Sun size={18} />, low: "Morose", high: "Très bonne" },
  { key: "fringales", label: "Fringales", icon: <Cookie size={18} />, low: "Aucune", high: "Très fortes" },
];

function Form({ initial, onSaved }: { initial: CheckinRow | null; onSaved: () => void }) {
  const d = useAppData();
  const [v, setV] = useState<Partial<Values>>(initial ?? { declencheurs: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const complete = SCALES.every((s) => typeof v[s.key] === "number");

  const toggle = (id: TriggerId) => {
    const cur = v.declencheurs ?? [];
    setV({ ...v, declencheurs: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const submit = async () => {
    if (!complete) return;
    setBusy(true);
    setError("");
    try {
      await d.saveCheckin(v as Values);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-4 space-y-5">
      {SCALES.map((s) => (
        <Scale key={s.key} label={s.label} icon={s.icon} low={s.low} high={s.high} value={v[s.key] ?? null} onChange={(n) => setV({ ...v, [s.key]: n })} />
      ))}
      <fieldset>
        <legend className="text-[16px] font-bold">Aujourd'hui, il y a eu…</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {TRIGGERS.map((t) => {
            const on = v.declencheurs?.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t.id)}
                className={`min-h-12 rounded-full border-2 px-4 text-[15px] font-semibold ${on ? "border-cta bg-blush text-cta" : "border-transparent bg-cream"}`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button block arrow onClick={submit} disabled={!complete || busy}>
        {busy ? "Enregistrement…" : "Enregistrer"}
      </Button>
      {!complete && <p className="-mt-2 text-center text-[14px] text-muted">Une note par ligne, c'est tout.</p>}
    </Card>
  );
}

const LEVEL_DOT = ["", "bg-blush", "bg-[#F4A9CB]", "bg-[#EE5BA6]", "bg-[#D81B7F]", "bg-[#9E0F5C]"];

function Week() {
  const d = useAppData();
  const days = Array.from({ length: 7 }, (_, i) => addDays(d.today, i - 6));
  const rows: { key: ScaleKey; label: string }[] = [
    { key: "energie", label: "Énergie" },
    { key: "sommeil", label: "Sommeil" },
    { key: "bouffees", label: "Bouffées" },
  ];
  return (
    <Card className="mt-4">
      <h2 className="text-[17px] font-bold">Vos 7 derniers jours</h2>
      <table className="mt-3 w-full table-fixed text-center">
        <thead>
          <tr>
            <th className="w-24" />
            {days.map((day) => (
              <th key={day} className="text-[12px] font-semibold capitalize text-muted">
                {parseDay(day).toLocaleDateString("fr-FR", { weekday: "narrow" })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th className="py-1.5 text-left text-[13px] font-semibold">{r.label}</th>
              {days.map((day) => {
                const c = d.checkins.find((x) => x.day === day);
                const n = c?.[r.key];
                return (
                  <td key={day} className="py-1.5">
                    <span
                      className={`mx-auto block size-6 rounded-full ${n ? LEVEL_DOT[n] : "border-2 border-dashed border-line"}`}
                      title={n ? `${r.label} : ${n}/5` : "Pas de check-in"}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[13px] text-muted">Plus la couleur est foncée, plus la note est élevée.</p>
    </Card>
  );
}

export default function Checkin() {
  const d = useAppData();
  const [editing, setEditing] = useState(!d.checkinToday);
  const done = d.checkinToday;

  return (
    <div className="animate-fade-up">
      <PageHeader title="Suivi" subtitle="Mon check-in du jour" />
      {editing || !done ? (
        <Form initial={done} onSaved={() => setEditing(false)} />
      ) : (
        <Card className="mt-4">
          <p className="text-[17px] font-bold">Check-in enregistré, merci.</p>
          <p className="mt-1 text-[15px] text-muted">
            {done.declencheurs.length
              ? `Noté aujourd'hui : ${done.declencheurs.map((id) => TRIGGERS.find((t) => t.id === id)?.label.toLowerCase()).join(", ")}.`
              : "Aucun déclencheur noté aujourd'hui."}{" "}
            Ces notes serviront à repérer ce qui influence vos bouffées et votre énergie.
          </p>
          <Button variant="soft" block className="mt-4" onClick={() => setEditing(true)}>
            <Pencil size={17} /> Modifier
          </Button>
        </Card>
      )}
      <Week />
      <WeeklyCheck />
      <Insights />
      <Evolution />
      <Badges />
      <DoctorReport />
    </div>
  );
}
