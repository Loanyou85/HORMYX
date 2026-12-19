import { useId, useState } from "react";
import { parseDay } from "./dates";

export interface Point {
  week: string;
  value: number | null;
}

const W = 340;
const H = 132;
const PAD = { l: 26, r: 40, t: 10, b: 22 };

export const shortWeek = (w: string) => parseDay(w).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");
const fmt = (v: number, decimals: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: decimals });

/**
 * Courbe d'une seule série (petits multiples : un graphique par indicateur).
 * Trait 2px, point final cerclé, valeur finale écrite en bout de ligne,
 * lecture d'une semaine au doigt ou au clavier (flèches).
 */
export function LineChart({
  title,
  points,
  domain,
  ticks,
  unit,
  decimals = 1,
  note,
  connectGaps = false,
}: {
  title: string;
  points: Point[];
  domain: [number, number];
  ticks: number[];
  unit: string;
  decimals?: number;
  note?: string;
  /** Relie les points malgré les semaines vides (mesures relevées de temps en temps). */
  connectGaps?: boolean;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const n = points.length;
  const pw = W - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (n === 1 ? pw / 2 : (i * pw) / (n - 1));
  const y = (v: number) => PAD.t + ph - ((v - domain[0]) / (domain[1] - domain[0])) * ph;

  // Segments continus (une semaine sans donnée coupe la ligne)
  const segments: { i: number; v: number }[][] = [];
  let cur: { i: number; v: number }[] = [];
  points.forEach((p, i) => {
    if (p.value === null) {
      if (connectGaps) return;
      if (cur.length) segments.push(cur);
      cur = [];
    } else cur.push({ i, v: p.value });
  });
  if (cur.length) segments.push(cur);

  const filled = points.map((p, i) => ({ ...p, i })).filter((p) => p.value !== null) as { week: string; value: number; i: number }[];
  const last = filled[filled.length - 1];
  const labelEvery = n <= 6 ? 1 : 4;
  const xLabels = points.map((p, i) => ({ i, w: p.week })).filter(({ i }) => i % labelEvery === 0 || i === n - 1);
  const shown = active !== null ? points[active] : last ? points[last.i] : null;

  const pick = (clientX: number, rect: DOMRect) => {
    const sx = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((sx - PAD.l) / pw) * (n - 1));
    setActive(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-bold">{title}</span>
        <span className="text-[13px] font-semibold text-muted" aria-live="polite">
          {shown
            ? shown.value === null
              ? `Sem. du ${shortWeek(shown.week)} : pas de donnée`
              : `${active !== null ? `Sem. du ${shortWeek(shown.week)} : ` : ""}${fmt(shown.value, decimals)} ${unit}`
            : "Pas encore de donnée"}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 block w-full touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-cta rounded-md"
        role="img"
        aria-labelledby={`${id}-desc`}
        tabIndex={0}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? n - 1) + (a === null ? 0 : 1)));
          if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n - 1) - 1));
          if (e.key === "Escape") setActive(null);
        }}
      >
        <desc id={`${id}-desc`}>
          {title}, moyenne par semaine :{" "}
          {points.map((p) => `${shortWeek(p.week)} ${p.value === null ? "pas de donnée" : `${fmt(p.value, decimals)} ${unit}`}`).join(", ")}.
        </desc>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--hx-line)" strokeWidth={1} />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)" className="tabular-nums">
              {fmt(t, decimals)}
            </text>
          </g>
        ))}
        {xLabels.map(({ i, w }) => (
          <text key={w} x={x(i)} y={H - 5} textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"} fontSize={11} fill="var(--color-muted)">
            {shortWeek(w)}
          </text>
        ))}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.t} y2={PAD.t + ph} stroke="var(--color-muted)" strokeWidth={1} />}
        {segments.map((seg, k) =>
          seg.length > 1 ? (
            <polyline
              key={k}
              points={seg.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")}
              fill="none"
              stroke="var(--hx-chart)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : (
            <circle key={k} cx={x(seg[0].i)} cy={y(seg[0].v)} r={3} fill="var(--hx-chart)" />
          ),
        )}
        {active !== null && points[active].value !== null && (
          <circle cx={x(active)} cy={y(points[active].value!)} r={4.5} fill="var(--hx-chart)" stroke="var(--hx-surface)" strokeWidth={2} />
        )}
        {last && (
          <>
            <circle cx={x(last.i)} cy={y(last.value)} r={4.5} fill="var(--hx-chart)" stroke="var(--hx-surface)" strokeWidth={2} />
            <text x={x(last.i) + 8} y={y(last.value) + 4} fontSize={12} fontWeight={700} fill="var(--hx-ink)">
              {fmt(last.value, decimals)}
            </text>
          </>
        )}
      </svg>
      {note && <p className="mt-0.5 text-[12px] text-muted">{note}</p>}
    </figure>
  );
}
