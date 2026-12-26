// Dílec skříně s výřezy (navrh-editor-skrine 7.2 bod 4, E4e): obdélník dílce v jeho rovině (u po délce,
// v po šířce) bez výřezů rozložený na konvexní hranoly přes tloušťku (cutout/plate.ts), převedený do
// soustavy skříně a do půdorysu. Dílec s výřezem se šikminou neořezává (Rozhodl Code E4e 9).
// Atyp A3b: místo obdélníku obrys dílce (board-outline.ts), u profilovaných hran deska zkrácená o pás
// a pás profilu jako další konvexní hranoly (edge-profile.ts).
import type { Vec3 } from '../covering/frame.ts';
import { cutoutHoles } from '../cutout/outline.ts';
import type { Model } from '../model/types.ts';
import { boardOutlineHoles, boardOutlinePolygon } from './board-outline.ts';
import { edgeStrips } from './edge-profile.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import { prism } from '../stair/prism.ts';
import { toPlan, type CabinetFrame } from './frame.ts';
import type { Board } from './types.ts';

/** Bod roviny dílce (u, v) ve výšce w přes tloušťku do lokální soustavy skříně (x, y, z). */
export function boardLocalPoint(b: Board, p: Vec2, w: number): Vec3 {
  if (b.orientation === 'front') return { x: b.x + p.x, y: b.y + w, z: b.z + p.y };
  if (b.orientation === 'side') return { x: b.x + w, y: b.y + p.x, z: b.z + p.y };
  return { x: b.x + p.x, y: b.y + p.y, z: b.z + w };
}

/** Výřezy dílce po posunu jeho rohu o (du, dv) v rovině dílce: na dílci zůstanou, kde byly. */
export function withShiftedCutouts(b: Board, du: number, dv: number): Pick<Board, 'cutouts'> {
  if (!b.cutouts?.length || (!du && !dv)) return {};
  return { cutouts: b.cutouts.map((c) => ({ ...c, x: c.x - du, y: c.y - dv })) };
}

/** Konvexní mnohoúhelníky dílce bez výřezů (a bez pásů profilů hran) v rovině dílce (u, v). */
export function boardFaces(b: Board, m?: Model): Vec2[][] {
  const strips = m ? edgeStrips(m, b).map((x) => x.quad) : [];
  const holes = [...cutoutHoles(b.cutouts), ...strips];
  return platePieces([{ outer: boardOutlinePolygon(b), holes: boardOutlineHoles(b) }], holes);
}

/** Tělesa dílce s výřezy, obrysem a profily hran v půdorysu a výšce (stěny konvexních hranolů). */
export function boardCutoutFaces(f: CabinetFrame, b: Board, m?: Model): Vec3[][][] {
  const toModel = (q: Vec3): Vec3 => ({ ...toPlan(f, q.x, q.y), z: f.z0 + q.z });
  const plate = boardFaces(b, m).map((poly) =>
    prism(
      poly.map((p) => toModel(boardLocalPoint(b, p, 0))),
      poly.map((p) => toModel(boardLocalPoint(b, p, b.thickness))),
    ),
  );
  const strips = (m ? edgeStrips(m, b) : []).flatMap((x) =>
    x.pieces.map((pc) =>
      prism(
        pc.start.map((q) => toModel(boardLocalPoint(b, q.p, q.w))),
        pc.end.map((q) => toModel(boardLocalPoint(b, q.p, q.w))),
      ),
    ),
  );
  return [...plate, ...strips];
}
