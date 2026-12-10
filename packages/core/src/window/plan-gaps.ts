// Mezery ve vrstvách stěny od okna / dveří s tvarem nebo ostěním (katalog okna-dveře 11): vrstvy se
// přeruší v nejširším místě výřezu a v úseku se vrátí kusy stěny, které výřez nezasáhne (ozub polodrážky,
// klín šikmého ostění). Počítá se v rovině (x, v) a převede do půdorysu (základ 4).
import pc from 'polygon-clipping';
import type { Vec2 } from '../geometry/index.ts';
import { frameLayers } from '../junction/frame.ts';
import type { Gap } from '../junction/types.ts';
import type { Model } from '../model/types.ts';
import { jambHalfPlane } from '../opening/jamb-map.ts';
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { fillPlanSlice } from './cut.ts';
import { planRing, sOfX } from './place.ts';

/**
 * Obrys bez zdvojených a přímých vrcholů: zlomy ostění se vzorkují ±0,001 mm (window/cut.ts) a takové
 * mikrohrany rozbijí slučování kousků vrstvy (junction mergePieces) – stěna by z půdorysu zmizela.
 */
function cleanRing(pts: readonly Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const q of pts) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(q.x - last.x, q.y - last.y) > 0.05) out.push(q);
  }
  while (out.length > 1 && Math.hypot(out[0]!.x - out.at(-1)!.x, out[0]!.y - out.at(-1)!.y) <= 0.05)
    out.pop();
  const straight = (a: Vec2, b: Vec2, c: Vec2) =>
    Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) <=
    1e-3 * Math.hypot(c.x - a.x, c.y - a.y);
  return out.filter(
    (q, i) => !straight(out[(i - 1 + out.length) % out.length]!, q, out[(i + 1) % out.length]!),
  );
}

/** Mezery od výplně s tvarem / ostěním v rovině řezu `level` (nad ±0,000), nebo null = běžný otvor. */
export function shapedFillGaps(model: Model, wall: Wall, o: Opening, level: number): Gap[] | null {
  const hit = fillPlanSlice(model, o, level);
  if (!hit) return null;
  const { place: p, poly } = hit;
  const xs = poly.map((q) => q.x);
  const sa = sOfX(p, Math.min(...xs));
  const sb = sOfX(p, Math.max(...xs));
  const [s0, s1] = sa < sb ? [sa, sb] : [sb, sa];
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const jp = (s: number, dir: -1 | 1) => jambHalfPlane(wall.path, o, s, dir);
  const keep = [[jp(s0, -1)], [jp(s0, 1), jp(s1, 1)]];
  return frameLayers(model, wall).map((l) => {
    const va = (l.lo - p.vExt) * p.inward;
    const vb = (l.hi - p.vExt) * p.inward;
    const band: Vec2[] = [
      { x: x0, y: Math.min(va, vb) },
      { x: x1, y: Math.min(va, vb) },
      { x: x1, y: Math.max(va, vb) },
      { x: x0, y: Math.max(va, vb) },
    ];
    const ring = (pts: readonly Vec2[]) => pts.map((q) => [q.x, q.y] as [number, number]);
    const pieces = pc.difference([ring(band)], [ring(poly)]);
    // Jen vnější obrysy (bez uzavíracího bodu); díra by znamenala otvor, který stěnu nepřeruší celou.
    const extras = pieces.map(([outer]) =>
      planRing(p, cleanRing((outer ?? []).slice(0, -1).map(([x, y]) => ({ x, y })))),
    );
    return extras.length ? { layer: l.index, keep, extras } : { layer: l.index, keep };
  });
}
