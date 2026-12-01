// Otvor ve stropě ze schodiště (rozhodnutí prvky stavby 15 [R], katalog-schodiste 19–20): schodiště samo
// vyřízne desky nad sebou tam, kde by podchodná výška (ČSN 73 4130) nevyšla – sjednocení nášlapů a podest,
// nad kterými je spodní líc desky níž než nášlap + potřebná výška. Otvor je běžný otvor v desce (IfcOpening-
// Element) s vazbou na generátor (jako otvor vikýře); ruční úprava ho zamkne (základ 16).
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { union } from '../covering/polygon.ts';
import { polygonsOverlap } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { requiredHeadroom } from './calc.ts';
import type { StairGeometry } from './geometry.ts';

export interface StairHole {
  /** Klíč v generátoru: podlaží desek + pořadí. */
  readonly key: string;
  readonly storeyId: Id;
  readonly outline: readonly Vec2[];
  readonly hostIds: readonly Id[];
}

/** Vynechá body v přímce (sjednocení obdélníků je nechává na hranách). */
function simplify(ring: readonly Vec2[]): Vec2[] {
  const out = ring.filter((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length] as Vec2;
    const b = ring[(i + 1) % ring.length] as Vec2;
    return Math.abs(cross(sub(p, a), sub(b, p))) > 1e-3 * Math.hypot(b.x - a.x, b.y - a.y);
  });
  return out.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

/** Potřebná výška nad nášlapem: podchodná výška ze sady pravidel (nejméně vzorec 1500 + 750 / cos α). */
export const neededHeadroom = (g: StairGeometry): number =>
  Math.max(g.rules?.headroomMin ?? 2100, requiredHeadroom(g.steps.slope));

/** Obrysy otvorů ve stropě, které schodiště potřebuje (po podlažích desek). */
export function stairHoleOutlines(model: Model, g: StairGeometry): StairHole[] {
  const need = neededHeadroom(g);
  const pieces = [
    ...g.layout.treads.map((t) => ({ outline: t.outline, z: t.z })),
    ...g.layout.landings.map((l) => ({ outline: l.outline, z: l.z })),
  ];
  const byStorey = new Map<Id, { rects: Vec2[][]; slabs: Set<Id> }>();
  for (const s of allSlabs(model)) {
    if (s.variant.kind !== 'main') continue;
    const lv = slabLevels(model, s);
    const hit = pieces.filter(
      (p) => lv.top > p.z + 1 && lv.bottom - p.z < need && polygonsOverlap(s.outline, p.outline),
    );
    if (!hit.length) continue;
    const e = byStorey.get(s.storeyId) ?? { rects: [], slabs: new Set<Id>() };
    e.rects.push(...hit.map((p) => [...p.outline]));
    e.slabs.add(s.id);
    byStorey.set(s.storeyId, e);
  }
  return [...byStorey.entries()].flatMap(([storeyId, e]) =>
    union([], e.rects).map((poly, i) => ({
      key: `stair-hole:${storeyId}:${i}`,
      storeyId,
      outline: simplify(poly.outer),
      hostIds: allSlabs(model)
        .filter((s) => e.slabs.has(s.id) && polygonsOverlap(s.outline, poly.outer))
        .map((s) => s.id),
    })),
  );
}

/** Otvory, které schodiště vytvořilo (i zamčené). */
export const stairHoles = (model: Model, stairId: Id): SlabOpening[] =>
  Object.values(model.slabOpenings).filter(
    (o) => o.generator?.generatorId === stairId && !!o.generator.key?.startsWith('stair-hole:'),
  );
