// Podchodná výška (ČSN 73 4130, katalog-schodiste 15): svisle nad přední hranou každého stupně ke spodnímu
// líci desky nad ním. Otvor v desce (i ostrov desky) místo uvolní. Střecha a trámy krovu až s otvorem v S2.
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Model, Status } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { pointInSlab } from '../slab/pick.ts';
import { allSlabs } from '../slab/queries.ts';
import { slabOpeningsOf } from '../slab-opening/geometry.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { StairLayout } from './layout.ts';

export interface StairHeadroom {
  /** Nejmenší podchodná výška nad stupni (mm); null = nad schodištěm není žádná deska. */
  readonly min: number | null;
  /** Číslo stupně (podstupnice) s nejmenší výškou. */
  readonly at: number | null;
}

/** Body u přední hrany nášlapu: oba kraje a střed, o 2 % dovnitř nášlapu (hrana otvoru = hrana stupně). */
function frontPoints(outline: readonly Vec2[]): Vec2[] {
  // Obrys stupně začíná pravým a končí levým bodem přední hrany (layout.ts, i kosé stupně).
  const a = outline[0] as Vec2;
  const d = outline[outline.length - 1] as Vec2;
  const center = mul(
    outline.reduce((s, p) => add(s, p), { x: 0, y: 0 }),
    1 / outline.length,
  );
  const inward = (p: Vec2) => add(p, mul(add(center, mul(p, -1)), 0.02));
  return [inward(a), inward(mul(add(a, d), 0.5)), inward(d)];
}

/** Spodní líc nejnižší desky nad úrovní z v bodě p, nebo null (bouraná deska nové schodiště neomezí a naopak). */
function ceilingAt(model: Model, p: Vec2, z: number, status: Status): number | null {
  let best: number | null = null;
  for (const s of allSlabs(model)) {
    if (s.variant.kind !== 'main' || !canJoinStatus(s.status, status) || !pointInSlab(s, p)) continue;
    const lv = slabLevels(model, s);
    // Deska, jejíž horní líc je nad nášlapem, překáží (i když nášlap leží v její tloušťce → výška 0).
    if (lv.top <= z + 1) continue;
    if (slabOpeningsOf(model, s.id).some((o) => pointInPolygon(p, o.outline))) continue;
    const bottom = Math.max(lv.bottom, z);
    if (best === null || bottom < best) best = bottom;
  }
  return best;
}

export function stairHeadroom(model: Model, layout: StairLayout, status: Status): StairHeadroom {
  let min: number | null = null;
  let at: number | null = null;
  for (const t of layout.treads) {
    for (const p of frontPoints(t.outline)) {
      const c = ceilingAt(model, p, t.z, status);
      if (c !== null && (min === null || c - t.z < min)) {
        min = c - t.z;
        at = t.number;
      }
    }
  }
  return { min, at };
}
