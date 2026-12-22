// Obrys přechodu ze sklonu stěny (STAV-tvary-3d Z): předchozí obrys zmenšený o výšku / tan(sklon). Jeden sklon obrys
// odsadí po celém obvodu, čtyři (vlevo, vpravo, vzadu, vpředu) posunou strany jeho obálky – vana 60° a 75° na čelech.
import type { Vec2 } from '../geometry/index.ts';
import { insetRing } from '../mesh/index.ts';
import type { LoftSlope } from './loft-types.ts';
import type { Row } from './loft-wall.ts';
import { num, type ShapeCtx } from './shape-context.ts';

/** Rozsah sklonu (°): 90 = kolmá stěna, méně se zužuje, víc rozšiřuje. */
export const SLOPE_RANGE = [5, 175] as const;
/** Kratší strana obálky (mm) už není obrys. */
const LEAST = 1;

const insetOf = (height: number, deg: number) =>
  Math.abs(deg - 90) < 1e-9 ? 0 : height / Math.tan((deg * Math.PI) / 180);

/** Obálka zmenšená na každé straně o jinou míru; body se posunou úměrně. */
function squeezed(pts: readonly Vec2[], [l, r, b, f]: readonly number[]): Vec2[] | null {
  const scale = (key: 'x' | 'y', lo: number, hi: number) => {
    const all = pts.map((p) => p[key]);
    const [a, e] = [Math.min(...all), Math.max(...all)];
    const k = (e - a - lo - hi) / (e - a);
    return e - a - lo - hi < LEAST ? null : (v: number) => a + lo + (v - a) * k;
  };
  const [x, y] = [scale('x', l ?? 0, r ?? 0), scale('y', b ?? 0, f ?? 0)];
  return x && y && pts.map((p) => ({ x: x(p.x), y: y(p.y) }));
}

/** Obrys ve výšce w se sklonem stěny od obrysu `before`; null = chyba (nahlášená). */
export function slopedRing(
  before: Row,
  slope: LoftSlope,
  w: number,
  path: string,
  c: ShapeCtx,
): Vec2[] | null {
  const list = Array.isArray(slope) ? (slope as readonly (string | number)[]) : [slope as string | number];
  const values = list.map((f, i) => num(f, list.length > 1 ? `${path}[${i}]` : path, c));
  if (values.some((v) => v === null)) return null;
  const degs = values as number[];
  const bad = degs.find((v) => v < SLOPE_RANGE[0] || v > SLOPE_RANGE[1]);
  if (bad !== undefined) {
    c.issues.push({ path, message: `sklon ${bad}° – jen ${SLOPE_RANGE.join('–')}° (90 = kolmá stěna)` });
    return null;
  }
  const by = degs.map((v) => insetOf(Math.abs(w - before.w), v));
  const out = by.length > 1 ? squeezed(before.pts, by) : insetRing(before.pts, by[0] ?? 0);
  if (!out)
    c.issues.push({
      path,
      message: 'stěna s tímto sklonem se sevře dřív, než dojde do výšky at – zvětši sklon nebo zmenši výšku',
    });
  return out;
}
