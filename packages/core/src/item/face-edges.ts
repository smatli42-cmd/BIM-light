// Poloha na ploše od jejích hran při pohledu na ni (STAV-nabytek-atyp / panel 2): vlevo, vpravo, dole, nahoře se měří
// ke kraji kusu. Osa u některých svislých stran jde zprava doleva – to řeší jen tenhle soubor.
import type { Model } from '../model/types.ts';
import { faceFrame, type FaceFrame } from './face-frame.ts';
import { itemShape } from './frame.ts';
import { isUpright, type FaceHost, type FaceMount, type MountSide } from './mount-types.ts';
import { mirroredU, sideFrame } from './side-face.ts';
import type { Item } from './types.ts';

/** Rozsah plochy; `flip` = osa u jde při pohledu zprava doleva. */
export interface FaceRange {
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
  readonly flip: boolean;
}

/** Rozsah plochy a velikost kusu v ní. */
interface Extent extends FaceRange {
  readonly w: number;
  readonly h: number;
}

function flatSize(f: FaceFrame) {
  const pts = f.rings.flat();
  const range = (k: 'x' | 'y') =>
    [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))] as const;
  const [[u0, u1], [v0, v1]] = [range('x'), range('y')];
  return { u0, u1, v0, v1 };
}

/** Rozsah plochy hostitele; null = plocha neexistuje. */
export function faceRange(m: Model, host: FaceHost, side: MountSide, u?: number): FaceRange | null {
  if (!isUpright(side)) {
    const f = faceFrame(m, host, side);
    return f && { ...flatSize(f), flip: false };
  }
  const f = sideFrame(m, host, side, u);
  return f && { u0: 0, u1: f.length, v0: f.low, v1: f.height, flip: mirroredU(f) };
}

/** Rozsah plochy a obálka kusu v ní; null = plocha nebo typ neexistuje. */
export function faceExtent(m: Model, it: Item, mount: FaceMount): Extent | null {
  const s = itemShape(m, { ...it, mount });
  const r = s && faceRange(m, mount.host, mount.side, mount.u);
  if (!r) return null;
  if (isUpright(mount.side)) return { ...r, w: s.width, h: s.height };
  const a = (mount.angle * Math.PI) / 180;
  const [c, q] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  return { ...r, w: s.width * c + s.depth * q, h: s.width * q + s.depth * c };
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
