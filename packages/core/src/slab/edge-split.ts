// Rozdělení hrany, když se části rozdělené stěny rozjedou (návrh deska-sleduje-stěny 3.2 bod 8): hrana nesla
// víc stěn za sebou na jedné čáře (přímce nebo oblouku); po změně už na jedné čáře neleží → každá stěna dostane
// svou hranu. Čáry, které se v místě styku rozestoupily, spojí nová volná hrana (schod), jinak je tam nový roh.
import {
  arcData,
  carrierOf,
  cross,
  dist,
  dot,
  mid,
  norm,
  nearestOnPath,
  pointAt,
  projectOnCarrier,
  sub,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { findWall } from '../wall/queries.ts';
import { CONTACT_TOL } from './contact.ts';
import { edgeStarts, leftDistance, wallEdgePath } from './edge-path.ts';
import type { SlabEdge } from './types.ts';

const PARALLEL = Math.sin((0.1 * Math.PI) / 180);

export interface SplitResult {
  readonly outline: Vec2[];
  readonly edges: SlabEdge[];
  /** Kolik hran přibylo. */
  readonly added: number;
}

type Piece = { readonly id: string; readonly path: Path };

const dirOf = (p: Path) => norm(sub(p.end, p.start));
const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;
const parallel = (a: Path, b: Path) => Math.abs(cross(dirOf(a), dirOf(b))) < PARALLEL;

/** Leží druhá čára na téže přímce / kružnici jako první (do tolerance)? */
function sameCurve(a: Path, b: Path): boolean {
  if (isArc(a) !== isArc(b)) return false;
  if (!isArc(a) || !isArc(b)) return parallel(a, b) && Math.abs(leftDistance(a, b.start)) < CONTACT_TOL;
  const [x, y] = [arcData(a), arcData(b)];
  return dist(x.center, y.center) < CONTACT_TOL && Math.abs(x.radius - y.radius) < CONTACT_TOL;
}

/** Jak daleko po lomené čáře `pts` leží bod nejbližší bodu `p` (mm od začátku). */
function station(pts: readonly Vec2[], p: Vec2): number {
  let at = 0;
  let best = { s: 0, d: Infinity };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [start, end] = [pts[i] as Vec2, pts[i + 1] as Vec2];
    const len = dist(start, end);
    const n = nearestOnPath({ kind: 'line', start, end }, p);
    if (n.distance < best.d) best = { s: at + dist(start, n.point), d: n.distance };
    at += len;
  }
  return best.s;
}

/** Části hrany (živé stěny) seřazené po směru hrany `pts`, nebo null, když hranu dělit nelze. */
function pieces(model: Model, edge: SlabEdge, pts: readonly Vec2[]): Piece[] | null {
  const link = edge.link;
  if (!link || link.wallIds.length < 2) return null;
  const out: Piece[] = [];
  for (const id of link.wallIds) {
    const wall = findWall(model, id);
    if (wall) out.push({ id, path: wallEdgePath(model, wall, link) });
  }
  if (out.length < 2) return null;
  const at = (x: Piece) => station(pts, pointAt(x.path, 0.5));
  return out.sort((a, b) => at(a) - at(b));
}

/** Body styku dvou částí: jeden roh, nebo dva body (konce schodu), když se čáry rozestoupily. */
function joint(a: Path, b: Path, p: Vec2, q: Vec2, straight: boolean): Vec2[] {
  let j = mid(a.end, b.start);
  if (straight) {
    // Styk na dosavadní hraně = střed mezi koncem předchozí a začátkem další části (po směru hrany).
    const d = norm(sub(q, p));
    const t = Math.max(0, Math.min(dist(p, q), dot(sub(j, p), d)));
    j = { x: p.x + d.x * t, y: p.y + d.y * t };
  }
  // Různoběžné přímky mají roh v průsečíku (spočítá ho edge-link.ts).
  if (!isArc(a) && !isArc(b) && !parallel(a, b)) return [j];
  const [onA, onB] = [projectOnCarrier(j, carrierOf(a)), projectOnCarrier(j, carrierOf(b))];
  return dist(onA, onB) > CONTACT_TOL ? [onA, onB] : [onA];
}

/** Hrana s body `pts` rozdělená na hrany po stěnách, nebo null, když části zůstaly na jedné čáře. */
function splitOne(
  model: Model,
  edge: SlabEdge,
  pts: readonly Vec2[],
): { points: Vec2[]; edges: SlabEdge[] } | null {
  const link = edge.link;
  const parts = pieces(model, edge, pts);
  const first = parts?.[0];
  if (!link || !parts || !first || parts.every((x) => sameCurve(first.path, x.path))) return null;
  const [p, q] = [pts[0] as Vec2, pts[pts.length - 1] as Vec2];
  const points: Vec2[] = [p];
  const edges: SlabEdge[] = [{ link: { ...link, wallIds: [first.id] } }];
  parts.slice(1).forEach((b, i) => {
    const found = joint((parts[i] as Piece).path, b.path, p, q, pts.length === 2);
    points.push(...found);
    if (found.length > 1) edges.push({});
    edges.push({ link: { ...link, wallIds: [b.id] } });
  });
  return { points, edges };
}

/** Obrys a hrany s rozdělenými hranami, nebo null, když se nic nerozešlo. */
export function splitDiverged(
  model: Model,
  outline: readonly Vec2[],
  edges: readonly SlabEdge[],
): SplitResult | null {
  const n = outline.length;
  const starts = edgeStarts(edges);
  const points: Vec2[] = [];
  const out: SlabEdge[] = [];
  edges.forEach((e, i) => {
    const k = starts[i] as number;
    const own = Array.from({ length: (e.segments ?? 1) + 1 }, (_, j) => outline[(k + j) % n] as Vec2);
    const split = splitOne(model, e, own);
    if (split) {
      points.push(...split.points);
      out.push(...split.edges);
    } else {
      points.push(...own.slice(0, -1));
      out.push(e);
    }
  });
  return out.length === edges.length
    ? null
    : { outline: points, edges: out, added: out.length - edges.length };
}
