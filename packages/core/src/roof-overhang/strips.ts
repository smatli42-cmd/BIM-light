// Pás přesahu u mezištítu stupňovitého domu: rovina, jejíž okap pokračuje za mezištítem, přes něj přesahuje jen
// v části nad nižším křídlem (body 10 a 11 z 2026-12-24). Ořez poloprostorem by uřízl i zbytek roviny, proto se
// okraj pásu posune z čela přesahu na hranici přesahu.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';

export interface OverhangStrip {
  /** Štítová hrana obrysu. */
  readonly edge: number;
  /** Část roviny, ve které pás leží (od nižšího hřebene nahoru). */
  readonly above: HalfSpace;
}

/** Štítová hrana, kterou okap roviny přechází – přesah má jen v pásu. */
export const crossed = (own: EdgeLine, g: EdgeLine): boolean =>
  [own.a, own.b].some((q) => dot(g.n, q) <= g.c - 1);

/** Pásy přesahu roviny u mezištítů. */
export function overhangStrips(geo: RoofGeometry, plane: number): OverhangStrip[] {
  const p = geo.planes.find((q) => q.edge === plane);
  const own = geo.edges[plane];
  if (!p || !own) return [];
  return p.bounds.flatMap((b, k) => {
    const g = b.kind === 'gable' && !b.abut ? geo.edges[b.edge] : undefined;
    if (b.kind !== 'gable' || !g || !crossed(own, g)) return [];
    const [q0, q1] = [p.polygon[k], p.polygon[(k + 1) % p.polygon.length]] as [Vec2, Vec2];
    const from = Math.min(dot(own.n, q0), dot(own.n, q1));
    return [{ edge: b.edge, above: { n: { x: own.n.x, y: own.n.y, z: 0 }, k: from } }];
  });
}

/** Posun čela pásu na čáru `k` (n · q): vrchol na čele se posune po hraně, která k čelu přichází. */
export interface StripCut {
  readonly n: Vec2;
  readonly face: number;
  readonly k: number;
}

/** Posun čela pásů na hranici přesahu (`k` = n · q hranice); bez přesahu za hranicí nic. */
export function stripCuts(
  geo: RoofGeometry,
  strips: readonly OverhangStrip[],
  line: (edge: number, e: EdgeLine) => number,
): StripCut[] {
  return strips.flatMap((s) => {
    const e = geo.edges[s.edge] as EdgeLine;
    const cut = { n: e.n, face: e.c - e.overhang, k: line(s.edge, e) };
    return cut.k - cut.face > 0.5 ? [cut] : [];
  });
}

export function slideStrips<T extends Vec2>(poly: readonly T[], cuts: readonly StripCut[]): T[] {
  return cuts.reduce<T[]>((pts, c) => slide(pts, c), [...poly]);
}

function slide<T extends Vec2>(pts: readonly T[], c: StripCut): T[] {
  const s = pts.map((p) => dot(c.n, p) - c.face);
  const n = pts.length;
  return pts.map((p, i) => {
    if (Math.abs(s[i] as number) > 0.5) return p;
    const j = [(i + n - 1) % n, (i + 1) % n].find((x) => Math.abs(s[x] as number) > 0.5);
    if (j === undefined) return p;
    const q = pts[j] as T;
    const t = (c.k - c.face - (s[i] as number)) / ((s[j] as number) - (s[i] as number));
    const at = (a: number, b: number) => a + (b - a) * t;
    const [z0, z1] = [(p as { z?: number }).z, (q as { z?: number }).z];
    return {
      ...p,
      x: at(p.x, q.x),
      y: at(p.y, q.y),
      ...(z0 !== undefined && z1 !== undefined && { z: at(z0, z1) }),
    };
  });
}
