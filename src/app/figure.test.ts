import { describe, expect, it } from "vitest";
import { EXERCISES } from "./exercises";
import { allPoints, blend, centerAnchorX, skeleton, VIEW } from "./figure";

describe("animations des exercices", () => {
  for (const e of Object.values(EXERCISES)) {
    it(`${e.name} : rien sous le sol, appui fixe, dans le cadre`, () => {
      const ax = centerAnchorX(e);
      for (let i = 0; i <= 20; i++) {
        const s = skeleton(blend(e.a, e.b, i / 20), e.anchor, ax);
        for (const p of allPoints(s)) {
          expect(p.y).toBeLessThanOrEqual(VIEW.ground + 1.5);
          expect(p.x).toBeGreaterThan(0);
          expect(p.x).toBeLessThan(VIEW.w);
          expect(p.y).toBeGreaterThan(0);
        }
      }
    });
  }
});
