// Kóty na hranici vrstev po změně skladby nebo typu stěny: kóta drží svou vrstvu, i když se pořadí vrstev změní, a
// kótovací čára zůstane na místě; kóta k zaniklé hranici se smaže s hláškou (stejně jako u hrany desky, K8-1).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions, removeDimensions } from '../model/update.ts';
import { remapBoundary } from '../wall/layer-remap.ts';
import { findWall, wallSection } from '../wall/queries.ts';
import { dimensionLine, withLineThrough } from './align.ts';
import { isOutlineRef, type Dimension, type DimRef, type LinearDimension } from './types.ts';

const isLayer = (r: DimRef) => !isOutlineRef(r) && r.face === 'layer';
const layersOf = (m: Model, id: Id) => {
  const w = findWall(m, id);
  return w && m.wallTypes[w.typeId] ? wallSection(m, w).layers.map((l) => l.layer) : null;
};

/** Odkaz po změně skladby; null = hranice zanikla. Smazanou stěnu řeší mazání. */
function followRef(before: Model, after: Model, r: DimRef): DimRef | null {
  if (isOutlineRef(r) || r.face !== 'layer') return r;
  const [was, now] = [layersOf(before, r.wallId), layersOf(after, r.wallId)];
  if (!was || !now) return r;
  const boundary = remapBoundary(was, now, r.boundary ?? 0);
  return boundary === null ? null : boundary === r.boundary ? r : { ...r, boundary };
}

function followOne(before: Model, after: Model, d: LinearDimension): Dimension | null {
  const was = before.dimensions[d.id];
  if (was?.kind !== 'linear') return d;
  // Odkaz, který příkaz sám nastavil (sloučení stěn, hrana desky), už platí pro novou skladbu; druhý se přepočte.
  const follow = (i: 0 | 1) => (d.refs[i] === was.refs[i] ? followRef(before, after, d.refs[i]) : d.refs[i]);
  const [a, b] = [follow(0), follow(1)];
  if (!a || !b || JSON.stringify(a) === JSON.stringify(b)) return null;
  if (a === d.refs[0] && b === d.refs[1]) return d;
  const line = dimensionLine(before, was);
  const next: LinearDimension = { ...d, refs: [a, b] };
  return line ? withLineThrough(after, next, line.start) : next;
}

export function followLayerDims(before: Model, after: Model, notes?: string[]): Model {
  const keys = ['elements', 'wallTypes', 'compositions'] as const;
  if (keys.every((k) => before[k] === after[k])) return after;
  const put: Dimension[] = [];
  const gone: Id[] = [];
  for (const d of Object.values(after.dimensions)) {
    if (d.kind !== 'linear' || !d.refs.some(isLayer)) continue;
    const next = followOne(before, after, d);
    if (!next) gone.push(d.id);
    else if (next !== d) put.push(next);
  }
  if (gone.length) notes?.push('Kóta zanikla s vrstvou stěny, ke které vedla (Zpět ji vrátí).');
  const m = gone.length ? removeDimensions(after, gone) : after;
  return put.length ? putDimensions(m, put) : m;
}
