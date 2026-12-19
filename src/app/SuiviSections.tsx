import { useEffect, useMemo, useRef, useState } from "react";
import { Award, Download, FileText, Lightbulb, Lock, Pencil, Ruler, Share2, Timer, TrendingUp } from "lucide-react";
import { Button } from "../components/Button";
import { track } from "../lib/analytics";
import { useAppData } from "./AppData";
import { weekStart } from "./dates";
import { checkinsLast28, computeInsights, fr1, lastWeeks, METRICS, weeklyAverages, weeklyMeasures } from "./insights";
import { LineChart, shortWeek } from "./LineChart";
import { Card, ErrorNote } from "./ui";

const inputCls = "h-14 w-full rounded-[16px] border-2 border-line bg-surface px-4 text-[18px] font-bold outline-none focus:border-cta";
const parseNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
const frNum = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

/* ------------------------------------------------------------------ */
/* Bilan de la semaine : tour de taille, poids (facultatif), force     */
/* ------------------------------------------------------------------ */

function Chrono30({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => void (timer.current && window.clearInterval(timer.current)), []);
  const start = () => {
    const end = Date.now() + 30_000;
    setLeft(30);
    navigator.vibrate?.(80);
    timer.current = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        window.clearInterval(timer.current!);
        navigator.vibrate?.([200, 100, 200]);
        onDone();
      }
    }, 200);
  };
  return (
    <button type="button" onClick={start} disabled={left !== null && left > 0} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-blush px-4 text-[15px] font-bold text-cta disabled:opacity-90">
      <Timer size={18} />
      {left === null ? "Lancer le chrono 30 s" : left > 0 ? `${left} s…` : "Terminé ! Notez votre nombre"}
    </button>
  );
}

export function WeeklyCheck() {
  const d = useAppData();
  const done = d.weeklyThisWeek;
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [tour, setTour] = useState(frNum(done?.tour_taille_cm));
  const [poids, setPoids] = useState(frNum(done?.poids_kg));
  const [force, setForce] = useState(frNum(done?.force_reps));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const forceRef = useRef<HTMLInputElement>(null);

  const t = parseNum(tour);
  const p = parseNum(poids);
  const f = parseNum(force);
  const valid = t !== null && t >= 40 && t <= 200 && (p === null || (p >= 30 && p <= 250)) && (f === null || (Number.isInteger(f) && f >= 0 && f <= 100));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      await d.saveWeekly({ tour_taille_cm: Math.round(t! * 10) / 10, poids_kg: p === null ? null : Math.round(p * 10) / 10, force_reps: f });
      track("weekly_check_done");
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  };

  if (done && !editing) {
    return (
      <Card className="mt-4">
        <p className="flex items-center gap-2 text-[17px] font-bold">
          <Ruler size={19} className="text-cta" /> Bilan de la semaine fait
        </p>
        <p className="mt-1 text-[15px] text-muted">
          Tour de taille {fr1(done.tour_taille_cm)} cm
          {done.poids_kg !== null && ` · ${fr1(done.poids_kg)} kg`}
          {done.force_reps !== null && ` · ${done.force_reps} assis-debout en 30 s`}
        </p>
        <Button variant="soft" block className="mt-3" onClick={() => setEditing(true)}>
          <Pencil size={17} /> Modifier
        </Button>
      </Card>
    );
  }

  if (!done && !open) {
    return (
      <Card className="mt-4">
        <h2 className="flex items-center gap-2 text-[17px] font-bold">
          <Ruler size={19} className="text-cta" /> Bilan de la semaine
        </h2>
        <p className="mt-1 text-[15px] text-muted">Tour de taille, et si vous le souhaitez poids et test de force. 2 minutes.</p>
        <Button variant="soft" block className="mt-3" onClick={() => setOpen(true)}>
          Faire mon bilan
        </Button>
      </Card>
    );
  }

  return (
    <Card className="mt-4">
      <h2 className="flex items-center gap-2 text-[17px] font-bold">
        <Ruler size={19} className="text-cta" /> Bilan de la semaine
      </h2>
      <p className="mt-1 text-[15px] text-muted">2 minutes, une fois par semaine, idéalement le même jour et le matin.</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div>
          <label htmlFor="wk-tour" className="text-[16px] font-bold">
            Tour de taille (cm)
          </label>
          <p className="text-[14px] text-muted">Mètre ruban au niveau du nombril, sans serrer, en expirant.</p>
          <input id="wk-tour" inputMode="decimal" value={tour} onChange={(e) => setTour(e.target.value.replace(/[^\d,.]/g, "").slice(0, 5))} className={`mt-2 ${inputCls}`} placeholder="Ex. : 91,5" />
        </div>
        <div>
          <label htmlFor="wk-poids" className="text-[16px] font-bold">
            Poids (kg) <span className="font-semibold text-muted">facultatif</span>
          </label>
          <input id="wk-poids" inputMode="decimal" value={poids} onChange={(e) => setPoids(e.target.value.replace(/[^\d,.]/g, "").slice(0, 5))} className={`mt-2 ${inputCls}`} />
        </div>
        <div>
          <label htmlFor="wk-force" className="text-[16px] font-bold">
            Test de force <span className="font-semibold text-muted">facultatif</span>
          </label>
          <p className="text-[14px] text-muted">Assise sur une chaise, bras croisés : combien de fois vous levez-vous en 30 secondes ?</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <input
              id="wk-force"
              ref={forceRef}
              inputMode="numeric"
              value={force}
              onChange={(e) => setForce(e.target.value.replace(/\D/g, "").slice(0, 3))}
              className="h-14 w-24 rounded-[16px] border-2 border-line bg-surface px-4 text-[18px] font-bold outline-none focus:border-cta"
            />
            <Chrono30 onDone={() => forceRef.current?.focus()} />
          </div>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" block arrow disabled={!valid || busy}>
          {busy ? "Enregistrement…" : "Enregistrer mon bilan"}
        </Button>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Évolution : petits graphiques, 4 ou 12 semaines                    */
/* ------------------------------------------------------------------ */

export function Evolution() {
  const d = useAppData();
  const [span, setSpan] = useState<4 | 12>(4);
  const weeks = useMemo(() => lastWeeks(d.today, span), [d.today, span]);
  const avgs = useMemo(() => weeklyAverages(d.checkins, weeks), [d.checkins, weeks]);
  const answers = d.plan!.answers;
  const measures = useMemo(
    () => weeklyMeasures(d.weekly, weeks, answers.tourTailleCm ? { week: weekStart(d.startDay), tour: answers.tourTailleCm, poids: answers.poidsKg ?? 0 } : undefined),
    [d.weekly, weeks, d.startDay, answers],
  );
  const hasCheckins = avgs.some((a) => a.n > 0);
  const tourVals = measures.map((m) => m.tour);
  const poidsVals = measures.map((m) => (m.poids ? m.poids : null));
  const forceVals = measures.map((m) => m.force);
  const range = (vals: (number | null)[]): [number, number] => {
    const ok = vals.filter((v): v is number => v !== null);
    return [Math.floor(Math.min(...ok) - 2), Math.ceil(Math.max(...ok) + 2)];
  };
  const measureChart = (title: string, vals: (number | null)[], unit: string, decimals: number) => {
    if (!vals.some((v) => v !== null)) return null;
    const [lo, hi] = range(vals);
    return <LineChart title={title} points={weeks.map((week, i) => ({ week, value: vals[i] }))} domain={[lo, hi]} ticks={[lo, Math.round((lo + hi) / 2), hi]} unit={unit} decimals={decimals} connectGaps />;
  };

  return (
    <Card className="mt-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 whitespace-nowrap text-[17px] font-bold">
          <TrendingUp size={19} className="text-cta" /> Mon évolution
        </h2>
        <div className="grid shrink-0 grid-cols-2 gap-1 rounded-full bg-cream p-1" role="radiogroup" aria-label="Période">
          {([4, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={span === n}
              onClick={() => setSpan(n)}
              className={`min-h-10 whitespace-nowrap rounded-full px-3 text-[14px] font-bold ${span === n ? "bg-surface text-cta shadow-soft" : "text-muted"}`}
            >
              {n} sem.
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[14px] text-muted">Moyenne de vos notes par semaine. Touchez une courbe pour lire une semaine.</p>

      {!hasCheckins ? (
        <p className="mt-4 rounded-2xl bg-cream p-4 text-[15px]">Vos courbes apparaîtront dès vos premiers check-ins.</p>
      ) : (
        <div className="mt-4 space-y-5">
          {METRICS.map((m) => (
            <LineChart key={m.key} title={m.label} points={avgs.map((a) => ({ week: a.week, value: a[m.key] }))} domain={[1, 5]} ticks={[1, 3, 5]} unit="/ 5" />
          ))}
        </div>
      )}
      <div className="mt-5 space-y-5">
        {measureChart("Tour de taille", tourVals, "cm", 1)}
        {measureChart("Poids", poidsVals, "kg", 1)}
        {measureChart("Assis-debout en 30 s", forceVals, "fois", 0)}
      </div>

      <details className="mt-5 rounded-2xl bg-cream p-4">
        <summary className="cursor-pointer text-[15px] font-bold">Voir les valeurs en tableau</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[13px] tabular-nums">
            <thead>
              <tr className="text-muted">
                <th className="py-1 pr-2 font-semibold">Semaine du</th>
                <th className="pr-2 font-semibold">Jours</th>
                {METRICS.map((m) => (
                  <th key={m.key} className="pr-2 font-semibold">
                    {m.label.split(" ")[0]}
                  </th>
                ))}
                <th className="pr-2 font-semibold">Taille</th>
                <th className="font-semibold">Poids</th>
              </tr>
            </thead>
            <tbody>
              {avgs.map((a, i) => (
                <tr key={a.week} className="border-t border-line">
                  <td className="py-1.5 pr-2">{shortWeek(a.week)}</td>
                  <td className="pr-2">{a.n}</td>
                  {METRICS.map((m) => (
                    <td key={m.key} className="pr-2">
                      {a[m.key] === null ? "–" : fr1(a[m.key]!)}
                    </td>
                  ))}
                  <td className="pr-2">{measures[i].tour === null ? "–" : fr1(measures[i].tour!)}</td>
                  <td>{poidsVals[i] === null ? "–" : fr1(poidsVals[i]!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[12px] text-muted">Notes sur 5. Énergie, sommeil, humeur : 5 = très bon. Bouffées, fringales : 5 = très fortes.</p>
      </details>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Observations automatiques                                          */
/* ------------------------------------------------------------------ */

export function Insights() {
  const d = useAppData();
  const n = checkinsLast28(d.checkins, d.today);
  const list = useMemo(
    () => computeInsights({ today: d.today, checkins: d.checkins, workouts: d.workouts, meals: d.meals, proteinTarget: d.plan!.plan.proteinesJour }),
    [d.today, d.checkins, d.workouts, d.meals, d.plan],
  );
  return (
    <Card className="mt-4">
      <h2 className="flex items-center gap-2 text-[17px] font-bold">
        <Lightbulb size={19} className="text-cta" /> Ce que vos notes montrent
      </h2>
      {n < 7 ? (
        <p className="mt-2 text-[15px] text-muted">
          Les premières observations apparaissent après une semaine de check-ins ({n} / 7).
        </p>
      ) : list.length === 0 ? (
        <p className="mt-2 text-[15px] text-muted">Rien de marquant sur les 4 dernières semaines. Continuez vos check-ins : les tendances se dessinent avec le temps.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {list.map((i) => (
            <li key={i.id} className={`rounded-2xl p-3.5 text-[15px] font-medium leading-snug ${i.tone === "positif" ? "bg-success/10" : "bg-peach"}`}>
              {i.text}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[13px] text-muted">Ce sont des rapprochements entre vos notes, pas des causes ni un diagnostic.</p>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Rapport pour le médecin (PDF créé sur le téléphone)                 */
/* ------------------------------------------------------------------ */

export function DoctorReport() {
  const d = useAppData();
  const [state, setState] = useState<{ status: "idle" | "busy" | "ready" | "error"; file?: File; url?: string; error?: string }>({ status: "idle" });
  useEffect(() => () => void (state.url && URL.revokeObjectURL(state.url)), [state.url]);

  const create = async () => {
    setState({ status: "busy" });
    try {
      const { buildReport, reportFileName } = await import("./report");
      const blob = await buildReport({
        today: d.today,
        startDay: d.startDay,
        answers: d.plan!.answers,
        proteinTarget: d.plan!.plan.proteinesJour,
        checkins: d.checkins,
        workouts: d.workouts,
        meals: d.meals,
        weekly: d.weekly,
      });
      const file = new File([blob], reportFileName(d.today), { type: "application/pdf" });
      track("report_created");
      setState({ status: "ready", file, url: URL.createObjectURL(file) });
    } catch (e) {
      setState({ status: "error", error: e instanceof Error ? e.message : "Création impossible" });
    }
  };

  const canShareFile = state.file && typeof navigator.canShare === "function" && navigator.canShare({ files: [state.file] });

  return (
    <Card className="mt-4">
      <h2 className="flex items-center gap-2 text-[17px] font-bold">
        <FileText size={19} className="text-cta" /> Rapport pour mon médecin
      </h2>
      <p className="mt-1 text-[15px] text-muted">
        Un PDF clair de vos 12 dernières semaines : symptômes, fréquence, évolution, facteurs notés et mesures. Il est créé sur votre téléphone ; vous choisissez à qui l'envoyer.
      </p>
      {state.status !== "ready" ? (
        <Button block arrow className="mt-4" onClick={create} disabled={state.status === "busy"}>
          {state.status === "busy" ? "Création du rapport…" : "Créer mon rapport (PDF)"}
        </Button>
      ) : (
        <div className={`mt-4 grid gap-2 ${canShareFile ? "grid-cols-2" : ""}`}>
          {canShareFile && (
            <Button onClick={() => void navigator.share({ files: [state.file!], title: "Mon suivi HORMYX" }).catch(() => undefined)}>
              <Share2 size={18} /> Envoyer
            </Button>
          )}
          <a
            href={state.url}
            download={state.file!.name}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-blush px-6 text-[17px] font-bold text-cta"
          >
            <Download size={18} /> Télécharger
          </a>
        </div>
      )}
      {state.status === "error" && (
        <div className="mt-3">
          <ErrorNote>{state.error}</ErrorNote>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Badges sobres de progression                                        */
/* ------------------------------------------------------------------ */

export function Badges() {
  const d = useAppData();
  // Les badges nouveaux de cette visite restent mis en avant, puis sont marqués comme vus.
  const [fresh] = useState(() => d.badges.filter((b) => b.obtenu && !d.seenBadges.includes(b.id)).map((b) => b.id));
  const ref = useRef<HTMLElement>(null);
  const earnedKey = d.badges.filter((b) => b.obtenu).map((b) => b.id).join(",");
  const markSeen = useRef(d.markBadgesSeen);
  markSeen.current = d.markBadgesSeen;

  useEffect(() => {
    markSeen.current();
  }, [earnedKey]);

  useEffect(() => {
    if (window.location.hash === "#badges") ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const earned = d.badges.filter((b) => b.obtenu).length;
  return (
    <section ref={ref} id="badges" className="mt-4 scroll-mt-4 rounded-[20px] bg-surface p-5 shadow-soft" aria-labelledby="badges-titre">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="badges-titre" className="flex items-center gap-2 text-[19px] font-extrabold">
          <Award size={20} className="text-cta" aria-hidden="true" /> Mes badges
        </h2>
        <p className="text-[14px] font-semibold text-muted">
          {earned} / {d.badges.length}
        </p>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {d.badges.map((b) => (
          <li
            key={b.id}
            className={`rounded-[16px] p-3 ${b.obtenu ? "bg-blush" : "border-2 border-dashed border-line"} ${fresh.includes(b.id) ? "ring-2 ring-cta" : ""}`}
          >
            <p className={`flex items-start gap-1.5 text-[15px] font-bold leading-snug ${b.obtenu ? "" : "text-muted"}`}>
              {b.obtenu ? <Award size={18} className="mt-0.5 shrink-0 text-cta" aria-hidden="true" /> : <Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />}
              <span>
                {b.titre}
                <span className="sr-only">{b.obtenu ? " : obtenu" : " : pas encore"}</span>
              </span>
            </p>
            {b.obtenu && <p className="mt-1 text-[13px] leading-snug text-muted">{fresh.includes(b.id) ? "Nouveau ! " : ""}{b.detail}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
