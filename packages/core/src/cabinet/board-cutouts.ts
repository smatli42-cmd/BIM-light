// Dílec skříně s výřezy (navrh-editor-skrine 7.2 bod 4, E4e): obdélník dílce v jeho rovině (u po délce,
// v po šířce) bez výřezů rozložený na konvexní hranoly přes tloušťku (cutout/plate.ts), převedený do
// soustavy skříně a do půdorysu. Dílec s výřezem se šikminou neořezává (Rozhodl Code E4e 9).
import type { Vec3 } from '../covering/frame.ts';
import { rect } from '../covering/polygon.ts';
import { cutoutHoles } from '../cutout/outline.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import { prism } from '../stair/prism.ts';
import { toPlan, type CabinetFrame } from './frame.ts';
import type { Board } from './types.ts';

/** Bod roviny dílce (u, v) ve výšce w přes tloušťku do lokální soustavy skříně (x, y, z). */
function local(b: Board, p: Vec2, w: number): Vec3 {
  if (b.orientation === 'front') return { x: b.x + p.x, y: b.y + w, z: b.z + p.y };
  if (b.orientation === 'side') return { x: b.x + w, y: b.y + p.x, z: b.z + p.y };
  return { x: b.x + p.x, y: b.y + p.y, z: b.z + w };
}

/** Konvexní mnohoúhelníky dílce bez výřezů v rovině dílce (u, v). */
export function boardFaces(b: Board): Vec2[][] {
  const holes = cutoutHoles(b.cutouts);
  return platePieces([{ outer: rect(0, 0, b.length, b.width), holes: [] }], holes);
}

/** Tělesa dílce s výřezy v půdorysu a výšce (stěny konvexních hranolů). */
export function boardCutoutFaces(f: CabinetFrame, b: Board): Vec3[][][] {
  const toModel = (q: Vec3): Vec3 => ({ ...toPlan(f, q.x, q.y), z: f.z0 + q.z });
  return boardFaces(b).map((poly) =>
    prism(
      poly.map((p) => toModel(local(b, p, 0))),
      poly.map((p) => toModel(local(b, p, b.thickness))),
    ),
  );
}
