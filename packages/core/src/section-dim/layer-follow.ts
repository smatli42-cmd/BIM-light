// Kóty v řezu na hranici vrstev po změně skladby nebo typu: kóta drží svou vrstvu i líc, i když se pořadí vrstev změní;
// kóta k zaniklé hranici se smaže s hláškou (jako v půdorysu, dimension/layer-follow.ts).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { roofLayers } from '../roof/queries.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import { remapBoundary } from '../wall/layer-remap.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { remapEdge, type DimOutline } from '../dimension/outline-remap.ts';
import type { Vec2 } from '../geometry/index.ts';
import { isPointRef, roofPointParts, roofPointVertex } from './line-ends.ts';
import type { SectionDimension, SectionDimRef, SectionLayerRef, SideRef } from './types.ts';

interface Stack {
  readonly layers: readonly WallLayer[];
  /** Stěna se počítá od referenčního líce, deska a střecha shora (data jdou odspodu). */
  readonly fromTop: boolean;
}

function stackOf(m: Model, r: SectionLayerRef): Stack | null {
  const el = m.elements[r.elementId];
  if (el?.category === 'slab') return { layers: slabLayers(m, el), fromTop: true };
  if (el?.category === 'roof') return { layers: roofLayers(m, el), fromTop: true };
  if (el?.category !== 'wall') return null;
  const bands = m.wallTypes[el.typeId]?.bands;
  const layers = (bands?.[r.band ?? 0] ?? bands?.[0])?.layers;
  return layers ? { layers, fromTop: false } : null;
}

/** Odkaz po změně skladby; null = hranice zanikla. Smazaný prvek řeší mazání. */
function followRef(before: Model, after: Model, r: SectionDimRef): SectionDimRef | null {
  if (isPointRef(r)) return followPoint(before, after, r);
  return r.kind === 'layer' ? followBoundary(before, after, r) : r;
}

/** Konec šikminy střechy po změně skladby (jiné pořadí hranic) nebo obrysu (jiné číslo roviny). */
function followPoint(before: Model, after: Model, r: SideRef): SideRef | null {
  const [was, now] = [before.elements[r.elementId], after.elements[r.elementId]];
  if (was?.category !== 'roof' || now?.category !== 'roof' || r.vertex === undefined) return r;
  const { plane, boundary, slot, end } = roofPointParts(r.vertex);
  const to = was.outline === now.outline ? plane : remapEdge(ringOf(was.outline), ringOf(now.outline), plane);
  const layer = { kind: 'layer', elementId: r.elementId, boundary: boundary ?? 0 } as const;
  const next = boundary === null ? slot : followBoundary(before, after, layer)?.boundary;
  if (to === null || next === undefined) return null;
  const vertex = roofPointVertex(to, next, end);
  return vertex === r.vertex ? r : { ...r, vertex };
}

const ringOf = (points: readonly Vec2[]): DimOutline => ({
  points,
  edges: points.map((p, i) => ({ kind: 'line', start: p, end: points[(i + 1) % points.length] as Vec2 })),
});

function followBoundary(before: Model, after: Model, r: SectionLayerRef): SectionLayerRef | null {
  const [was, now] = [stackOf(before, r), stackOf(after, r)];
  if (!was || !now || was.layers === now.layers) return r;
  const [n0, n1] = [was.layers.length, now.layers.length];
  // Líc zůstane lícem.
  if (r.boundary <= 0) return r;
  if (r.boundary >= n0) return n0 === n1 ? r : { ...r, boundary: n1 };
  const index = remapBoundary(was.layers, now.layers, was.fromTop ? n0 - r.boundary : r.boundary);
  if (index === null) return null;
  const boundary = now.fromTop ? n1 - index : index;
  return boundary === r.boundary ? r : { ...r, boundary };
}

export function followSectionLayerDims(before: Model, after: Model, notes?: string[]): Model {
  const keys = ['elements', 'wallTypes', 'slabTypes', 'roofTypes', 'compositions'] as const;
  if (keys.every((k) => before[k] === after[k])) return after;
  const put: Record<Id, SectionDimension> = {};
  const gone: Id[] = [];
  for (const d of Object.values(after.sectionDims)) {
    const was = before.sectionDims[d.id];
    if (!was || ![d.a, d.b].some((r) => r.kind === 'layer' || isPointRef(r))) continue;
    // Odkaz, který příkaz sám nastavil (sloučení stěn), už platí pro novou skladbu.
    const follow = (k: 'a' | 'b') => (d[k] === was[k] ? followRef(before, after, d[k]) : d[k]);
    const [a, b] = [follow('a'), follow('b')];
    if (a === d.a && b === d.b) continue;
    if (!a || !b || JSON.stringify(a) === JSON.stringify(b)) gone.push(d.id);
    else put[d.id] = { ...d, a, b };
  }
  if (gone.length) notes?.push('Kóta v řezu zanikla s vrstvou nebo hranou, ke které vedla (Zpět ji vrátí).');
  if (!gone.length && !Object.keys(put).length) return after;
  return { ...after, sectionDims: omitIds({ ...after.sectionDims, ...put }, gone) };
}
