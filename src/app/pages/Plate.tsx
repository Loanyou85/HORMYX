import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, Check, ClipboardList, Copy, Leaf, PenLine, Plus, Search, Share2, Sparkles, Trash2 } from "lucide-react";
import { Button } from "../../components/Button";
import { ProteinRing } from "../../components/ProteinRing";
import { useAppData } from "../AppData";
import { loadCourses, saveCourses } from "../courses";
import { excludedTags, fits, IDEAS, MOMENTS, searchFoods, shoppingList, type Food, type Moment } from "../foods";
import { PhotoPicker } from "../PhotoPicker";
import type { MealRow } from "../repo";
import { scanPlate, type ScanResult } from "../scan";
import { Card, ErrorNote, PageHeader, Sheet } from "../ui";

type Legumes = NonNullable<MealRow["legumes"]>;
const LEGUMES: { id: Legumes; label: string }[] = [
  { id: "oui", label: "Oui, la moitié" },
  { id: "peu", label: "Un peu" },
  { id: "non", label: "Pas cette fois" },
];

const inputCls = "h-14 w-full rounded-[16px] border-2 border-line bg-surface px-4 text-[17px] outline-none focus:border-cta";

interface Scanned {
  result: ScanResult;
  photoUrl: string;
}

/** Saisie d'un repas : vide (à la main) ou pré-remplie par le scan, toujours modifiable. */
function MealSheet({ scanned, onClose, onRescan }: { scanned: Scanned | null; onClose: () => void; onRescan: (f: File) => void }) {
  const d = useAppData();
  const excluded = useMemo(() => excludedTags(d.plan!.answers.alimentation), [d.plan]);
  const fromScan = scanned?.result.est_un_repas ? scanned.result : null;
  const [label, setLabel] = useState(fromScan?.plat ?? "");
  const [grams, setGrams] = useState(fromScan ? String(fromScan.proteines_g) : "");
  const [legumes, setLegumes] = useState<Legumes | null>(fromScan?.legumes ?? null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const g = Number(grams);
  const valid = label.trim().length > 0 && grams !== "" && Number.isInteger(g) && g >= 0 && g <= 200;
  const results = searchFoods(query, excluded).slice(0, query ? 12 : 8);

  const addFood = (f: Food) => {
    setGrams(String(Math.min(200, (Number(grams) || 0) + f.g)));
    setLabel((l) => (l.trim() ? `${l.trim()}, ${f.label.toLowerCase()}` : f.label).slice(0, 80));
    setQuery("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      await d.addMeal({ label: label.trim(), proteines_g: g, legumes, source: fromScan ? "scan" : "manuel" });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible");
      setBusy(false);
    }
  };

  return (
    <Sheet title={fromScan ? "Votre assiette" : "Noter mon repas"} onClose={onClose}>
      {scanned && (
        <div className="mb-5 flex gap-3 rounded-[18px] bg-cream p-3">
          <img src={scanned.photoUrl} alt="" className="size-20 shrink-0 rounded-[14px] object-cover" />
          <div className="min-w-0">
            {fromScan ? (
              <>
                <p className="flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-cta">
                  <Sparkles size={14} /> Conseil
                </p>
                <p className="mt-0.5 text-[15px] font-medium leading-snug">{scanned.result.conseil}</p>
              </>
            ) : (
              <>
                <p className="text-[16px] font-bold">Assiette non reconnue</p>
                <p className="mt-0.5 text-[15px] leading-snug text-muted">{scanned.result.conseil}</p>
                <PhotoPicker onPick={onRescan} className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-cta">
                  <Camera size={18} /> Reprendre la photo
                </PhotoPicker>
              </>
            )}
          </div>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <div>
          <label htmlFor="meal-label" className="text-[16px] font-bold">
            {fromScan ? "Le plat" : "Qu'avez-vous mangé ?"}
          </label>
          <input id="meal-label" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. : omelette, salade, pain" className={`mt-2 ${inputCls}`} />
        </div>

        <div>
          <label htmlFor="meal-grams" className="text-[16px] font-bold">
            Protéines estimées
          </label>
          <div className="mt-2 flex items-center gap-3">
            <input
              id="meal-grams"
              type="number"
              inputMode="numeric"
              min={0}
              max={200}
              value={grams}
              onChange={(e) => setGrams(e.target.value.replace(/\D/g, "").slice(0, 3))}
              className="h-14 w-28 rounded-[16px] border-2 border-line bg-surface px-4 text-[20px] font-bold outline-none focus:border-cta"
            />
            <span className="text-[17px] font-semibold">grammes</span>
          </div>
          <p className="mt-1.5 text-[14px] text-muted">
            {fromScan ? "Estimation à partir de la photo : corrigez si besoin." : "Une estimation suffit."} Votre repère : environ {d.plan!.plan.proteinesRepas} g par repas.
          </p>
        </div>

        <fieldset>
          <legend className="text-[16px] font-bold">Des légumes dans l'assiette ?</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {LEGUMES.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={legumes === l.id}
                onClick={() => setLegumes(legumes === l.id ? null : l.id)}
                className={`min-h-12 rounded-[14px] border-2 px-2 text-[14px] font-semibold ${legumes === l.id ? "border-cta bg-blush text-cta" : "border-transparent bg-cream"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="food-search" className="text-[16px] font-bold">
            {fromScan ? "Un aliment à ajouter ?" : "Rechercher un aliment"}
          </label>
          <div className="relative mt-2">
            <Search size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input id="food-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Œuf, lentilles, skyr…" className={`${inputCls} pl-11`} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {results.map((f) => (
              <button key={f.label} type="button" onClick={() => addFood(f)} className="min-h-11 rounded-full bg-cream px-3.5 text-[14px] font-semibold active:bg-blush">
                {f.label} <span className="text-cta">≈ {f.g} g</span>
              </button>
            ))}
            {query && results.length === 0 && <p className="text-[15px] text-muted">Aucun aliment trouvé : saisissez une estimation ci-dessus.</p>}
          </div>
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" block arrow disabled={!valid || busy}>
          {busy ? "Enregistrement…" : "Ajouter ce repas"}
        </Button>
      </form>
    </Sheet>
  );
}

function ScanStatus({ photoUrl, error, onManual, onRetry, onClose }: { photoUrl: string; error: string; onManual: () => void; onRetry: (f: File) => void; onClose: () => void }) {
  return (
    <Sheet title={error ? "Scan impossible" : "Analyse de votre assiette"} onClose={onClose}>
      <div className="text-center">
        <div className="relative mx-auto size-40 overflow-hidden rounded-[24px]">
          <img src={photoUrl} alt="" className="size-full object-cover" />
          {!error && <div className="absolute inset-x-0 h-1/3 animate-[hx-scan_1.6s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-white/60 to-transparent" />}
        </div>
        {error ? (
          <>
            <div className="mt-4 text-left">
              <ErrorNote>{error}</ErrorNote>
            </div>
            <Button block arrow className="mt-4" onClick={onManual}>
              <span className="inline-flex items-center gap-2">
                <PenLine size={19} /> Saisir à la main
              </span>
            </Button>
            <PhotoPicker onPick={onRetry} className="mt-2 flex min-h-12 items-center justify-center gap-2 font-bold text-cta">
              <Camera size={19} /> Reprendre une photo
            </PhotoPicker>
          </>
        ) : (
          <p className="mt-4 text-[16px] font-semibold" role="status">
            Estimation des protéines et des légumes…
          </p>
        )}
      </div>
    </Sheet>
  );
}

function Courses({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const list = shoppingList(ids);
  const [copied, setCopied] = useState(false);
  const text = `Ma liste de courses HORMYX\n${list.map((x) => `- ${x}`).join("\n")}`;
  const canShare = typeof navigator.share === "function";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Sheet title="Liste de courses" onClose={onClose}>
      {list.length === 0 ? (
        <p className="text-[16px] text-muted">Ajoutez des idées de repas à votre liste : leurs ingrédients apparaîtront ici.</p>
      ) : (
        <>
          <ul className="space-y-2 text-[17px]">
            {list.map((x) => (
              <li key={x} className="flex items-center gap-3">
                <span className="size-2 rounded-full bg-cta" aria-hidden /> {x}
              </li>
            ))}
          </ul>
          <div className={`mt-5 grid gap-2 ${canShare ? "grid-cols-2" : ""}`}>
            <Button variant="soft" onClick={copy}>
              {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? "Copiée" : "Copier"}
            </Button>
            {canShare && (
              <Button variant="soft" onClick={() => void navigator.share({ title: "Liste de courses", text }).catch(() => undefined)}>
                <Share2 size={18} /> Partager
              </Button>
            )}
          </div>
        </>
      )}
      <p className="mt-4 text-[14px] text-muted">La liste repart à zéro chaque lundi.</p>
    </Sheet>
  );
}

function Ideas() {
  const d = useAppData();
  const excluded = useMemo(() => excludedTags(d.plan!.answers.alimentation), [d.plan]);
  const [moment, setMoment] = useState<Moment>(() => {
    const h = new Date().getHours();
    return h < 10 ? "petit_dej" : h < 15 ? "dejeuner" : h < 18 ? "collation" : "diner";
  });
  const [ids, setIds] = useState(loadCourses);
  const [showList, setShowList] = useState(false);
  const ideas = IDEAS.filter((i) => i.moment === moment && fits(i, excluded));
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    setIds(next);
    saveCourses(next);
  };

  return (
    <Card className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-bold">Idées riches en protéines</h2>
        <button type="button" onClick={() => setShowList(true)} className="inline-flex min-h-12 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-blush px-3.5 text-[14px] font-bold text-cta">
          <ClipboardList size={17} /> Courses{ids.length ? ` (${ids.length})` : ""}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1 rounded-full bg-cream p-1" role="tablist" aria-label="Moment du repas">
        {MOMENTS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={moment === m.id}
            onClick={() => setMoment(m.id)}
            className={`min-h-11 rounded-full text-[13px] font-bold ${moment === m.id ? "bg-surface text-cta shadow-soft" : "text-muted"}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <ul className="mt-3 divide-y divide-line">
        {ideas.map((i) => {
          const on = ids.includes(i.id);
          return (
            <li key={i.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold leading-snug">{i.name}</p>
                <p className="text-[14px] font-semibold text-cta">≈ {i.g} g de protéines</p>
              </div>
              <button
                type="button"
                aria-pressed={on}
                aria-label={on ? `Retirer « ${i.name} » de ma liste` : `Ajouter « ${i.name} » à ma liste`}
                onClick={() => toggle(i.id)}
                className={`grid size-12 shrink-0 place-items-center rounded-full ${on ? "bg-cta text-white" : "bg-cream text-cta"}`}
              >
                {on ? <Check size={20} strokeWidth={3} /> : <Plus size={20} />}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-[13px] text-muted">Quantités indicatives. Touchez + pour ajouter les ingrédients à votre liste de courses.</p>
      {showList && <Courses ids={ids} onClose={() => setShowList(false)} />}
    </Card>
  );
}

type Flow = { step: "idle" } | { step: "manual" } | { step: "scanning"; photoUrl: string; error: string; file: File } | { step: "result"; scanned: Scanned };

export default function Plate() {
  const d = useAppData();
  const plan = d.plan!.plan;
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [flow, setFlow] = useState<Flow>(params.get("ajouter") === "1" ? { step: "manual" } : { step: "idle" });
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    if (params.has("ajouter")) setParams({}, { replace: true });
  }, [params, setParams]);

  const photoUrl = (f: File) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(f);
    return urlRef.current;
  };
  useEffect(() => () => void (urlRef.current && URL.revokeObjectURL(urlRef.current)), []);

  const scan = async (file: File) => {
    const url = photoUrl(file);
    setFlow({ step: "scanning", photoUrl: url, error: "", file });
    try {
      const result = await scanPlate(file);
      setFlow((f) => (f.step === "scanning" && f.file === file ? { step: "result", scanned: { result, photoUrl: url } } : f));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Analyse impossible";
      setFlow((f) => (f.step === "scanning" && f.file === file ? { ...f, error: msg } : f));
    }
  };

  // Photo prise depuis l'écran Aujourd'hui
  const incoming = (location.state as { photo?: File } | null)?.photo;
  useEffect(() => {
    if (!incoming) return;
    navigate(".", { replace: true, state: null });
    void scan(incoming);
  }, [incoming]);

  const remove = async (id: string) => {
    setDeleting(id);
    setError("");
    try {
      await d.deleteMeal(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Suppression impossible");
    } finally {
      setDeleting(null);
    }
  };

  const left = Math.max(0, plan.proteinesJour - d.proteinsToday);
  const withVeg = d.mealsToday.filter((m) => m.legumes === "oui").length;
  const close = () => setFlow({ step: "idle" });

  return (
    <div className="animate-fade-up">
      <PageHeader title="Mon assiette" subtitle="Protéines et légumes du jour" />

      <Card className="mt-4 flex items-center gap-5">
        <ProteinRing value={d.proteinsToday} max={plan.proteinesJour} size={112}>
          <span className="text-[28px] font-extrabold leading-none">{d.proteinsToday}</span>
          <span className="text-[13px] font-semibold text-muted">/ {plan.proteinesJour} g</span>
        </ProteinRing>
        <div className="flex-1">
          <p className="text-[17px] font-bold">{left === 0 ? "Objectif atteint" : `Encore ${left} g`}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[15px] text-muted">
            <Leaf size={16} className="shrink-0 text-success" />
            {withVeg} repas avec une demi-assiette de légumes
          </p>
        </div>
      </Card>

      <PhotoPicker
        onPick={(f) => void scan(f)}
        className="bg-cta-gradient shadow-glow mt-4 flex min-h-16 items-center gap-3 rounded-full py-2 pl-6 pr-2 text-[18px] font-bold text-white"
      >
        <Camera size={22} />
        <span className="flex-1">Scanner mon assiette</span>
        <span className="grid size-12 place-items-center rounded-full bg-white text-cta">
          <Sparkles size={20} />
        </span>
      </PhotoPicker>
      <button type="button" onClick={() => setFlow({ step: "manual" })} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 text-[16px] font-bold text-cta">
        <PenLine size={18} /> Saisir à la main
      </button>
      <p className="text-center text-[13px] text-muted">Le scan donne une estimation. La photo n'est pas conservée.</p>

      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      <Card className="mt-4">
        <h2 className="text-[17px] font-bold">Aujourd'hui</h2>
        {d.mealsToday.length === 0 ? (
          <p className="mt-2 text-[15px] text-muted">Aucun repas noté pour l'instant.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {d.mealsToday.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold">
                    {m.source === "scan" && <Camera size={15} className="mr-1.5 inline -translate-y-px text-cta" aria-label="Scanné" />}
                    {m.label}
                  </p>
                  <p className="text-[14px] text-muted">
                    {m.proteines_g} g de protéines
                    {m.legumes && ` · légumes : ${m.legumes === "oui" ? "oui" : m.legumes === "peu" ? "un peu" : "non"}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  disabled={deleting === m.id}
                  aria-label={`Supprimer ${m.label}`}
                  className="grid size-12 shrink-0 place-items-center rounded-full text-muted hover:bg-blush hover:text-cta disabled:opacity-40"
                >
                  <Trash2 size={19} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Ideas />

      {flow.step === "manual" && <MealSheet scanned={null} onClose={close} onRescan={(f) => void scan(f)} />}
      {flow.step === "result" && <MealSheet key={flow.scanned.photoUrl} scanned={flow.scanned} onClose={close} onRescan={(f) => void scan(f)} />}
      {flow.step === "scanning" && (
        <ScanStatus photoUrl={flow.photoUrl} error={flow.error} onManual={() => setFlow({ step: "manual" })} onRetry={(f) => void scan(f)} onClose={close} />
      )}
    </div>
  );
}
