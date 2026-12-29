// Zarážky konce ramene při kreslení stopy (doplněk E2): konec ramene se chytá na celé stupně, na líce stěn,
// na hranu otvoru ve stropě a na hranu desky podlaží (podesta před vchodem). Tady jen délky, ve kterých hrana ramene (paprsek z levého a pravého okraje
// ve směru výstupu) narazí na líc stěny podlaží nebo hranu otvoru v desce nad ním; výběr nejbližší zarážky
// k kurzoru dělá nástroj. Čistá geometrie bez DOM.
import { add, mul, pathIntersections, type Path, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { allSlabs } from '../slab/queries.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { WallGeometry } from '../wall/geometry.ts';

export interface FlightStop {
  readonly length: number;
  readonly label: string;
}

const FAR = 1e6;

const closed = (p: readonly Vec2[]): Path[] =>
  p.map((a, i) => ({ kind: 'line', start: a, end: p[(i + 1) % p.length] as Vec2 }));

/** Obrysy otvorů v deskách téhož podlaží a podlaží těsně nad ním (strop nad schodištěm). */
export function openingOutlinesAbove(model: Model, storeyId: string): (readonly Vec2[])[] {
  const cur = model.storeys[storeyId];
  if (!cur) return [];
  const top = cur.elevation + cur.height + 1;
  return allSlabOpenings(model)
    .filter((o) => {
      const st = model.storeys[o.storeyId];
      return !!st && st.elevation >= cur.elevation && st.elevation <= top;
    })
    .map((o) => o.outline);
}

/** Obrysy desek podlaží: rameno končí na hraně podesty nebo stropu (zkušební stavby 4-5). */
export function slabOutlinesAt(model: Model, storeyId: string): (readonly Vec2[])[] {
  return allSlabs(model)
    .filter((s) => s.storeyId === storeyId)
    .map((s) => s.outline);
}

/** Délky od první hrany ramene, ve kterých okraj ramene narazí na líc stěny, hranu otvoru nebo desky. */
export function flightStops(
  start: readonly [Vec2, Vec2],
  dir: Vec2,
  geoms: readonly WallGeometry[],
  openings: readonly (readonly Vec2[])[],
  slabs: readonly (readonly Vec2[])[] = [],
): FlightStop[] {
  const out: FlightStop[] = [];
  const hit = (paths: readonly Path[], label: string) => {
    for (const p0 of start) {
      const ray: Path = { kind: 'line', start: p0, end: add(p0, mul(dir, FAR)) };
      for (const f of paths)
        for (const q of pathIntersections(ray, f, 1e-6)) {
          const t = (q.x - p0.x) * dir.x + (q.y - p0.y) * dir.y;
          if (t > 1) out.push({ length: t, label });
        }
    }
  };
  for (const g of geoms) hit([g.faces.ref, g.faces.opp], 'líc stěny');
  for (const o of openings) hit(closed(o), 'hrana otvoru');
  for (const s of slabs) hit(closed(s), 'hrana desky');
  return out.sort((a, b) => a.length - b.length);
}

/** Délka ramene přichycená k zarážce v dosahu `tol`, jinak na celé stupně b (aspoň jeden stupeň). */
export function snapFlightLength(
  raw: number,
  going: number,
  stops: readonly FlightStop[],
  tol: number,
): { length: number; label: string | null } {
  let best: FlightStop | null = null;
  for (const s of stops)
    if (Math.abs(s.length - raw) <= tol && (!best || Math.abs(s.length - raw) < Math.abs(best.length - raw)))
      best = s;
  if (best) return { length: best.length, label: best.label };
  const k = Math.max(1, Math.round(raw / going));
  return { length: k * going, label: null };
}
