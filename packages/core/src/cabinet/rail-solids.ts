// Tělesa šatních tyčí (řez, pohled, 3D, IFC) a jejich kresba v půdorysu z kusů skutečného tvaru
// (rail-shape.ts). Klíče `rail:<přihrádka>:<tyč>/<kus>`, výběr vždy celá tyč (`boardId`). Tyč je z kovu
// projektu, takže řez dostane jeho šrafu a výplň z funkce grafiky. Půdorys pery dílců a zakrytých dílců.
import type { Primitive } from '../drawing/primitives.ts';
import { metalMaterialId } from '../material/metal.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { boardBox, boxOutline, cabinetFrame, type CabinetFrame, type LocalBox } from './frame.ts';
import { railPieceBox, railPieces, type RailPiece } from './rail-shape.ts';
import { cabinetRails, isRailId } from './rails.ts';
import { cabinetCut, cabinetSolids, type CabinetSolid } from './solids.ts';
import { boxFaces, extrudeSection, partSolids, type ShapePart } from './shape-pieces.ts';
import { withBulk } from './shape-section.ts';
import type { Cabinet } from './types.ts';

const HOLDER = '/holder';

/** Držák tyče (těleso navíc kolem jejího profilu). */
export const isRailHolder = (x: Pick<CabinetSolid, 'boardId' | 'key'>): boolean =>
  isRailId(x.boardId) && x.key.includes(HOLDER);

const partOf = (p: RailPiece): ShapePart => ({
  part: p.part,
  lofts: extrudeSection(p.section, (q, end) => {
    const a = end ? p.to : p.from;
    return p.axis === 'x' ? { x: a, y: q.x, z: q.y } : { x: q.x, y: a, z: q.y };
  }),
});

export function railSolids(model: Model, c: Cabinet, roof: readonly RoofFace[]): CabinetSolid[] {
  const rails = cabinetRails(c);
  if (!rails.length) return [];
  const f = cabinetFrame(model, c);
  const materialId = metalMaterialId(model);
  // Náraz se hlídá podle obalu celé tyče – tenká stěna trubky ani držák ho nemění.
  return rails.flatMap((r) =>
    withBulk(partSolids(f, railPieces(model, r).map(partOf), { id: r.id, materialId, roof }), [
      boxFaces(f, r.box),
    ]),
  );
}

/** Leží kvádr celý pod některým dílcem skříně? */
export const underBoard = (c: Cabinet, k: LocalBox): boolean =>
  c.boards.map(boardBox).some((b) => {
    const e = 0.5;
    const across = b.x <= k.x + e && b.x + b.dx >= k.x + k.dx - e;
    return across && b.y <= k.y + e && b.y + b.dy >= k.y + k.dy - e && b.z >= k.z + k.dz - e;
  });

/** Šatní tyče v půdorysu: obrysové hrany tyče a držáků, pod deskou skříně jako zakryté dílce. */
export function drawRailsPlan(m: Model, c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  const seen = gx.item('cabinet.boards')?.stroke;
  const hidden = gx.item('cabinet.hidden')?.stroke;
  if (!seen && !hidden) return [];
  const rails = cabinetRails(c);
  if (!rails.length) return [];
  // Tyč celá nad šikminou nemá těleso, v půdorysu tedy také není.
  const kept = cabinetCut(m, c).faces.length ? new Set(cabinetSolids(m, c).map((s) => s.boardId)) : null;
  return rails
    .filter((r) => !kept || kept.has(r.id))
    .flatMap((r) =>
      railPieces(m, r).flatMap((p): Primitive[] => {
        const k = railPieceBox(p);
        // Tyč a čela výsuvu jsou pod vlastní lištou, i když skříň nahoře desku nemá.
        const below = r.kind === 'pullout' && p.part !== 'track';
        const stroke = below || underBoard(c, k) ? hidden : seen;
        if (!stroke) return [];
        const source = { elementId: c.id, role: `šatní tyč ${r.id}` };
        return [{ kind: 'line', points: boxOutline(f, k), closed: true, stroke, source }];
      }),
    );
}
