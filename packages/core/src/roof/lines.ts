// Hrany střechy s druhem (rozhodnutí 11): okap, štít (štítová hrana), hřeben, nároží, úžlabí. Druh se určí
// z geometrie: sousední rovina za hranou leží níž než pokračování této roviny = vypouklá hrana (hřeben /
// nároží), výš = úžlabí. Nároží spojuje roviny sousedních hran obrysu, hřeben ostatní a vodorovné.
import type { Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from './edge-lines.ts';
import type { RoofGeometry, RoofPlane } from './planes.ts';
import { planeZ } from './planes.ts';
import type { Vec3 } from './skeleton.ts';

export type RoofLineKind = 'eave' | 'gable' | 'ridge' | 'hip' | 'valley';
export const ROOF_LINE_KINDS: readonly RoofLineKind[] = ['eave', 'gable', 'ridge', 'hip', 'valley'];

export interface RoofLine {
  readonly kind: RoofLineKind;
  readonly a: Vec3;
  readonly b: Vec3;
  /** Indexy hran obrysu rovin po stranách (okap a štít jen jedna). */
  readonly planes: readonly number[];
  /** Nižší rovina končí o stěnu mezištítu – shora ji kryje přesah vyšší roviny, lištu nemá. */
  readonly abut?: true;
  /** Přesah štítu tu jen dosedne na sousední rovinu (odskok půdorysu) – pod hranou není nárožní ani úžlabní krokev. */
  readonly overlap?: true;
}

function kindBetween(
  g: Pick<RoofGeometry, 'refZ' | 'edges'>,
  i: number,
  j: number,
  a: Vec3,
  b: Vec3,
  n: number,
): RoofLineKind {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // Krok 10 mm doprava od směru a→b = do sousední roviny (rovina i leží vlevo).
  const q: Vec2 = {
    x: (a.x + b.x) / 2 + ((b.y - a.y) / len) * 10,
    y: (a.y + b.y) / 2 - ((b.x - a.x) / len) * 10,
  };
  const convex = planeZ(g, i, q) > planeZ(g, j, q);
  if (!convex) return 'valley';
  const adjacent = Math.abs(i - j) === 1 || Math.abs(i - j) === n - 1;
  return adjacent && Math.abs(a.z - b.z) > 1 ? 'hip' : 'ridge';
}

/** Společná hrana rovin i a j po celé délce: u mezištítu jde na nižší rovině dál, až ke stěně pod přesah. */
function longest(planes: readonly RoofPlane[], i: number, j: number, a: Vec3, b: Vec3): [Vec3, Vec3] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const other = planes.find((p) => p.edge === j);
  if (!other || len < 1) return [a, b];
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const along = (q: Vec2) => (q.x - a.x) * d.x + (q.y - a.y) * d.y;
  const off = (q: Vec2) => Math.abs((q.x - a.x) * d.y - (q.y - a.y) * d.x);
  let ends: [Vec3, Vec3] = [a, b];
  other.bounds.forEach((bd, k) => {
    if (bd.kind !== 'plane' || bd.plane !== i || bd.overlap) return;
    const [p, q] = [other.polygon[(k + 1) % other.polygon.length], other.polygon[k]] as [Vec3, Vec3];
    if (off(p) > 1 || off(q) > 1 || along(q) < 1 || along(p) > len - 1) return;
    ends = [along(p) < -1 ? p : ends[0], along(q) > len + 1 ? q : ends[1]];
  });
  return ends;
}

export function classifyLines(
  planes: readonly RoofPlane[],
  edges: readonly EdgeLine[],
  g: Pick<RoofGeometry, 'refZ' | 'edges'>,
): RoofLine[] {
  const out: RoofLine[] = [];
  for (const p of planes) {
    p.polygon.forEach((a, k) => {
      const b = p.polygon[(k + 1) % p.polygon.length] as Vec3;
      if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 1) return;
      const bd = p.bounds[k];
      if (!bd || bd.kind === 'eave') out.push({ kind: 'eave', a, b, planes: [p.edge] });
      else if (bd.kind === 'gable')
        out.push({ kind: 'gable', a, b, planes: [p.edge], ...(bd.abut && { abut: true }) });
      else if (bd.plane > p.edge || bd.overlap) {
        const [u, v] = bd.overlap ? [a, b] : longest(planes, p.edge, bd.plane, a, b);
        const kind = kindBetween(g, p.edge, bd.plane, u, v, edges.length);
        out.push({ kind, a: u, b: v, planes: [p.edge, bd.plane], ...(bd.overlap && { overlap: true }) });
      }
    });
  }
  return out;
}
