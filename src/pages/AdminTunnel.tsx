import { STEPS } from "../onboarding/steps";

export interface FunnelLine {
  event: string;
  source: string;
  in_app: string;
  variant: string;
  n: number;
}

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10} %`.replace(".", ",") : "–");
const sum = (lines: FunnelLine[], event: string, keep: (l: FunnelLine) => boolean = () => true) =>
  lines.filter((l) => l.event === event && keep(l)).reduce((t, l) => t + l.n, 0);

const IN_APP: Record<string, string> = { instagram: "Instagram (app)", facebook: "Facebook (app)", tiktok: "TikTok (app)" };
const sourceLabel = (l: FunnelLine) => (l.in_app ? `${l.source} · ${IN_APP[l.in_app] ?? l.in_app}` : l.source);

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[420px] text-left text-[15px]">
        <thead>
          <tr className="border-b border-line text-[13px] text-muted">
            {head.map((h, i) => (
              <th key={h} className={`py-2 font-semibold ${i ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, j) => (
            <tr key={j} className="border-b border-line last:border-0">
              {r.map((c, i) => (
                <td key={i} className={`py-2.5 ${i ? "text-right tabular-nums" : "font-semibold"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Détail du tunnel (sessions anonymes distinctes) : abandon par étape, par source, par variante d'offre. */
export function AdminTunnel({ lines }: { lines: FunnelLine[] | null }) {
  if (!lines) {
    return (
      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Abandon par étape du bilan</h2>
        <p className="mt-2 text-[15px] text-muted">
          Pas encore disponible : lancez le fichier SQL « tunnel » dans Supabase (voir docs/MISE-EN-LIGNE.md, étape 8).
        </p>
      </section>
    );
  }

  // 1. Abandon étape par étape
  const etapes: [string, string][] = [
    ["landing_view", "Visite de la page d'accueil"],
    ...STEPS.map((s, i) => [`bilan_step_${i + 1}`, `${i + 1}. ${s.nom}`] as [string, string]),
    ["onboarding_complete", "Bilan terminé"],
    ["paywall_view", "Écran de résultat et paiement"],
    ["checkout_start", "Paiement lancé"],
    ["purchase", "Achat (confirmé par Stripe)"],
  ];
  const stepRows = etapes.map(([ev, label], i) => {
    const n = sum(lines, ev);
    const prev = i === 0 ? 0 : sum(lines, etapes[i - 1][0]);
    return [label, n, i === 0 ? "" : pct(n, prev), i === 0 || prev === 0 ? "" : String(Math.max(0, prev - n))];
  });

  // 2. Par source (UTM, site d'origine, navigateur intégré)
  const sources = [...new Set(lines.map(sourceLabel))];
  const sourceRows = sources
    .map((src) => {
      const keep = (l: FunnelLine) => sourceLabel(l) === src;
      const v = sum(lines, "landing_view", keep);
      const b = sum(lines, "onboarding_start", keep) || sum(lines, "bilan_step_2", keep);
      const t = sum(lines, "onboarding_complete", keep);
      const p = sum(lines, "paywall_view", keep);
      const a = sum(lines, "purchase", keep);
      return { src, v, row: [src, v, b, t, p, a, pct(a, v)] as (string | number)[] };
    })
    .sort((x, y) => y.v - x.v)
    .map((x) => x.row);

  // 3. Par variante d'offre (test A/B)
  const variants = [...new Set(lines.map((l) => l.variant).filter(Boolean))].sort();
  const variantRows = variants.map((v) => {
    const keep = (l: FunnelLine) => l.variant === v;
    const p = sum(lines, "paywall_view", keep);
    const c = sum(lines, "checkout_start", keep);
    const a = sum(lines, "purchase", keep);
    return [v === "A" ? "A · 12,99 €/mois" : v === "B" ? "B · 1 € pendant 7 jours" : v, p, c, a, pct(a, p)];
  });

  return (
    <>
      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Abandon par étape du bilan</h2>
        <p className="mt-1 text-[14px] text-muted">Personnes (sessions anonymes) arrivées à chaque écran. « Perdues » = parties entre l'étape précédente et celle-ci.</p>
        <Table head={["Étape", "Personnes", "vs précédente", "Perdues"]} rows={stepRows} />
      </section>
      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Tunnel par source</h2>
        <p className="mt-1 text-[14px] text-muted">Source : paramètre utm_source, sinon le site d'origine. « (app) » : navigateur intégré d'Instagram, Facebook ou TikTok.</p>
        {sourceRows.length ? (
          <Table head={["Source", "Visites", "Bilan commencé", "Bilan terminé", "Paiement vu", "Achats", "Visite → achat"]} rows={sourceRows} />
        ) : (
          <p className="mt-2 text-[15px] text-muted">Pas encore de données sur la période.</p>
        )}
      </section>
      <section className="mt-6 rounded-[20px] bg-surface p-5 shadow-soft">
        <h2 className="text-[19px] font-extrabold">Conversion par offre (test A/B)</h2>
        {variantRows.length ? (
          <Table head={["Offre", "Paiement vu", "Paiement lancé", "Achats", "Conversion"]} rows={variantRows} />
        ) : (
          <p className="mt-2 text-[15px] text-muted">Pas encore de données sur la période.</p>
        )}
      </section>
    </>
  );
}
