// Souřadnice situace: sever nahoře, mm od počátku projektu (navrh-situace 6.7). Snímky a parcely jsou v S-JTSK, takže
// se jen posunou; otočí se stavba podle natočení projektu.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Georeference } from '../model/types.ts';
import { toJtsk } from '../terrain/place.ts';
import type { JtskBox, JtskPoint } from '../terrain/types.ts';

export interface PlanBox {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Bod S-JTSK (m) v situaci (mm). */
export const toPlan = (g: Georeference, [e, n]: JtskPoint): Vec2 =>
  vec((e + g.sjtskY) * 1000, (n + g.sjtskX) * 1000);

/** Bod situace (mm) v S-JTSK (m, na cm). */
export const fromPlan = (g: Georeference, p: Vec2): JtskPoint => {
  const r = (v: number) => Math.round(v * 100) / 100;
  return [r(p.x / 1000 - g.sjtskY), r(p.y / 1000 - g.sjtskX)];
};

/** Bod stavby (mm) v situaci: otočený podle natočení projektu. */
export const houseToPlan = (g: Georeference, p: Vec2): Vec2 => toPlan(g, toJtsk(g, p));

export const boxToPlan = (g: Georeference, b: JtskBox): PlanBox => ({
  min: toPlan(g, [b.x0, b.y0]),
  max: toPlan(g, [b.x1, b.y1]),
});

export const corners = ({ min, max }: PlanBox): Vec2[] => [min, vec(max.x, min.y), max, vec(min.x, max.y)];

export const boxOf = (pts: readonly Vec2[]): PlanBox | null => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return x1 >= x0 ? { min: vec(x0, y0), max: vec(x1, y1) } : null;
};

export const boxesMeet = (a: PlanBox, b: PlanBox) =>
  a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y;

export const inBox = (p: Vec2, b: PlanBox, pad = 0) =>
  p.x >= b.min.x + pad && p.x <= b.max.x - pad && p.y >= b.min.y + pad && p.y <= b.max.y - pad;
