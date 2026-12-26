// Kování skříně v půdorysu (položka kresby `cabinet.hardware`): obrys skutečných těles shora – úchytky i vlastní
// madla od AI, háčky, věšáková lišta, kolečka a nožky (tělesa hardware-solids.ts).
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { placedMesh } from '../item/mesh-place.ts';
import { meshSilhouette, type MeshView } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { isFittingId } from './fittings.ts';
import { cabinetHandles } from './handles.ts';
import { toLocal, type CabinetFrame, type LocalBox } from './frame.ts';
import { underBoard } from './rail-solids.ts';
import { convexHull } from './sheet-hull.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };

/** Obrys tělesa shora. */
const above = (x: CabinetSolid): PlanePolygon[] =>
  x.mesh
    ? meshSilhouette(placedMesh(x.mesh.local, x.mesh.place), TOP)
    : [{ outer: convexHull(x.faces.flat().map((p) => ({ x: p.x, y: p.y }))), holes: [] }];

/** Obal těles v soustavě skříně. */
function localBox(f: CabinetFrame, xs: readonly CabinetSolid[]): LocalBox {
  const ps = xs.flatMap((x) => x.faces.flat()).map((p) => ({ ...toLocal(f, p), z: p.z - f.z0 }));
  const lo = (k: 'x' | 'y' | 'z') => Math.min(...ps.map((p) => p[k]));
  const hi = (k: 'x' | 'y' | 'z') => Math.max(...ps.map((p) => p[k]));
  const [x, y, z] = [lo('x'), lo('y'), lo('z')];
  return { x, y, z, dx: hi('x') - x, dy: hi('y') - y, dz: hi('z') - z };
}

/**
 * Kování v půdorysu (položka kresby `cabinet.hardware`): obrys shora – co je vidět perem dílců jedním obrysem,
 * kolečka a nožky pod deskou perem zakrytých dílců (kolo pod destičkou zvlášť).
 */
export function drawHardwarePlan(m: Model, c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  const seen = gx.item('cabinet.hardware')?.stroke;
  if (!seen || !(c.fittings?.length || cabinetHandles(c, m).length)) return [];
  const hidden = gx.item('cabinet.hidden')?.stroke;
  const by = new Map<string, CabinetSolid[]>();
  for (const x of cabinetSolids(m, c)) {
    const own = x.boardId.startsWith('handle:') || (isFittingId(x.boardId) && x.whole && !x.part);
    if (own) by.set(x.boardId, [...(by.get(x.boardId) ?? []), x]);
  }
  const outline = (xs: readonly CabinetSolid[]) =>
    xs.map(above).reduce((a, p) => unionAll(a, p), [] as PlanePolygon[]);
  return [...by].flatMap(([id, xs]) => {
    const covered = underBoard(c, localBox(f, xs));
    const stroke = covered ? hidden : seen;
    if (!stroke) return [];
    const wheel = covered ? xs.filter((x) => x.whole?.includes('/wheel')) : [];
    const rings = [xs, ...(wheel.length ? [wheel] : [])]
      .flatMap(outline)
      .flatMap((p) => [p.outer, ...p.holes]);
    return rings.map((points): Primitive => {
      const source = { elementId: c.id, role: `kování ${id}` };
      return { kind: 'line', points: [...points], closed: true, stroke, source };
    });
  });
}
