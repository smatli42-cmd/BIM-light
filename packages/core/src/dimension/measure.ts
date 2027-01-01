// Skutečná hodnota kóty spočítaná z modelu (základ 4): mm, u úhlové kóty stupně.
import {
  arcData,
  carrierOf,
  dist,
  distanceToCarrier,
  dot,
  intersectNearest,
  mid,
  norm,
  pathLength,
  pointAt,
  sub,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingAxisPath, openingEdgePath } from '../opening/edges.ts';
import { rebateNarrowing } from '../window/narrow.ts';
import { arcDistance, measuredFace } from './arc-dim.ts';
import { edgePath } from '../wall/edges.ts';
import { layerBoundary } from '../wall/layer-boundary.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { findWall, getWall } from '../wall/queries.ts';
import { fail } from '../commands/types.ts';
import { lineBase } from './line-base.ts';
import { outlineRefPath, outlineRefValid } from './outline-ref.ts';
import {
  isOutlineRef,
  type AngularDimension,
  type Dimension,
  type DimRef,
  type LengthMeasure,
  type LinearDimension,
} from './types.ts';

/** Proč odkaz kóty nikam nevede (prvek v modelu není), nebo null. */
function refProblem(model: Model, ref: DimRef): string | null {
  if (isOutlineRef(ref)) return outlineRefValid(model, ref) ? null : `Hrana desky ${ref.ownerId} neexistuje`;
  if (!findWall(model, ref.wallId)) return `Stěna ${ref.wallId} neexistuje`;
  return ref.openingId && !model.openings[ref.openingId] ? `Otvor ${ref.openingId} neexistuje` : null;
}

const problems = new WeakMap<Model, WeakMap<Dimension, string | null>>();

function problemOf(model: Model, d: Dimension): string | null {
  const refs = d.kind === 'linear' ? d.refs : d.kind === 'length' ? [d.ref] : [];
  const walls = d.kind === 'angular' ? d.wallIds : d.kind === 'linear' && d.arc ? [d.arc.wallId] : [];
  const missing = walls.find((id) => !findWall(model, id));
  if (missing) return `Stěna ${missing} neexistuje`;
  try {
    // Odkaz může existovat, a přesto nejít spočítat (stěna bez typu, otvor bez hostitele).
    for (const r of refs) facePath(model, r);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * Proč kótu nejde změřit (revize 28-1): odkazuje na prvek, který v modelu není nebo nejde spočítat; null =
 * v pořádku. Taková kóta se měří jako „nelze“ (NaN), nemá rozvržení ani čáru, zámek neplatí; kresba ji
 * přeskočí a zapíše mezi nevykreslené, aby šla vybrat a smazat. Počítá se jednou pro model a kótu.
 */
export function dimensionProblem(model: Model, d: Dimension): string | null {
  let memo = problems.get(model);
  if (!memo) problems.set(model, (memo = new WeakMap()));
  const hit = memo.get(d);
  if (hit !== undefined) return hit;
  const why = problemOf(model, d);
  memo.set(d, why);
  return why;
}

/** Líc, čelo, hrana otvoru nebo hrana obrysu, na kterou kóta odkazuje; neplatný odkaz = odmítnutí příkazu. */
export function facePath(model: Model, ref: DimRef): Path {
  const why = refProblem(model, ref);
  if (why) fail('not-found', why);
  if (isOutlineRef(ref)) return outlineRefPath(model, ref);
  if (ref.openingId) {
    const o = model.openings[ref.openingId];
    if (!o) throw new Error(`Otvor ${ref.openingId} neexistuje`);
    if (ref.face === 'axis') return openingAxisPath(model, o);
    // Kóta otvoru měří nejužší místo (u bezrámového okna světlost mezi stěnou přes rám; ČSN 01 3420, Rozhodl Code okna 18).
    const edge = ref.face === 'end' ? 'end' : 'start';
    return openingEdgePath(model, o, edge, rebateNarrowing(model, o)[edge]);
  }
  if (ref.face === 'layer') {
    const line = layerBoundary(model, getWall(model, ref.wallId), ref.boundary ?? 0);
    return line ?? fail('not-found', `Hranice vrstev ${ref.boundary ?? ''} ve stěně není`);
  }
  return edgePath(wallGeometry(model, getWall(model, ref.wallId)), ref.face);
}

/** Jako `facePath`, ale neplatný odkaz = null (zvýraznění na obrazovce nesmí spadnout). */
export const facePathOrNull = (model: Model, ref: DimRef): Path | null =>
  refProblem(model, ref) ? null : facePath(model, ref);

/** Vzdálenost mezi dvěma líci: od středu prvního líce kolmo k nosné čáře druhého. */
export function faceDistance(model: Model, a: DimRef, b: DimRef): number {
  return distanceToCarrier(pointAt(facePath(model, a), 0.5), carrierOf(facePath(model, b)));
}

/** Vzdálenost dvou líců v místě kótovací čáry (kolmo k druhému líci) – číslo platí pro nakreslenou čáru. */
function linearValue(model: Model, d: LinearDimension): number {
  const fa = facePath(model, d.refs[0]);
  const from = isArcPath(fa) ? pointAt(fa, 0.5) : lineBase(fa, d);
  return distanceToCarrier(from, carrierOf(facePath(model, d.refs[1])));
}

export interface AngleGeometry {
  readonly vertex: Vec2;
  readonly dirs: readonly [Vec2, Vec2];
  readonly degrees: number;
}

/** Vrchol a ramena úhlové kóty: průsečík os stěn a směry k jejich středům. */
export function angleGeometry(model: Model, wallIds: readonly [Id, Id]): AngleGeometry | null {
  const a = getWall(model, wallIds[0]).path;
  const b = getWall(model, wallIds[1]).path;
  const ma = pointAt(a, 0.5);
  const vertex = intersectNearest(carrierOf(a), carrierOf(b), mid(ma, pointAt(b, 0.5)));
  if (!vertex) return null;
  const da = norm(sub(ma, vertex));
  const db = norm(sub(pointAt(b, 0.5), vertex));
  const cos = Math.max(-1, Math.min(1, dot(da, db)));
  return { vertex, dirs: [da, db], degrees: (Math.acos(cos) * 180) / Math.PI };
}

function angularValue(model: Model, d: AngularDimension): number {
  return angleGeometry(model, d.wallIds)?.degrees ?? Number.NaN;
}

/** Aktuální hodnota kóty; NaN = kótu nejde změřit (neplatný odkaz, revize 28-1). */
export function measureDimension(model: Model, d: Dimension): number {
  if (dimensionProblem(model, d)) return Number.NaN;
  if (d.kind === 'linear')
    return d.arc
      ? arcDistance(measuredFace(model, d.arc), [facePath(model, d.refs[0]), facePath(model, d.refs[1])])
      : linearValue(model, d);
  if (d.kind === 'length') return lengthValue(facePath(model, d.ref), d.measure ?? 'arc');
  return angularValue(model, d);
}

/** Délka líce, tětiva, nebo poloměr (přímý líc nemá poloměr → NaN). */
export function lengthValue(face: Path, measure: LengthMeasure): number {
  if (measure === 'chord') return dist(face.start, face.end);
  if (measure === 'radius') return isArcPath(face) ? arcData(face).radius : Number.NaN;
  if (measure === 'diameter') return isArcPath(face) ? 2 * arcData(face).radius : Number.NaN;
  return pathLength(face);
}

export const isArcPath = (p: Path): p is Extract<Path, { kind: 'arc' }> =>
  p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

/** Otvory, na které kóta odkazuje (hrany otvoru). */
export function dimensionOpeningIds(d: Dimension): Id[] {
  if (d.kind === 'linear')
    return d.refs.flatMap((r) => (!isOutlineRef(r) && r.openingId ? [r.openingId] : []));
  if (d.kind === 'length') return !isOutlineRef(d.ref) && d.ref.openingId ? [d.ref.openingId] : [];
  return [];
}

/** Stěny, na které kóta odkazuje. */
export function dimensionWallIds(d: Dimension): Id[] {
  if (d.kind === 'linear') return d.refs.flatMap((r) => (isOutlineRef(r) ? [] : [r.wallId]));
  if (d.kind === 'length') return isOutlineRef(d.ref) ? [] : [d.ref.wallId];
  return [...d.wallIds];
}
