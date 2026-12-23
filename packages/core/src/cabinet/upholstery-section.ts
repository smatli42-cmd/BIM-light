// Čalounění v kresbě (STAV-calouneni 5): hrubá podrobnost řezu a pohledu jen obrys pole, půdorys = průmět měkkého
// tělesa shora. Švy a knoflíky kreslí jen podrobnost, která kreslí jednotlivé dílce.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { placedMesh } from '../item/mesh-place.ts';
import { meshSilhouette, rayDepth, visibleEdges, type MeshView, type TriMesh } from '../mesh/index.ts';
import { placedPartSolids, type PlacedPart } from './custom-part.ts';

/** Klíče těles čalounění jednoho kusu (`fit:k1:0:…`). */
export const upholsteryIds = (parts: readonly PlacedPart[]): ReadonlySet<string> =>
  new Set(parts.filter((p) => p.mount === 'upholstery').map((p) => p.id));

const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };

interface TopView {
  readonly outline: readonly PlanePolygon[];
  readonly edges: readonly Vec2[][];
}
const VIEWS = new WeakMap<TriMesh, TopView>();

/** Obrys a viditelné hrany sítě shora; umístěná síť je neměnná, počítá se jednou. */
function topView(m: TriMesh): TopView {
  const have = VIEWS.get(m);
  if (have) return have;
  const all = { near: -Infinity, far: Infinity };
  const outline = meshSilhouette(m, TOP, all);
  const out = { outline, edges: visibleEdges(m, TOP, rayDepth(m, TOP, all.near), all, outline) };
  VIEWS.set(m, out);
  return out;
}

export interface PlanPens {
  readonly line: Stroke;
  /** Švy, knoflíky a lem; chybí = jen obrys. */
  readonly seams?: Stroke;
}

/** Čáry jednoho pole v půdorysu: obrys, s `seams` i švy a knoflíky. */
export function upholsteryPlan(elementId: string, p: PlacedPart, pens: PlanPens): Primitive[] {
  const role = `vlastní díl ${p.id}`;
  const line = (points: readonly Vec2[], closed: boolean, stroke = pens.line): Primitive => ({
    ...{ kind: 'line', points: [...points], closed, stroke, source: { elementId, role } },
  });
  const seen = placedPartSolids(p, null).filter((x) => x.mesh && !x.inside);
  return (pens.seams ? seen : seen.slice(0, 1)).flatMap((x) => {
    const v = x.mesh && topView(placedMesh(x.mesh.local, x.mesh.place));
    if (!v) return [];
    const rings = v.outline.flatMap((o) => [o.outer, ...o.holes].map((r) => line(r, true)));
    return pens.seams ? [...rings, ...v.edges.map((e) => line(e, false, pens.seams))] : rings;
  });
}
