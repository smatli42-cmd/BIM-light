// Obdélníky obrysů ve výkresu: levná zkouška, jestli se dvě plochy vůbec mohou dotknout. Obrysy se nemění, obdélník
// se proto počítá jednou pro obrys.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';

export interface RingBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Obdélník kolem všech bodů obrysů; bez bodů prázdný (nedotkne se ničeho). */
export function boxOfRings(rings: readonly (readonly Vec2[])[]): RingBox {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of rings)
    for (const p of r) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
  return { x0, y0, x1, y1 };
}

const ofRing = new WeakMap<readonly Vec2[], RingBox>();
const ofShapes = new WeakMap<readonly PlanePolygon[], RingBox>();

export function ringBox(r: readonly Vec2[]): RingBox {
  const hit = ofRing.get(r);
  if (hit) return hit;
  const box = boxOfRings([r]);
  ofRing.set(r, box);
  return box;
}

/** Obdélník vnějších obrysů ploch. */
export function shapesBox(s: readonly PlanePolygon[]): RingBox {
  const hit = ofShapes.get(s);
  if (hit) return hit;
  const box = boxOfRings(s.map((x) => x.outer));
  ofShapes.set(s, box);
  return box;
}

/** O tolik (mm) se obdélníky smí míjet a pořád se počítají za dotyk. */
const NEAR = 1;

export const boxesMeet = (a: RingBox, b: RingBox): boolean =>
  a.x0 < b.x1 + NEAR && b.x0 < a.x1 + NEAR && a.y0 < b.y1 + NEAR && b.y0 < a.y1 + NEAR;
