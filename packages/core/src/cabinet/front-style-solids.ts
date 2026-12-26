// Tělesa čela se stylem (atyp A3c): vlysy a výplň zvlášť, každý kus svým materiálem; pokosové vlysy jako
// lichoběžníkové hranoly přes tloušťku, vlysy s profilem jeho průřezem (front-style-profile.ts), pod šikminou oříznuté jako ostatní dílce (fronta A3c-3). Klíče
// `board:<id>`, `board:<id>:2`…
import type { Vec3 } from '../covering/frame.ts';
import { rect } from '../covering/polygon.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { prism } from '../stair/prism.ts';
import { clipBoxByRoof } from './clip.ts';
import { clipSolidByRoof } from './clip-solid.ts';
import type { Model } from '../model/types.ts';
import { profileContour } from '../profile/profile.ts';
import { boardBox, boxOutline, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import { frameFitsBox, frontPieces, type FrontPiece } from './front-style-pieces.ts';
import { frameProfile, type FrameBar, type FrameProfile } from './front-style-profile.ts';
import type { ResolvedFrontStyle } from './front-style.ts';
import { boardMaterialId } from './materials.ts';
import { loftFaces } from './shape-pieces.ts';
import { withBulk } from './shape-section.ts';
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

/** Vlys podle profilu: konvexní kusy pod šikminou; seříznutý vlys hrany tvaru nekreslí. */
function barFaces(f: CabinetFrame, p: FrameBar, roof: readonly RoofFace[]) {
  const at = (q: Vec3): Vec3 => ({ ...toPlan(f, q.x, q.y), z: f.z0 + q.z });
  const parts = p.lofts.map((l) => clipSolidByRoof(loftFaces(l.map((r) => r.map(at))), roof));
  const cut = parts.some((r) => r.cut);
  const out = (k: number): Vec3 => ({ x: f.ey.x * k, y: f.ey.y * k, z: 0 });
  const creases = p.creases.map((e) => ({ points: e.points.map(at), out: out(e.side === 'front' ? -1 : 1) }));
  return { pieces: parts.flatMap((r) => r.pieces), cut, creases: cut ? [] : creases };
}

/** Výplň zasunutá do drážky vlysů (lamely jen na výšku). */
function deepBox(p: FrontPiece, g: FrameProfile['groove']): LocalBox {
  const x = p.part === 'slat' ? 0 : g.x;
  const { box: k } = p;
  return { ...k, x: k.x - x, dx: k.dx + 2 * x, z: k.z - g.z, dz: k.dz + 2 * g.z };
}

/** Rám podle profilu vlysu z knihovny projektu; null = bez profilu nebo profil na vlys nejde. */
function profiled(m: Model, b: Board, s: ResolvedFrontStyle): FrameProfile | null {
  const def = s.kind === 'frame' && s.profileId ? m.profiles[s.profileId] : undefined;
  const k = boardBox(b);
  return s.kind === 'frame' && def && frameFitsBox(k, s) ? frameProfile(k, s, profileContour(def)) : null;
}

/** Tělesa čela se stylem; materiál kusu, jinak dílce čela (sklo: role sklo). */
export function styledSolids(
  m: Model,
  f: CabinetFrame,
  c: Cabinet,
  b: Board,
  s: ResolvedFrontStyle,
  roof: readonly RoofFace[],
): CabinetSolid[] {
  const own = boardMaterialId(c, b);
  const glass = c.roles.glass?.materialId ?? null;
  const frame = profiled(m, b, s);
  let n = 0;
  return frontPieces(b, s).flatMap((p, i) => {
    const simple = pieceFaces(f, p, roof);
    const bar = frame?.bars[i];
    const deep = frame && !bar ? pieceFaces(f, { ...p, box: deepBox(p, frame.groove) }, roof) : null;
    const real = bar ? barFaces(f, bar, roof) : null;
    const r = real ?? deep ?? simple;
    const materialId = p.materialId ?? (p.part === 'glass' ? glass : own);
    const solids = r.pieces.map((faces, k): CabinetSolid => ({
      faces,
      key: n++ ? `board:${b.id}:${n}` : `board:${b.id}`,
      boardId: b.id,
      materialId,
      clipped: r.cut,
      ...((p.holes || real) && { whole: `board:${b.id}/${i}` }),
      ...(!k && real?.creases.length && { creases: real.creases }),
    }));
    return frame ? withBulk(solids, simple.pieces) : solids;
  });
}
