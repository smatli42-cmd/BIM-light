// Čáry ramene se zabíhavými stupni v půdorysu (S4a, ČSN 01 3420 jako u rovného ramene): okraje ramene po
// stupních, přední hrany stupňů a výstupní čára (s obloukem v lomu). Rovina řezu přeruší rameno u stupně, jehož
// nášlap ji dosáhne; čára řezu jde přes výstupní čáru v tom místě, odkloněná o úhel od kolmice k výstupní čáře.
// Díly ramene daleko od řezu se zařadí podle výšky (nekříží je prodloužená čára řezu z jiného úseku lomu).
import { add, cross, dist, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { lineHits, polyLength, pointAtLength, subPolyline } from './polyline.ts';

/** Délka po okraji (polyline) v bodě p hrany (nejbližší průsečík hrany s okrajem). */
function sideStation(side: readonly Vec2[], a: Vec2, b: Vec2, at: Vec2): number {
  const hits = lineHits(side, a, norm(sub(b, a)));
  hits.sort((x, y) => dist(x.p, at) - dist(y.p, at));
  return hits[0]?.s ?? 0;
}

/** Úseky levého a pravého okraje po stupních (k = 1…treads) a hrany k = 0…treads. */
export function winderPieces(run: StairRun): { sides: Vec2[][][]; edges: (readonly [Vec2, Vec2])[] } {
  const ls = run.edges.map(([a, b]) => sideStation(run.left, a, b, a));
  const rs = run.edges.map(([a, b]) => sideStation(run.right, a, b, b));
  const sides = run.edges
    .slice(1)
    .map((_, i) => [
      subPolyline(run.left, ls[i] as number, ls[i + 1] as number),
      subPolyline(run.right, rs[i] as number, rs[i + 1] as number),
    ]);
  return { sides, edges: [...run.edges] };
}

/** Bod a směr čáry řezu na výstupní čáře v délce s (úhel od kolmice). */
export function walkBreak(run: StairRun, s: number, angleDeg: number): { at: Vec2; dir: Vec2; t: Vec2 } {
  const L = polyLength(run.walk);
  const at = pointAtLength(run.walk, Math.min(L, Math.max(0, s)));
  const t = norm(
    sub(pointAtLength(run.walk, Math.min(L, s + 1)), pointAtLength(run.walk, Math.max(0, s - 1))),
  );
  const a = (angleDeg * Math.PI) / 180;
  return { at, t, dir: add(mul(leftNormal(t), Math.cos(a)), mul(t, Math.sin(a))) };
}

/** Rozdělí lomenou čáru čarou řezu (o + d) na část před (proti směru t) a za. */
export function splitPolyline(pts: readonly Vec2[], o: Vec2, d: Vec2, t: Vec2): [Vec2[][], Vec2[][]] {
  const side = (x: Vec2) => cross(d, sub(x, o)) * Math.sign(cross(d, t));
  const lo: Vec2[][] = [];
  const hi: Vec2[][] = [];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1] as Vec2;
    const q = pts[i] as Vec2;
    const [sp, sq] = [side(p), side(q)];
    if (sp <= 0 && sq <= 0) lo.push([p, q]);
    else if (sp >= 0 && sq >= 0) hi.push([p, q]);
    else {
      const x = add(p, mul(sub(q, p), sp / (sp - sq)));
      lo.push(sp < 0 ? [p, x] : [x, q]);
      hi.push(sp < 0 ? [x, q] : [p, x]);
    }
  }
  return [lo, hi];
}

/** Délka řezu po výstupní čáře ramene (nášlap stupně dosáhne roviny řezu). */
export const cutStation = (g: StairGeometry, run: StairRun, cutZ: number): number =>
  Math.min(run.treads * run.going, Math.max(0, ((cutZ - run.zStart - run.rise) * run.going) / run.rise));

/** Táž hrana na další otáčce vřetena leží v půdorysu o pár milimetrů vedle (lomená čára místo oblouku), mm. */
const SAME_SPOT = 5;

/**
 * Délky po čáře (okraj, schodnice, zábradlí) v průsečících s hranami stupňů ramene. Čára, která se vrací po sobě
 * (vnitřní okraj U bez zrcadla, točité přes 360°), má v témže místě víc délek – bere se první, která nejde zpátky.
 * Odsazený okraj po oblouku začíná o pár mm vedle první hrany – průsečík se hledá i v prodloužení konců.
 */
export function stationsOn(run: StairRun, line: readonly Vec2[]): number[] {
  let last = -Infinity;
  return run.edges.map(([a, c]) => {
    const m = mul(add(a, c), 0.5);
    const hits = lineHits(line, a, norm(sub(c, a)), 20).map((h) => ({ s: h.s, d: dist(h.p, m) }));
    const best = Math.min(...hits.map((h) => h.d));
    const ties = hits.filter((h) => h.d < best + SAME_SPOT).sort((x, y) => x.s - y.s);
    last = (ties.find((h) => h.s >= last - 0.5) ?? ties[0])?.s ?? Math.max(0, last);
    return last;
  });
}
