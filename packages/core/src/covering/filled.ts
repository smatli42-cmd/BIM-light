// Otvor vyplněný jinou stěnou (čelo vikýře v líci fasády, zazdívka): líc v místnosti patří té stěně, ne stěně
// s otvorem (nález z praxe 2026-12-28). Stěna v otvoru může být tenčí a líc má pak hlouběji.
import { add, cross, dot, mul, pathLength, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { openingsOf } from '../opening/geometry.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { FaceSide } from './types.ts';

/** Jak hustě se tloušťka stěny prohledá (mm). */
const STEP = 20;

export interface Filler {
  readonly wallId: string;
  readonly side: FaceSide;
  /** O kolik je líc hlouběji než líc stěny s otvorem (mm). */
  readonly recess: number;
}

/** Rovnoběžná stěna uvnitř otvoru stěny `w` za bodem líce `p`; `n` míří do místnosti. */
export function fillerAt(model: Model, walls: readonly Wall[], w: Wall, p: Vec2, n: Vec2): Filler | null {
  const s = lengthAt(w.path, p);
  const inside = openingsOf(model, w.id).some(
    (o) => o.kind === 'through' && s > o.offset && s < o.offset + o.width,
  );
  if (!inside) return null;
  const { thickness } = wallSection(model, w, undefined, s / (pathLength(w.path) || 1));
  const others = walls.filter((x) => x.id !== w.id);
  for (const x of others) {
    const at = lengthAt(x.path, p);
    const st = stationAt(x.path, at);
    if (Math.abs(cross(n, st.normal)) > 0.1) continue;
    const outlines = wallGeometry(model, x, Number.NEGATIVE_INFINITY).outlines;
    const hit = Array.from({ length: Math.ceil(thickness / STEP) }, (_, i) => 1 + i * STEP).some((d) =>
      outlines.some((o) => pointInPolygon(add(p, mul(n, -d)), o)),
    );
    if (!hit) continue;
    const { faces } = wallSection(model, x, undefined, at / (pathLength(x.path) || 1));
    // Líc blíž místnosti: větší odsazení ve směru `n`.
    const toward = (o: number) => o * dot(n, st.normal);
    const side = toward(faces.ref) >= toward(faces.opp) ? 'ref' : 'opp';
    const recess = dot(sub(p, st.point), n) - toward(faces[side]);
    return { wallId: x.id, side, recess: Math.max(0, recess) };
  }
  return null;
}
