import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Camera, Leaf, Plus, Trash2 } from "lucide-react";
import { Button } from "../../components/Button";
import { ProteinRing } from "../../components/ProteinRing";
import { useAppData } from "../AppData";
import { FOOD_REFS } from "../foods";
import type { MealRow } from "../repo";
import { Card, ErrorNote, PageHeader, Sheet } from "../ui";

type Legumes = NonNullable<MealRow["legumes"]>;
const LEGUMES: { id: Legumes; label: string }[] = [
  { id: "oui", label: "Oui, la moitié" },
  { id: "peu", label: "Un peu" },
  { id: "non", label: "Pas cette fois" },
];

function AddMeal({ onClose }: { onClose: () => void }) {
  const d = useAppData();
  const [label, setLabel] = useState("");
  const [grams, setGrams] = useState("");
  const [legumes, setLegumes] = useState<Legumes | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const g = Number(grams);
  const valid = label.trim().length > 0 && grams !== "" && Number.isInteger(g) && g >= 0 && g <= 200;

  const addRef = (r: (typeof FOOD_REFS)[number]) => {
    setGrams(String(Math.min(200, (Number(grams) || 0) + r.g)));
    setLabel((l) => (l.trim() ? `${l.trim()}, ${r.label.toLowerCase()}` : r.label).slice(0, 80));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      await d.addMeal({ label: label.trim(), proteines_g: g, legumes });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible");
      setBusy(false);
    }
  };

  return (
    <Sheet title="Noter mon repas" onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label htmlFor="meal-label" className="text-[16px] font-bold">
            Qu'avez-vous mangé ?
          </label>
          <input
            id="meal-label"
            value={label}
            maxLength={80}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Ex. : omelette, salade, pain"
            className="mt-2 h-14 w-full rounded-[16px] border-2 border-line bg-surface px-4 text-[17px] outline-none focus:border-cta"
          />
        </div>

        <div>
          <p className="text-[16px] font-bold">Repères (touchez pour ajouter)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FOOD_REFS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => addRef(r)}
                className="min-h-11 rounded-full bg-cream px-3.5 text-[14px] font-semibold active:bg-blush"
              >
                {r.label} <span className="text-cta">≈ {r.g} g</span>
              </button>
            ))}
          </div>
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
          <p className="mt-1.5 text-[14px] text-muted">Une estimation suffit. Votre repère : environ {d.plan?.plan.proteinesRepas} g par repas.</p>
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

        {error && <ErrorNote>{error}</ErrorNote>}
        <Button type="submit" block arrow disabled={!valid || busy}>
          {busy ? "Enregistrement…" : "Ajouter ce repas"}
        </Button>
      </form>
    </Sheet>
  );
}

export default function Plate() {
  const d = useAppData();
  const plan = d.plan!.plan;
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(params.get("ajouter") === "1");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (params.has("ajouter")) setParams({}, { replace: true });
  }, [params, setParams]);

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
            <Leaf size={16} className="text-success" />
            {withVeg} repas avec une demi-assiette de légumes
          </p>
        </div>
      </Card>

      <Button block arrow className="mt-4" onClick={() => setAdding(true)}>
        <span className="inline-flex items-center gap-2">
          <Plus size={20} /> Noter un repas
        </span>
      </Button>

      <div className="mt-3 flex items-center gap-3 rounded-[20px] border-2 border-dashed border-line p-4 text-muted">
        <Camera size={22} />
        <p className="flex-1 text-[15px]">
          <span className="font-bold text-ink">Scan de l'assiette en photo</span> : bientôt disponible.
        </p>
      </div>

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
                  <p className="truncate text-[16px] font-semibold">{m.label}</p>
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

      {adding && <AddMeal onClose={() => setAdding(false)} />}
    </div>
  );
}
