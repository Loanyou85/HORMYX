import { useEffect, useMemo, useRef, useState } from "react";
import type { Exercise } from "./exercises";
import { blend, centerAnchorX, skeleton, SEG, VIEW, type Pt, type Skeleton } from "./figure";

const NEAR = "#D81B7F";
const FAR = "#F4A9CB";
const TORSO = "#EE0F8C";
const HEAD = "#FF8C2E";
const PROP = "#E9DCE3";

function Limb({ a, b, c, color, w }: { a: Pt; b: Pt; c: Pt; color: string; w: number }) {
  return <polyline points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

function Chair({ seatY, x0, x1, back }: { seatY: number; x0: number; x1: number; back: "left" | "right" }) {
  const g = VIEW.ground;
  const bx = back === "left" ? x0 : x1;
  return (
    <g stroke={PROP} strokeWidth={3.2} strokeLinecap="round" fill="none">
      <line x1={x0} y1={seatY} x2={x1} y2={seatY} />
      <line x1={x0 + 2} y1={seatY} x2={x0 + 2} y2={g} />
      <line x1={x1 - 2} y1={seatY} x2={x1 - 2} y2={g} />
      <line x1={bx} y1={seatY} x2={bx} y2={seatY - 26} />
    </g>
  );
}

function Props({ e, s0, sB }: { e: Exercise; s0: Skeleton; sB: Skeleton }) {
  return (
    <>
      {e.props?.includes("chair-under") && (
        <Chair seatY={sB.hip.y + 5} x0={sB.hip.x - 18} x1={sB.hip.x + 6} back="left" />
      )}
      {e.props?.includes("chair-hands-seat") && (
        <Chair seatY={s0.hands[0].y + 2.5} x0={s0.hands[0].x - 6} x1={s0.hands[0].x + 18} back="right" />
      )}
      {e.props?.includes("chair-hands-back") && (
        <g stroke={PROP} strokeWidth={3.2} strokeLinecap="round">
          <line x1={s0.hands[0].x + 2} y1={s0.hands[0].y + 2} x2={s0.hands[0].x + 2} y2={VIEW.ground} />
          <line x1={s0.hands[0].x + 2} y1={VIEW.ground - 24} x2={s0.hands[0].x + 22} y2={VIEW.ground - 24} />
          <line x1={s0.hands[0].x + 20} y1={VIEW.ground - 24} x2={s0.hands[0].x + 20} y2={VIEW.ground} />
        </g>
      )}
    </>
  );
}

function Bottle({ p }: { p: Pt }) {
  return (
    <g>
      <rect x={p.x - 2.6} y={p.y - 5} width={5.2} height={10} rx={2} fill="#BFE3F0" stroke="#8FC6DB" strokeWidth={0.8} />
      <rect x={p.x - 1.4} y={p.y - 6.6} width={2.8} height={2} rx={0.6} fill="#8FC6DB" />
    </g>
  );
}

/**
 * Personnage animé d'un exercice. Respecte « réduire les animations » :
 * dans ce cas, la pose intermédiaire est affichée sans mouvement.
 */
export function Figure({
  exercise,
  playing = true,
  frozenAt,
  className = "",
}: {
  exercise: Exercise;
  playing?: boolean;
  /** Pose figée (0 = A, 1 = B), pour les aperçus. */
  frozenAt?: number;
  className?: string;
}) {
  const ax = useMemo(() => centerAnchorX(exercise), [exercise]);
  const reduced = useMemo(() => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  const [tAnim, setT] = useState(reduced ? 0.6 : 0);
  const t = frozenAt ?? tAnim;
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (!playing || reduced || frozenAt !== undefined) return;
    let raf = 0;
    const period = exercise.hold ? 4200 : 2600;
    const tick = (now: number) => {
      if (start.current === null) start.current = now;
      const phase = ((now - start.current) % period) / period;
      setT((1 - Math.cos(phase * 2 * Math.PI)) / 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reduced, exercise, frozenAt]);

  const s = skeleton(blend(exercise.a, exercise.b, t), exercise.anchor, ax);
  const s0 = useMemo(() => skeleton(exercise.a, exercise.anchor, ax), [exercise, ax]);
  const sB = useMemo(() => skeleton(exercise.b, exercise.anchor, ax), [exercise, ax]);
  const bottles = exercise.props?.includes("bottles");

  return (
    <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className={className} role="img" aria-label={`Animation : ${exercise.name}`}>
      <line x1={8} y1={VIEW.ground} x2={VIEW.w - 8} y2={VIEW.ground} stroke="#F1E4EA" strokeWidth={2} strokeLinecap="round" />
      <Props e={exercise} s0={s0} sB={sB} />
      {/* côté éloigné */}
      <Limb a={s.hip} b={s.knees[1]} c={s.feet[1]} color={FAR} w={6} />
      <Limb a={s.shoulder} b={s.elbows[1]} c={s.hands[1]} color={FAR} w={4.6} />
      {bottles && <Bottle p={s.hands[1]} />}
      {/* buste et tête */}
      <line x1={s.hip.x} y1={s.hip.y} x2={s.shoulder.x} y2={s.shoulder.y} stroke={TORSO} strokeWidth={9} strokeLinecap="round" />
      <circle cx={s.head.x} cy={s.head.y} r={SEG.head} fill={HEAD} />
      {/* côté proche */}
      <Limb a={s.hip} b={s.knees[0]} c={s.feet[0]} color={NEAR} w={6.4} />
      <Limb a={s.shoulder} b={s.elbows[0]} c={s.hands[0]} color={NEAR} w={5} />
      {bottles && <Bottle p={s.hands[0]} />}
    </svg>
  );
}
