// Čalounění v kresbě (STAV-calouneni 5): hrubá podrobnost řezu a pohledu jen obrys pole, půdorys = průmět měkkého
// tělesa shora. Švy a knoflíky kreslí jen podrobnost, která kreslí jednotlivé dílce.
import type { Vec3 } from '../covering/frame.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import { difference, intersectPolys, unionAll, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { placedMesh } from '../item/mesh-place.ts';
import { prismsOf } from '../item/shape-solids.ts';
import type { ItemBox, ItemShape } from '../item/types.ts';
import {
  meshSilhouette,
  rayDepth,
  visibleEdges,
  type MeshPlacement,
  type MeshView,
  type TriMesh,
} from '../mesh/index.ts';
import { hull } from '../stair/clash-geom.ts';
import { placedPartSolids, type PlacedPart } from './custom-part.ts';
import { isOwnBox } from './upholstery-measure.ts';

/** Klíče těles čalounění jednoho kusu (`fit:k1:0:…`). */
export const upholsteryIds = (parts: readonly PlacedPart[]): ReadonlySet<string> =>
  new Set(parts.filter((p) => p.mount === 'upholstery').map((p) => p.id));

const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };

interface TopView {
  readonly outline: readonly PlanePolygon[];
  readonly edges: readonly Vec2[][];
}
const VIEWS = new WeakMap<TriMesh, TopView>();

/** Natočení bez posunu jako klíč mezipaměti. */
const turnKey = (p: MeshPlacement): string =>
  [p.dir({ x: 1, y: 0, z: 0 }), p.dir({ x: 0, y: 1, z: 0 }), p.dir({ x: 0, y: 0, z: 1 })]
    .map((q) => [q.x, q.y, q.z].join())
    .join('|');

/** Síť natočená jako v modelu, ale bez posunu – posunutá skříň se kreslí z téhož výpočtu. */
function turned(local: TriMesh, p: MeshPlacement): TriMesh {
  return placedMesh(local, { ...p, key: `turn|${turnKey(p)}`, point: (q) => p.dir(q) });
}

/** Obrys a viditelné hrany natočené sítě shora; síť je neměnná, počítá se jednou. */
function topView(m: TriMesh): TopView {
  const have = VIEWS.get(m);
  if (have) return have;
  const all = { near: -Infinity, far: Infinity };
  const outline = meshSilhouette(m, TOP, all);
  const out = { outline, edges: visibleEdges(m, TOP, rayDepth(m, TOP, all.near), all, outline) };
  VIEWS.set(m, out);
  return out;
}

/** Obrys a hrany tělesa v půdorysu bez posunu; stejně natočené kusy téže sítě mají výsledek společný. */
export const planView = (x: { readonly local: TriMesh; readonly place: MeshPlacement }): TopView =>
  topView(turned(x.local, x.place));

export interface PlanPens {
  readonly line: Stroke;
  /** Švy, knoflíky a lem; chybí = jen obrys. */
  readonly seams?: Stroke;
}

/** Díl vlastního tvaru shora: obrys bez toho, co zakryjí vyšší díly, a viditelné hrany. */
interface OwnView {
  readonly shapes: readonly PlanePolygon[];
  readonly edges: readonly Vec2[][];
}
const OWN = new WeakMap<ItemShape, Map<string, readonly OwnView[]>>();

/** Díl shora bez posunu: obrys, nejvyšší bod a hrany sítě. */
function ownPart(b: ItemBox, place: MeshPlacement) {
  if (b.mesh) {
    const v = planView({ local: b.mesh, place });
    return { shapes: v.outline, edges: v.edges, top: zMax(b.mesh.points.map((q) => place.dir(q))) };
  }
  const pieces = prismsOf(b).map((k) => [...k.a, ...k.b].map((q) => place.dir(q)));
  const shapes = unionRings(pieces.map((pts) => hull(pts)));
  return { shapes, edges: [], top: zMax(pieces.flat()) };
}
const zMax = (pts: readonly Vec3[]) => pts.reduce((n, q) => Math.max(n, q.z), -Infinity);

/** Rozdíl ploch; otvorem v horním dílu je spodní vidět. */
const minus = (a: readonly PlanePolygon[], over: readonly PlanePolygon[]): PlanePolygon[] =>
  unionAll(
    difference(
      a,
      over.map((k) => k.outer),
    ),
    intersectPolys(
      a,
      over.flatMap((k) => k.holes.map((outer) => ({ outer, holes: [] }))),
    ),
  );

/** Díly vlastního tvaru shora od nejvyššího; stejně natočený kus má výsledek společný. */
function ownViews(p: PlacedPart): readonly OwnView[] {
  const all = OWN.get(p.shape) ?? new Map<string, readonly OwnView[]>();
  OWN.set(p.shape, all);
  const key = turnKey(p.place);
  const have = all.get(key);
  if (have) return have;
  const parts = p.shape.boxes.filter((b) => !b.inside).map((b) => ownPart(b, p.place));
  let over: readonly PlanePolygon[] = [];
  const out = [...parts]
    .sort((a, b) => b.top - a.top)
    .map(({ shapes, edges }): OwnView => {
      const free = over.length ? minus(shapes, over) : shapes;
      const seen = edges.filter((e) => !e.every((q) => insidePolygons(q, over)));
      over = unionAll(over, shapes);
      return { shapes: free, edges: seen };
    });
  all.set(key, out);
  return out;
}

/** Vlastní tvar v půdorysu: s `seams` každý díl zvlášť, jinak jeden obrys. */
function ownPlan(elementId: string, p: PlacedPart, pens: PlanPens): Primitive[] {
  const o = p.place.point({ x: 0, y: 0, z: 0 });
  const line = (points: readonly Vec2[], closed: boolean, stroke: Stroke): Primitive => ({
    ...{ kind: 'line', points: points.map((q) => ({ x: q.x + o.x, y: q.y + o.y })), closed, stroke },
    source: { elementId, role: `vlastní díl ${p.id}` },
  });
  const views = ownViews(p);
  const rings = (k: PlanePolygon) => [k.outer, ...k.holes].map((r) => line(r, true, pens.line));
  const { seams } = pens;
  if (seams)
    return views.flatMap((v) => [...v.shapes.flatMap(rings), ...v.edges.map((e) => line(e, false, seams))]);
  return views.reduce<readonly PlanePolygon[]>((all, v) => unionAll(all, v.shapes), []).flatMap(rings);
}

/** Čáry jednoho pole v půdorysu: obrys, s `seams` i švy a knoflíky. */
export function upholsteryPlan(elementId: string, p: PlacedPart, pens: PlanPens): Primitive[] {
  const role = `vlastní díl ${p.id}`;
  if (p.shape.boxes.some(isOwnBox)) return ownPlan(elementId, p, pens);
  const seen = placedPartSolids(p, null).filter((x) => x.mesh && !x.inside);
  return (pens.seams ? seen : seen.slice(0, 1)).flatMap((x) => {
    if (!x.mesh) return [];
    const v = planView(x.mesh);
    const o = x.mesh.place.point({ x: 0, y: 0, z: 0 });
    const line = (points: readonly Vec2[], closed: boolean, stroke = pens.line): Primitive => ({
      ...{ kind: 'line', points: points.map((q) => ({ x: q.x + o.x, y: q.y + o.y })), closed, stroke },
      source: { elementId, role },
    });
    const rings = v.outline.flatMap((k) => [k.outer, ...k.holes].map((r) => line(r, true)));
    return pens.seams ? [...rings, ...v.edges.map((e) => line(e, false, pens.seams))] : rings;
  });
}
