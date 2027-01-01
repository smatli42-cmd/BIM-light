// Sloučení dvou stěn v uzlu – půdorysné kóty (revize 09-2 zbytek; vzor Revit: kóta drží hrany, které po
// úpravě existují). Odkazy na druhou stěnu (vzdálené čelo, líce, osa, hrany otvorů) přejdou na sloučenou
// a kótovací čára zůstane ve výkresu na místě. Čelo ve společném uzlu zaniká: úseky řady se přes něj spojí
// (merge-dim-chain.ts), kóta s jediným zbylým odkazem se smaže.
import { dimensionLine, withLineThrough, type DimensionLine } from '../dimension/align.ts';
import { dimensionWallIds, measureDimension } from '../dimension/measure.ts';
import { isOutlineRef, type Dimension, type DimRef, type FaceRef } from '../dimension/types.ts';
import { endPoint, type PathEnd } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { settleAnchors } from '../level-dim/anchor.ts';
import type { CornerAnchor } from '../level-dim/terrain.ts';
import type { Model } from '../model/types.ts';
import { putDimensions, removeDimensions } from '../model/update.ts';
import { followOpenings } from '../opening/follow.ts';
import { isCap } from './edges.ts';
import { joinLoose, type Loose } from './merge-dim-chain.ts';
import { wallSection } from './queries.ts';
import type { Wall, WallFace } from './types.ts';

/** První stěna `a` (zůstává, nese sloučenou) s koncem v uzlu a druhá stěna `b` (zaniká) s koncem v uzlu. */
export interface MergeEnds {
  readonly a: Wall;
  readonly aEnd: PathEnd;
  readonly b: Wall;
  readonly bEnd: PathEnd;
}

const flip = (e: PathEnd): PathEnd => (e === 'start' ? 'end' : 'start');
const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);

/** Líc druhé stěny → líc sloučené stěny na stejném místě (podle polohy vůči referenční čáře). */
function faceMapper(before: Model, e: MergeEnds): (f: WallFace) => WallFace {
  const fa = wallSection(before, e.a).faces;
  const fb = wallSection(before, e.b).faces;
  const k = e.aEnd !== e.bEnd ? 1 : -1;
  return (f) =>
    f === 'axis' ? f : Math.abs(k * fb[f] - fa.ref) <= Math.abs(k * fb[f] - fa.opp) ? 'ref' : 'opp';
}

/** Hranice vrstev druhé stěny → hranice sloučené stěny na stejném místě; null = sloučená stěna ji nemá. */
function layerMapper(before: Model, e: MergeEnds): (r: FaceRef) => FaceRef | null {
  const la = wallSection(before, e.a).layers;
  const lb = wallSection(before, e.b).layers;
  const k = e.aEnd !== e.bEnd ? 1 : -1;
  return (r) => {
    const at = lb[r.boundary ?? 0]?.from;
    const i = at === undefined ? -1 : la.findIndex((l, n) => n > 0 && Math.abs(l.from - k * at) < 1);
    return i < 1 ? null : { ...r, wallId: e.a.id, boundary: i };
  };
}

/** Odkaz kóty po sloučení; null = hrana zanikla (čelo ve společném uzlu). */
function refMapper(before: Model, e: MergeEnds): (r: DimRef) => DimRef | null {
  const face = faceMapper(before, e);
  const layer = layerMapper(before, e);
  const reversed = e.aEnd === e.bEnd;
  return (r) => {
    if (isOutlineRef(r)) return r;
    if (r.wallId === e.a.id) return !r.openingId && r.face === e.aEnd ? null : r;
    if (r.wallId !== e.b.id) return r;
    const wallId = e.a.id;
    if (r.openingId) {
      if (r.face === 'axis') return { ...r, wallId };
      const edge: PathEnd = r.face === 'end' ? 'end' : 'start';
      return { ...r, wallId, face: reversed ? flip(edge) : edge };
    }
    if (r.face === 'layer') return layer(r);
    if (!isCap(r.face)) return { ...r, wallId, face: face(r.face) };
    return r.face === e.bEnd ? null : { ...r, wallId, face: e.aEnd };
  };
}

/** Kóta po sloučení, volný úsek řady (jeden odkaz zanikl), nebo null = kóta zaniká. */
function remap(d: Dimension, ref: (r: DimRef) => DimRef | null, e: MergeEnds): Dimension | DimRef | null {
  if (d.kind === 'angular') {
    const [x, y] = d.wallIds.map((id) => (id === e.b.id ? e.a.id : id)) as [Id, Id];
    return x === y ? null : { ...d, wallIds: [x, y] };
  }
  if (d.kind === 'length') {
    const r = ref(d.ref);
    return r ? { ...d, ref: r } : null;
  }
  const [x, y] = [ref(d.refs[0]), ref(d.refs[1])];
  if (!x || !y) return x ?? y;
  return same(x, y) ? null : { ...d, refs: [x, y] };
}

const isDimension = (x: Dimension | DimRef): x is Dimension => 'kind' in x;

/** Klíč shodné kóty (stejné odkazy a stejná poloha čáry): po sloučení zůstane jen jedna. */
function twinKey(m: Model, d: Dimension): string {
  const refs = d.kind === 'angular' ? d.wallIds : d.kind === 'length' ? [d.ref, d.measure ?? 'arc'] : d.refs;
  const sorted = refs.map((r) => JSON.stringify(r)).sort();
  const c = d.kind === 'angular' ? 0 : Math.round(dimensionLine(m, d)?.c ?? d.offset);
  return `${d.kind}|${d.storeyId}|${sorted.join('|')}|${c}`;
}

/** Kóty terénu navázané na roh stěny: roh v uzlu zaniká (zůstane pevný bod), roh druhé stěny přejde. */
function anchors(before: Model, m: Model, e: MergeEnds, face: (f: WallFace) => WallFace): Model {
  const next = (a: CornerAnchor): CornerAnchor | null => {
    if (a.wallId === e.a.id) return a.end === e.aEnd ? null : a;
    return a.end === e.bEnd ? null : { wallId: e.a.id, end: e.aEnd, face: face(a.face) as 'ref' | 'opp' };
  };
  return settleAnchors(m, (_, a) => next(a) !== a, next, before);
}

/**
 * Model po sloučení (`m` už má sloučenou stěnu a nemá druhou stěnu) s kótami převedenými na sloučenou stěnu.
 * `before` = model před příkazem (z něj se čte, kde kótovací čáry ležely).
 */
export function mergeDimensions(before: Model, m: Model, e: MergeEnds): Model {
  // Geometrie po sloučení: otvory první stěny editor vrátí na místo až po příkazu (followOpenings),
  // pro měření a polohu hran je potřeba už teď.
  const geo = followOpenings(before, m);
  const ref = refMapper(before, e);
  const hits = (d: Dimension, id: Id) => dimensionWallIds(d).includes(id);
  const touched = Object.values(before.dimensions)
    .filter((d) => hits(d, e.a.id) || hits(d, e.b.id))
    .sort((x, y) => Number(hits(x, e.b.id)) - Number(hits(y, e.b.id)));
  const lines = new Map<Id, DimensionLine | null>(touched.map((d) => [d.id, dimensionLine(before, d)]));
  const kept: Dimension[] = [];
  const loose: Loose[] = [];
  for (const d of touched) {
    const next = remap(d, ref, e);
    if (next && isDimension(next)) kept.push(next);
    else if (next && d.kind === 'linear')
      loose.push({ d, keep: next, owner: same(d.refs[d.ownerRef], next), line: lines.get(d.id) ?? null });
  }
  const joined = joinLoose(geo, loose, endPoint(e.a.path, e.aEnd));
  const seen = new Set<string>();
  const placed = [...kept, ...joined.dims].flatMap((d) => {
    const line = lines.get(d.id);
    const next = line ? withLineThrough(geo, d, line.start) : d;
    const key = twinKey(geo, next);
    if (seen.has(key)) return [];
    seen.add(key);
    return [next];
  });
  const alive = new Set(placed.map((d) => d.id));
  const gone = touched.flatMap((d) => (alive.has(d.id) ? [] : [d.id]));
  const out = putDimensions(removeDimensions(m, gone), placed);
  // Spojené úseky ze dvou řad: obě řady jsou dál jedna skupina zarovnání.
  const regrouped = Object.values(out.dimensions).flatMap((d) => {
    const to = d.alignGroupId && joined.groups.get(d.alignGroupId);
    return to ? [{ ...d, alignGroupId: to }] : [];
  });
  return anchors(before, putDimensions(out, regrouped), e, faceMapper(before, e));
}

/**
 * Úhlové kóty, které po sloučení ukazují vedlejší úhel (kolo 7 K7-6): rameno kóty míří ke středu stěny a ten se
 * sloučením přesunul za vrchol. Kóta si stranu nepamatuje, proto na změnu čísla upozorní hláška.
 */
export function turnedAngles(before: Model, m: Model): string[] {
  const text = (v: number) => `${v.toFixed(1).replace('.', ',')}°`;
  return Object.values(m.dimensions).flatMap((d) => {
    const old = before.dimensions[d.id];
    if (d.kind !== 'angular' || !old || old === d) return [];
    const [was, now] = [measureDimension(before, old), measureDimension(m, d)];
    if (!(Math.abs(was - now) > 0.05)) return [];
    return [`Úhlová kóta teď ukazuje vedlejší úhel ${text(now)} místo ${text(was)} – zkontroluj ji.`];
  });
}
