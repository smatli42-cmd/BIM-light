// Kačírkový pás u okraje zelené střechy (plocha-strecha P4, Rozhodl Code P4 4): zóna desky odvozená z obrysu
// – obrys odsazený dovnitř o šířku pásu. Pás = deska minus vnitřek, vegetace = vnitřek minus otvory desky.
// Ukládá se jen šířka a materiál (základ 4); ostrovy desky (prostupy) pás zatím nemají.
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  type PlanePolygon,
} from '../covering/polygon.ts';
import { offsetPolyline } from '../railing/offset.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { sub, type Vec2 } from '../geometry/index.ts';

export interface EdgeStripZones {
  /** Pás po obvodu (kačírek). */
  readonly strip: PlanePolygon[];
  /** Zbytek plochy (vegetace). */
  readonly inner: PlanePolygon[];
}

const segDist = (p: Vec2, a: Vec2, b: Vec2): number => {
  const d = sub(b, a);
  const l2 = d.x * d.x + d.y * d.y;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * d.x, p.y - a.y - t * d.y);
};

/**
 * Odsazený obrys je platný vnitřek: kladná plocha a každý vrchol aspoň šířku pásu od obrysu. Pás širší než
 * půl desky (nebo než úzká část tvaru L) obrys převrátí přes střed – pak je celá deska pás.
 */
function innerRingOk(ring: readonly Vec2[], outline: readonly Vec2[], w: number): boolean {
  if (signedArea(ring) <= 0) return false;
  return ring.every((p) =>
    outline.every((a, i) => segDist(p, a, outline[(i + 1) % outline.length] ?? a) >= w - 1),
  );
}

/** Zóny pásu desky; null = deska pás nemá. */
export function edgeStripZones(slab: Slab): EdgeStripZones | null {
  const w = slab.edgeStrip?.width ?? 0;
  if (w <= 0) return null;
  const ccw = signedArea(slab.outline) > 0 ? [...slab.outline] : [...slab.outline].reverse();
  const first = ccw[0];
  if (!first) return null;
  // Doleva od obrysu proti směru hodin = dovnitř desky.
  const ring = offsetPolyline([...ccw, first], w).slice(0, -1);
  const whole = difference(planePolygon(slab.outline), slab.holes ?? []);
  const inner = innerRingOk(ring, ccw, w) ? intersectPolys(planePolygon(ring), whole) : [];
  return {
    strip: difference(
      whole,
      inner.map((p) => p.outer),
    ),
    inner,
  };
}

/** Plochy pásu a vegetace (m², na 3 desetinná místa) v půdorysu desky `plan` bez otvorů; null = deska pás nemá. */
export function edgeStripAreas(slab: Slab, plan: readonly PlanePolygon[]) {
  const z = edgeStripZones(slab);
  if (!z) return null;
  const m2 = (polys: readonly PlanePolygon[]) =>
    Math.round(polygonsArea(intersectPolys(polys, plan)) / 1e3) / 1e3;
  return {
    width: slab.edgeStrip?.width ?? 0,
    materialId: slab.edgeStrip?.materialId ?? null,
    strip: m2(z.strip),
    inner: m2(z.inner),
  };
}
