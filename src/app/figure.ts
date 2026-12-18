/**
 * Géométrie du personnage animé (vue de profil). Pur : testable.
 * Les angles sont interpolés entre la pose A et la pose B, puis le corps est
 * placé pour que le point d'appui (pied, genou ou épaule) reste fixe au sol.
 */
import type { Anchor, Exercise, Pose } from "./exercises";

export const VIEW = { w: 140, h: 120, ground: 108 };
export const SEG = { torso: 30, neck: 3, head: 7, thigh: 21, shin: 21, arm: 15, forearm: 14 };

export interface Pt {
  x: number;
  y: number;
}
export interface Skeleton {
  hip: Pt;
  shoulder: Pt;
  head: Pt;
  knees: [Pt, Pt];
  feet: [Pt, Pt];
  elbows: [Pt, Pt];
  hands: [Pt, Pt];
}

const rad = (d: number) => (d * Math.PI) / 180;
const add = (p: Pt, len: number, dx: number, dy: number): Pt => ({ x: p.x + len * dx, y: p.y + len * dy });
/** Membre : 0 = vers le bas, 90 = vers l'avant. */
const limb = (p: Pt, len: number, deg: number) => add(p, len, Math.sin(rad(deg)), Math.cos(rad(deg)));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    torso: lerp(a.torso, b.torso, t),
    thighs: lerp2(a.thighs, b.thighs, t),
    shins: lerp2(a.shins, b.shins, t),
    arms: lerp2(a.arms, b.arms, t),
    forearms: lerp2(a.forearms, b.forearms, t),
    lift: lerp(a.lift ?? 0, b.lift ?? 0, t),
  };
}

function raw(p: Pose): Skeleton {
  const hip = { x: 0, y: 0 };
  const t = rad(p.torso);
  const dir = { x: Math.sin(t), y: -Math.cos(t) };
  const shoulder = add(hip, SEG.torso, dir.x, dir.y);
  const head = add(shoulder, SEG.neck + SEG.head, dir.x, dir.y);
  const knees = [limb(hip, SEG.thigh, p.thighs[0]), limb(hip, SEG.thigh, p.thighs[1])] as [Pt, Pt];
  const feet = [limb(knees[0], SEG.shin, p.shins[0]), limb(knees[1], SEG.shin, p.shins[1])] as [Pt, Pt];
  const elbows = [limb(shoulder, SEG.arm, p.arms[0]), limb(shoulder, SEG.arm, p.arms[1])] as [Pt, Pt];
  const hands = [limb(elbows[0], SEG.forearm, p.forearms[0]), limb(elbows[1], SEG.forearm, p.forearms[1])] as [Pt, Pt];
  return { hip, shoulder, head, knees, feet, elbows, hands };
}

/** Hauteur de chaque point d'appui au-dessus du sol (épaisseur du trait). */
const ANCHOR_LIFT: Record<Anchor, number> = { foot: 2, knee: 3, shoulder: 4, stance: 2 };

function anchorPoint(s: Skeleton, a: Anchor): Pt {
  if (a === "stance") return { x: s.hip.x, y: Math.max(s.feet[0].y, s.feet[1].y) };
  return a === "foot" ? s.feet[0] : a === "knee" ? s.knees[0] : s.shoulder;
}

function translate(s: Skeleton, dx: number, dy: number): Skeleton {
  const m = (p: Pt) => ({ x: p.x + dx, y: p.y + dy });
  return {
    hip: m(s.hip),
    shoulder: m(s.shoulder),
    head: m(s.head),
    knees: [m(s.knees[0]), m(s.knees[1])],
    feet: [m(s.feet[0]), m(s.feet[1])],
    elbows: [m(s.elbows[0]), m(s.elbows[1])],
    hands: [m(s.hands[0]), m(s.hands[1])],
  };
}

export function allPoints(s: Skeleton): Pt[] {
  return [s.hip, s.shoulder, s.head, ...s.knees, ...s.feet, ...s.elbows, ...s.hands];
}

/** Squelette placé dans la vue, point d'appui en (anchorX, sol). */
export function skeleton(p: Pose, anchor: Anchor, anchorX: number): Skeleton {
  const r = raw(p);
  const a = anchorPoint(r, anchor);
  return translate(r, anchorX - a.x, VIEW.ground - ANCHOR_LIFT[anchor] - (p.lift ?? 0) - a.y);
}

/** Position horizontale du point d'appui qui centre l'exercice dans la vue. */
export function centerAnchorX(e: Exercise): number {
  const xs: number[] = [];
  for (let i = 0; i <= 4; i++) {
    const s = skeleton(blend(e.a, e.b, i / 4), e.anchor, 0);
    allPoints(s).forEach((p) => xs.push(p.x));
    xs.push(s.head.x - SEG.head, s.head.x + SEG.head);
  }
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  return VIEW.w / 2 - (min + max) / 2;
}
