// Rozdělení hrany, když se části rozdělené stěny rozjedou (návrh deska-sleduje-stěny 3.2 bod 8): hrana nesla
// víc stěn za sebou na jedné přímce; po změně už neleží na jedné čáře → každá stěna dostane svou hranu.
// Rovnoběžné čáry s odsazením spojí nová volná hrana (schod), jinak je v místě styku nový roh.
import { add, cross, dist, dot, mul, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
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

type Piece = { readonly id: string; readonly path: Extract<Path, { kind: 'line' }> };

const dirOf = (p: Piece['path']) => norm(sub(p.end, p.start));
const isLine = (p: Path): p is Piece['path'] => p.kind === 'line' || Math.abs(p.bulge) < 1e-9;

/** Leží druhá čára na téže přímce jako první (rovnoběžně, do tolerance)? */
const collinear = (a: Piece['path'], b: Piece['path']) =>
  Math.abs(cross(dirOf(a), dirOf(b))) < PARALLEL && Math.abs(leftDistance(a, b.start)) < CONTACT_TOL;

/** Části hrany (živé přímé stěny) seřazené po směru hrany P→Q, nebo null, když hranu dělit nelze. */
function pieces(model: Model, edge: SlabEdge, p: Vec2, q: Vec2): Piece[] | null {
  const link = edge.link;
  if (!link || link.wallIds.length < 2) return null;
  const out: Piece[] = [];
  for (const id of link.wallIds) {
    const wall = findWall(model, id);
    if (!wall) continue;
    const path = wallEdgePath(model, wall, link);
    if (!isLine(path)) return null;
    out.push({ id, path: { kind: 'line', start: path.start, end: path.end } });
  }
  if (out.length < 2) return null;
  const d = norm(sub(q, p));
  const at = (x: Piece) => dot(sub(add(x.path.start, x.path.end), mul(p, 2)), d);
  return out.sort((a, b) => at(a) - at(b));
}

/** Hrana P→Q rozdělená na hrany po stěnách, nebo null, když části zůstaly na jedné přímce. */
function splitOne(
  model: Model,
  edge: SlabEdge,
  p: Vec2,
  q: Vec2,
): { points: Vec2[]; edges: SlabEdge[] } | null {
  const link = edge.link;
  const parts = pieces(model, edge, p, q);
  const first = parts?.[0];
  if (!link || !parts || !first || parts.every((x) => collinear(first.path, x.path))) return null;
  const d = norm(sub(q, p));
  const t = (x: Vec2) => Math.max(0, Math.min(dist(p, q), dot(sub(x, p), d)));
  const points: Vec2[] = [p];
  const edges: SlabEdge[] = [{ link: { ...link, wallIds: [first.id] } }];
  parts.slice(1).forEach((b, i) => {
    const a = (parts[i] as Piece).path;
    // Styk = střed mezi koncem předchozí a začátkem další části (po směru hrany).
    const j = add(p, mul(d, (t(a.end) + t(b.path.start)) / 2));
    if (Math.abs(cross(dirOf(a), dirOf(b.path))) < PARALLEL) {
      const onA = sub(j, mul({ x: -d.y, y: d.x }, leftDistance(a, j)));
      const onB = sub(j, mul({ x: -d.y, y: d.x }, leftDistance(b.path, j)));
      points.push(onA, onB);
      edges.push({});
    } else points.push(j);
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
    const segs = e.segments ?? 1;
    const split =
      segs === 1 ? splitOne(model, e, outline[k % n] as Vec2, outline[(k + 1) % n] as Vec2) : null;
    if (split) {
      points.push(...split.points);
      out.push(...split.edges);
    } else {
      for (let j = 0; j < segs; j++) points.push(outline[(k + j) % n] as Vec2);
      out.push(e);
    }
  });
  return out.length === edges.length
    ? null
    : { outline: points, edges: out, added: out.length - edges.length };
}
