// Pole panelu na ploše (STAV-nabytek-atyp / panel 6, maketa menu nábytku 4.9 a 4.12): kolik se jich vejde, ubrání na
// menší ploše a pevný levý horní roh při změně počtu nebo míry.
import type { Model } from '../model/types.ts';
import { centreFromEdges, faceEdges, faceExtent } from './face-edges.ts';
import { itemTemplateOf } from './frame.ts';
import type { FaceMount } from './mount-types.ts';
import { fieldCount, fitting, gridOf, oneField } from './panel-grid.ts';
import type { Item, ItemParams } from './types.ts';

/** Leží pole panelu v ploše na šířku? (otočený o čtvrt otáčky má „vedle sebe“ svisle) */
const sideways = (angle: number) => Math.round(angle / 90) % 2 !== 0;

/** Kolik kusů nebo polí se na plochu vejde při pohledu na ni: vedle sebe a nad sebou. */
export function countOnFace(
  m: Model,
  it: Item,
  mount: FaceMount,
  gap: number,
): { cols: number; rows: number } | null {
  const g = gridOf(itemTemplateOf(m, it), it.params);
  const x = faceExtent(m, g ? { ...it, params: oneField(it.params) } : it, mount);
  return x && { cols: fitting(x.u1 - x.u0, x.w, gap), rows: fitting(x.v1 - x.v0, x.h, gap) };
}

/** Nejvíc polí panelu na ploše jako jeho parametry cols a rows (panel otočený o čtvrt otáčky je má naopak). */
export function fieldsThatFit(m: Model, it: Item, mount: FaceMount): { cols: number; rows: number } | null {
  const g = gridOf(itemTemplateOf(m, it), it.params);
  const n = g && countOnFace(m, it, mount, g.gap);
  return n && sideways(mount.angle) ? { cols: n.rows, rows: n.cols } : n;
}

/** Míry panelu na jiné ploše: řada, která se na ni nevejde, ubere pole. Jedno pole smí plochu přesahovat. */
export function shrunkParams(m: Model, it: Item, mount: FaceMount): ItemParams {
  const g = gridOf(itemTemplateOf(m, it), it.params);
  if (!g || fieldCount(g) < 2) return it.params;
  const max = fieldsThatFit(m, it, mount);
  if (!max || (g.cols <= max.cols && g.rows <= max.rows)) return it.params;
  return { ...it.params, cols: Math.min(g.cols, max.cols), rows: Math.min(g.rows, max.rows) };
}

/** Okraj v jednom směru: panel, který na ploše ležel celý, na ní zůstane; větší než plocha jde na její střed. */
function inside(near: number, was: number, size: number, length: number): number {
  if (near < -0.01 || was < -0.01) return near;
  return size > length ? (length - size) / 2 : Math.min(near, length - size);
}

/** Uložení po změně počtu polí nebo míry: levý horní roh zůstane, kde byl. */
export function keptCorner(m: Model, was: Item, next: Item, mount: FaceMount): FaceMount {
  const [e, x] = [faceEdges(m, was, mount), faceExtent(m, next, mount)];
  if (!e || !x) return mount;
  const left = inside(e.left, e.right, x.w, x.u1 - x.u0);
  const top = inside(e.top, e.bottom, x.h, x.v1 - x.v0);
  return { ...mount, ...centreFromEdges(x, { left, top }) };
}
