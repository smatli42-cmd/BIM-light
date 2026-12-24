// Souřadnice situace: mm od počátku projektu (navrh-situace 6.7). Sever nahoře: snímky a parcely ze S-JTSK se jen
// posunou a otočí se stavba. Pohled otočený podle domu má souřadnice stavby a otočí se podklady.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Georeference } from '../model/types.ts';
import { toJtsk, toLocal } from '../terrain/place.ts';
import type { JtskBox, JtskPoint } from '../terrain/types.ts';
import type { SitePlan } from './types.ts';

export interface PlanBox {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Poloha projektu s tím, co je v pohledu nahoře. */
export type PlanFrame = Georeference & { readonly byHouse?: true };
const turned = new WeakMap<Georeference, PlanFrame>();

/** Souřadnice pohledu; pro stejnou polohu projektu vždy tentýž objekt (klíč mezipamětí). */
export function planFrame(g: Georeference, plan: Pick<SitePlan, 'up'> | undefined): PlanFrame {
  if (plan?.up !== 'house') return g;
  const known = turned.get(g) ?? { ...g, byHouse: true };
  turned.set(g, known);
  return known;
}

/** Bod S-JTSK (m) v situaci (mm). */
export const toPlan = (g: PlanFrame, p: JtskPoint): Vec2 =>
  g.byHouse ? toLocal(g, p) : vec((p[0] + g.sjtskY) * 1000, (p[1] + g.sjtskX) * 1000);

/** Bod situace (mm) v S-JTSK (m, na cm). */
export const fromPlan = (g: PlanFrame, p: Vec2): JtskPoint => {
  const r = (v: number) => Math.round(v * 100) / 100;
  const [e, n] = g.byHouse ? toJtsk(g, p) : [p.x / 1000 - g.sjtskY, p.y / 1000 - g.sjtskX];
  return [r(e), r(n)];
};

/** Bod stavby (mm) v situaci: otočený podle natočení projektu. */
export const houseToPlan = (g: PlanFrame, p: Vec2): Vec2 => (g.byHouse ? p : toPlan(g, toJtsk(g, p)));

/** Rohy výřezu S-JTSK v situaci od jihozápadního proti směru hodin. */
export const cornersToPlan = (g: PlanFrame, b: JtskBox): Vec2[] =>
  ([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]] as const).map((p) => toPlan(g, p)); // prettier-ignore

/** Obdélník situace, do kterého se výřez S-JTSK vejde. */
export const boxToPlan = (g: PlanFrame, b: JtskBox): PlanBox => boxOf(cornersToPlan(g, b)) as PlanBox;

/** Výřez S-JTSK, který obdélník situace celý pokryje. */
export function boxFromPlan(g: PlanFrame, b: PlanBox): JtskBox {
  const pts = corners(b).map((p) => fromPlan(g, p));
  const of = (k: 0 | 1) => pts.map((p) => p[k]);
  return { x0: Math.min(...of(0)), y0: Math.min(...of(1)), x1: Math.max(...of(0)), y1: Math.max(...of(1)) };
}

/** Natočení pohledu od severu (rad): o kolik se otočí severka. */
export const northAngle = (g: PlanFrame): number => (g.byHouse ? (g.rotationDeg * Math.PI) / 180 : 0);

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
