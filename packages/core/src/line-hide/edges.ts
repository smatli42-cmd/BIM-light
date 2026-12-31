// Hrany prvků v hotové kresbě: každý úsek se svým skutečným vlastníkem. Skrývat jde jen je; anotace mají vlastní
// skrytí a povrchová šrafa, spárořez ani rastr se s čarami nemění (rozhodl Code 7, 8).
import { edgeOwners } from '../drawing/edge-owners.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf } from '../rules/items.ts';
import { segsOf, shared, type Seg } from '../section/hidden-once.ts';

export type Line = Extract<Primitive, { kind: 'line' }>;
/** Rozsah na úsečce (mm od začátku). */
export type Span = readonly [number, number];

/** Čáry ležící na sobě se liší nejvýš o tolik (mm). */
export const SAME = 0.2;
/** Kratší zbytek čáry se nekreslí ani nehlásí (mm). */
export const CRUMB = 1;

/** Čáry, které nejsou hranou prvku: vzory povrchu, kóty, značky a popisky i s rámečkem a odkazem. */
const NOT_EDGE = /^(povrchová šrafa|spárořez|rastr podhledu|odkaz|značka|výška podhledu)|kóta|popisk|popisek/;

export const isEdgeLine = (p: Primitive): p is Line =>
  p.kind === 'line' && !!p.source.elementId && !p.source.dimensionId && !NOT_EDGE.test(p.source.role);

/** Úsek čáry a prvky, kterým patří (na spáře dva): pořadí úsečky v čáře a rozsah na ní. */
export interface OwnedPart {
  readonly index: number;
  readonly span: Span;
  readonly elementIds: readonly Id[];
}

export const segLength = ([a, b]: Seg): number => Math.hypot(b.x - a.x, b.y - a.y);

export function pointAt([a, b]: Seg, t: number) {
  const len = segLength([a, b]);
  if (t <= 0) return a;
  return t >= len ? b : { x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len };
}

/** Kterému prvku patří které úseky čáry. */
export function ownedParts(p: Line): OwnedPart[] {
  const own = edgeOwners(p.source);
  return segsOf(p).flatMap((seg, index): OwnedPart[] => {
    if (!own) return [{ index, span: [0, segLength(seg)], elementIds: [p.source.elementId as Id] }];
    return own.flatMap((o) => {
      const span = shared(seg, [o.a, o.b]);
      return span ? [{ index, span, elementIds: o.elementIds }] : [];
    });
  });
}

/** Hrana prvku v kresbě. */
export interface Edge {
  readonly seg: Seg;
  readonly elementId: Id;
  readonly role: string;
}

/** Prvek stavby, jehož čáry jde skrýt (ne anotace). */
const isBuilding = (m: Model, id: Id): boolean => {
  const it = itemOf(m, id);
  return !!it && !rulesFor(it.kind).annotation;
};

const known = new WeakMap<Drawing, readonly Edge[]>();

/** Všechny hrany prvků kresby (jednou na kresbu; kresba je sdílená a nemění se). */
export function drawingEdges(m: Model, d: Drawing): readonly Edge[] {
  const hit = known.get(d);
  if (hit) return hit;
  const building = new Map<Id, boolean>();
  const ok = (id: Id) => {
    if (!building.has(id)) building.set(id, isBuilding(m, id));
    return building.get(id) as boolean;
  };
  const edges = d.primitives.filter(isEdgeLine).flatMap((p) => {
    const segs = segsOf(p);
    return ownedParts(p).flatMap((o) => {
      const seg = segs[o.index] as Seg;
      const cut: Seg = [pointAt(seg, o.span[0]), pointAt(seg, o.span[1])];
      return o.elementIds.filter(ok).map((elementId): Edge => ({ seg: cut, elementId, role: p.source.role }));
    });
  });
  known.set(d, edges);
  return edges;
}

/** Sloučí rozsahy, které na sebe navazují. */
export function mergeSpans(spans: readonly Span[]): [number, number][] {
  const out: [number, number][] = [];
  for (const [from, to] of [...spans].sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && from <= last[1] + SAME) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

/** Součet délek rozsahů bez překryvů. */
export const spansLength = (spans: readonly Span[]): number =>
  mergeSpans(spans).reduce((n, [a, b]) => n + b - a, 0);

/** Úsečky lomené čáry. */
export const pathSegs = (points: readonly Seg[0][]): Seg[] =>
  points.slice(1).map((b, i) => [points[i] as Seg[0], b] as const);
