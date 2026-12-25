// Poloha na ploše od jejích hran při pohledu na ni (STAV-nabytek-atyp / panel 2): vlevo, vpravo, dole, nahoře se měří
// ke kraji kusu. Osa u některých svislých stran jde zprava doleva – to řeší jen tenhle soubor.
import type { Model } from '../model/types.ts';
import { faceFrame, type FaceFrame } from './face-frame.ts';
import { itemShape } from './frame.ts';
import { isUpright, type FaceMount } from './mount-types.ts';
import { mirroredU, sideFrame } from './side-face.ts';
import type { Item } from './types.ts';

/** Rozsah plochy a velikost kusu v ní; `flip` = osa u jde při pohledu zprava doleva. */
interface Extent {
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
  readonly w: number;
  readonly h: number;
  readonly flip: boolean;
}

function flatSize(f: FaceFrame) {
  const pts = f.rings.flat();
  const range = (k: 'x' | 'y') =>
    [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))] as const;
  const [[u0, u1], [v0, v1]] = [range('x'), range('y')];
  return { u0, u1, v0, v1 };
}

/** Rozsah plochy a obálka kusu v ní; null = plocha nebo typ neexistuje. */
export function faceExtent(m: Model, it: Item, mount: FaceMount): Extent | null {
  const s = itemShape(m, { ...it, mount });
  if (!s) return null;
  if (isUpright(mount.side)) {
    const f = sideFrame(m, mount.host, mount.side, mount.u);
    if (!f) return null;
    return { u0: 0, u1: f.length, v0: f.low, v1: f.height, w: s.width, h: s.height, flip: mirroredU(f) };
  }
  const f = faceFrame(m, mount.host, mount.side);
  if (!f) return null;
  const a = (mount.angle * Math.PI) / 180;
  const [c, q] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  return { ...flatSize(f), w: s.width * c + s.depth * q, h: s.width * q + s.depth * c, flip: false };
}

/** Vzdálenosti krajů kusu od hran plochy (mm, záporná = přesah). */
export function faceEdges(m: Model, it: Item, mount: FaceMount) {
  const x = faceExtent(m, it, mount);
  if (!x) return null;
  const [low, high] = [mount.u - x.w / 2 - x.u0, x.u1 - mount.u - x.w / 2];
  return {
    left: x.flip ? high : low,
    right: x.flip ? low : high,
    bottom: mount.v - x.h / 2 - x.v0,
    top: x.v1 - mount.v - x.h / 2,
  };
}

/** Střed kusu ze vzdáleností od hran; nezadaný směr = střed plochy. */
export function centreFromEdges(
  x: Extent,
  e: { readonly left?: number; readonly right?: number; readonly bottom?: number; readonly top?: number },
): { u: number; v: number } {
  const [low, high] = x.flip ? [e.right, e.left] : [e.left, e.right];
  const mid = (a: number, b: number, lo: number | undefined, hi: number | undefined, size: number) =>
    lo !== undefined ? a + lo + size / 2 : hi !== undefined ? b - hi - size / 2 : (a + b) / 2;
  return { u: mid(x.u0, x.u1, low, high, x.w), v: mid(x.v0, x.v1, e.bottom, e.top, x.h) };
}
