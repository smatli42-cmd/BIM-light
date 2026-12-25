// Tělesa šatních tyčí (řez, pohled, 3D, IFC) a jejich kresba v půdorysu z kusů skutečného tvaru
// (rail-shape.ts). Klíče `rail:<přihrádka>:<tyč>/<kus>`, výběr vždy celá tyč (`boardId`). Tyč je z kovu
// projektu, takže řez dostane jeho šrafu a výplň z funkce grafiky. Půdorys pery dílců a zakrytých dílců.
import type { Vec3 } from '../covering/frame.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { metalMaterialId } from '../material/metal.ts';
import type { Model } from '../model/types.ts';
import { prism } from '../stair/prism.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { clipSolidByRoof } from './clip-solid.ts';
import { boardBox, boxOutline, cabinetFrame, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { railPieceBox, railPieces, type RailPiece } from './rail-shape.ts';
import { cabinetRails, isRailId } from './rails.ts';
import { cabinetCut, cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

const HOLDER = '/holder';

/** Držák tyče (těleso navíc kolem jejího profilu). */
export const isRailHolder = (x: Pick<CabinetSolid, 'boardId' | 'key'>): boolean =>
  isRailId(x.boardId) && x.key.includes(HOLDER);

function pieceSolids(f: CabinetFrame, p: RailPiece): Vec3[][][] {
  const at = (q: Vec2, a: number): Vec3 => {
    const [x, y] = p.axis === 'x' ? [a, q.x] : [q.x, a];
    return { ...toPlan(f, x, y), z: f.z0 + q.y };
  };
  return platePieces([p.section]).map((ring) =>
    prism(
      ring.map((q) => at(q, p.from)),
      ring.map((q) => at(q, p.to)),
    ),
  );
}

function boxFaces(f: CabinetFrame, k: LocalBox): Vec3[][] {
  const at = (dz: number) => boxOutline(f, k).map((q) => ({ ...q, z: f.z0 + k.z + dz }));
  return prism(at(0), at(k.dz));
}

export function railSolids(model: Model, c: Cabinet, roof: readonly RoofFace[]): CabinetSolid[] {
  const rails = cabinetRails(c);
  if (!rails.length) return [];
  const f = cabinetFrame(model, c);
  const materialId = metalMaterialId(model);
  return rails.flatMap((r) =>
    railPieces(model, r).flatMap((p, i) => {
      const whole = `${r.id}/${p.part}${i}`;
      const cuts = pieceSolids(f, p).map((s) => clipSolidByRoof(s, roof));
      const clipped = cuts.some((x) => x.cut);
      return cuts
        .flatMap((x) => x.pieces)
        .map((faces, k) => ({
          ...{ faces, key: k ? `${whole}#${k + 1}` : whole, boardId: r.id, materialId, clipped, whole },
          // Náraz se hlídá podle obalu celé tyče – tenká stěna trubky ani držák ho nemění.
          bulk: i || k ? null : boxFaces(f, r.box),
        }));
    }),
  );
}

/** Leží kvádr celý pod některým dílcem skříně? */
const underBoard = (c: Cabinet, k: LocalBox): boolean =>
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
