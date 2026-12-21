// Kandidáti přichycení u kurzoru: konec → průsečík → střed → líc (i kolmo) → osa
// (katalog kreslení 2.1–2.2). Pořadí bere z tabulky průřezových pravidel (základ 7).
import {
  add,
  dist,
  dot,
  endPoint,
  mul,
  nearestOnPath,
  pathIntersections,
  pointAt,
  sub,
  tangentAt,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { countWork } from '../memo/work-counts.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import type { WallFace } from '../wall/types.ts';
import { arcCenter, arcFaceCandidates } from './arc-snap.ts';
import { lockedRay, onRay, rayFaceCandidates, roundOnFace, type RayOptions } from './face-snap.ts';
import type { SnapCandidate, SnapCandidateKind } from './types.ts';

const LABELS: Record<SnapCandidateKind, string> = {
  endpoint: 'konec',
  intersection: 'průsečík',
  midpoint: 'střed',
  face: 'líc',
  perpendicular: 'kolmo k líci',
  tangent: 'tečna',
  center: 'střed oblouku',
  quadrant: 'kvadrant',
  axis: 'osa',
  extension: 'prodloužení',
};

export function priorityOf(kind: SnapCandidateKind): number {
  const order = rulesFor('wall').snaps;
  if (kind === 'extension') return order.length + 1;
  const i = order.indexOf(kind === 'perpendicular' || kind === 'tangent' ? 'face' : kind);
  return i < 0 ? order.length : i;
}

const OUTER: readonly WallFace[] = ['ref', 'opp'];

export function candidate(point: Vec2, kind: SnapCandidateKind, wallId?: Id, face?: WallFace): SnapCandidate {
  return { point, kind, label: LABELS[kind], priority: priorityOf(kind), wallId, face };
}

/** Pata kolmice z bodu na přímý líc (jen uvnitř líce). */
function perpendicularFoot(face: Path, from: Vec2): Vec2 | null {
  if (face.kind !== 'line') return null;
  const d = tangentAt(face, 'start');
  const t = dot(sub(from, face.start), d);
  if (t < 0 || t > dist(face.start, face.end)) return null;
  return add(face.start, mul(d, t));
}

function wallCandidates(g: WallGeometry, raw: Vec2, tol: number, from: Vec2 | null): SnapCandidate[] {
  const out: SnapCandidate[] = [];
  const near = (p: Vec2) => dist(p, raw) <= tol;
  for (const f of OUTER) {
    const face = g.faces[f];
    for (const end of ['start', 'end'] as const) {
      const p = endPoint(face, end);
      if (near(p)) out.push(candidate(p, 'endpoint', g.wallId, f));
    }
    const m = pointAt(face, 0.5);
    if (near(m)) out.push(candidate(m, 'midpoint', g.wallId, f));
    const hit = nearestOnPath(face, raw);
    if (hit.distance <= tol) out.push(candidate(roundOnFace(face, hit.point, from), 'face', g.wallId, f));
    const foot = from ? perpendicularFoot(face, from) : null;
    if (foot && near(foot)) out.push(candidate(foot, 'perpendicular', g.wallId, f));
    out.push(...arcFaceCandidates(face, raw, tol, from, g.wallId, f));
  }
  out.push(...arcCenter(g, raw, tol));
  const axis = nearestOnPath(g.faces.axis, raw);
  if (axis.distance <= tol) out.push(candidate(axis.point, 'axis', g.wallId, 'axis'));
  return out;
}

/**
 * Stěny, na jejichž líci může průsečík v dosahu ležet (fronta 38-1): průsečík leží na lících obou stěn (konec
 * líce smí přesáhnout o 1 mm), takže líc dál než dosah + 1 mm od kurzoru žádný nedá a dvojice se nepočítá.
 */
const reachable = (geoms: readonly WallGeometry[], raw: Vec2, tol: number) =>
  geoms.filter((g) => OUTER.some((f) => nearestOnPath(g.faces[f], raw).distance <= tol + 2));

function intersections(all: readonly WallGeometry[], raw: Vec2, tol: number): SnapCandidate[] {
  const out: SnapCandidate[] = [];
  const geoms = reachable(all, raw, tol);
  for (let i = 0; i < geoms.length; i++) {
    for (let j = i + 1; j < geoms.length; j++) {
      const a = geoms[i] as WallGeometry;
      const b = geoms[j] as WallGeometry;
      countWork('snapPair');
      for (const fa of OUTER)
        for (const fb of OUTER)
          for (const p of pathIntersections(a.faces[fa], b.faces[fb], 1)) {
            if (dist(p, raw) <= tol) out.push(candidate(p, 'intersection', a.wallId, fa));
          }
    }
  }
  return out;
}

/** Všichni kandidáti v dosahu, seřazení podle priority a vzdálenosti, bez duplicit. */
export function snapCandidates(
  geoms: readonly WallGeometry[],
  raw: Vec2,
  tol: number,
  from: Vec2 | null = null,
  ray?: Omit<RayOptions, 'from' | 'priority'>,
  extra: readonly SnapCandidate[] = [],
  keep: (c: SnapCandidate) => boolean = () => true,
): SnapCandidate[] {
  const all = [
    ...geoms.flatMap((g) => wallCandidates(g, raw, tol, from)),
    ...intersections(geoms, raw, tol),
    ...extra,
  ];
  if (from && ray)
    all.push(...rayFaceCandidates(geoms, raw, tol, { from, ...ray, priority: RAY_PRIORITY() }));
  return lockAndOrder(all.filter(keep), raw, from, ray);
}

const RAY_PRIORITY = () => priorityOf('face') - 0.5;

/** Zámek směru a pořadí (vyčleněno ze snapCandidates). */
function lockAndOrder(
  all: SnapCandidate[],
  raw: Vec2,
  from: Vec2 | null,
  ray?: Omit<RayOptions, 'from' | 'priority'>,
): SnapCandidate[] {
  if (from && ray) {
    const o = { from, ...ray, priority: RAY_PRIORITY() };
    // Zámek směru má přednost: bod „na čáře / líci“ mimo zamčený směr se nenabízí (body ano).
    const lock = lockedRay(raw, o);
    if (lock)
      return ordered(
        all.filter((c) => !SLIDING.has(c.kind) || onRay(c.point, from, lock.u)),
        raw,
      );
  }
  return ordered(all, raw);
}

/** Kandidáti, kteří kloužou po čáře (ne pevné body); kolmice je pevný bod (pata kolmice) a zůstává. */
const SLIDING: ReadonlySet<string> = new Set(['face', 'axis']);

function ordered(all: SnapCandidate[], raw: Vec2): SnapCandidate[] {
  all.sort((a, b) => a.priority - b.priority || dist(a.point, raw) - dist(b.point, raw));
  const out: SnapCandidate[] = [];
  for (const c of all) {
    const dup = out.some(
      (o) => dist(o.point, c.point) < 1 && (o.priority <= c.priority || o.kind === c.kind),
    );
    if (!dup) out.push(c);
  }
  return out;
}

/** Rohy obrysů stěn (pro pomocné čáry vodorovně / svisle). */
export function outlineCorners(geoms: readonly WallGeometry[]): Vec2[] {
  return geoms.flatMap((g) => OUTER.flatMap((f) => [g.faces[f].start, g.faces[f].end]));
}
