// Tělesa čela se stylem (atyp A3c): vlysy a výplň zvlášť, každý kus svým materiálem; pokosové vlysy jako
// lichoběžníkové hranoly přes tloušťku, pod šikminou oříznuté jako ostatní dílce (fronta A3c-3). Klíče
// `board:<id>`, `board:<id>:2`…
import type { Vec3 } from '../covering/frame.ts';
import { rect } from '../covering/polygon.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { prism } from '../stair/prism.ts';
import { clipBoxByRoof } from './clip.ts';
import { clipSolidByRoof } from './clip-solid.ts';
import { boxOutline, toPlan, type CabinetFrame } from './frame.ts';
import { frontPieces, type FrontPiece } from './front-style-pieces.ts';
import type { ResolvedFrontStyle } from './front-style.ts';
import { boardMaterialId } from './materials.ts';
import type { CabinetSolid } from './solids.ts';
import type { Board, Cabinet } from './types.ts';

function pieceFaces(f: CabinetFrame, p: FrontPiece, roof: readonly RoofFace[]) {
  const { box } = p;
  const at = (x: number, y: number, z: number): Vec3 => ({ ...toPlan(f, x, y), z: f.z0 + z });
  const solid = (poly: readonly Vec2[]) => {
    const face = (y: number) => poly.map((q) => at(q.x, y, q.y));
    return clipSolidByRoof(prism(face(box.y), face(box.y + box.dy)), roof);
  };
  if (p.poly) return solid(p.poly);
  if (p.holes) {
    const outer = rect(box.x, box.z, box.x + box.dx, box.z + box.dz);
    const parts = platePieces([{ outer, holes: [] }], p.holes).map(solid);
    return { pieces: parts.flatMap((r) => r.pieces), cut: parts.some((r) => r.cut) };
  }
  const z0 = f.z0 + box.z;
  return clipBoxByRoof(boxOutline(f, box), z0, z0 + box.dz, roof);
}

/** Tělesa čela se stylem; materiál kusu, jinak dílce čela (sklo: role sklo). */
export function styledSolids(
  f: CabinetFrame,
  c: Cabinet,
  b: Board,
  s: ResolvedFrontStyle,
  roof: readonly RoofFace[],
): CabinetSolid[] {
  const own = boardMaterialId(c, b);
  const glass = c.roles.glass?.materialId ?? null;
  let n = 0;
  return frontPieces(b, s).flatMap((p, i) => {
    const r = pieceFaces(f, p, roof);
    const materialId = p.materialId ?? (p.part === 'glass' ? glass : own);
    return r.pieces.map((faces) => ({
      faces,
      key: n++ ? `board:${b.id}:${n}` : `board:${b.id}`,
      boardId: b.id,
      materialId,
      clipped: r.cut,
      ...(p.holes && { whole: `board:${b.id}/${i}` }),
    }));
  });
}
