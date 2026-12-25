// Zemnicí pásek jako těleso (IFC): na výšku v ose pasu nad základovou spárou každého úseku, v odskoku svisle dolů.
import { offsetPath, pathLength, pointAt, splitPath, tessellate, type Path } from '../geometry/index.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { signedArea } from '../slab/geometry.ts';
import { earthStripOf } from './earth.ts';
import { stripExtentOf, type FootingSolved } from './foundation.ts';
import type { Loft } from './loft.ts';
import type { Model } from '../model/types.ts';

/** Kus čáry mezi vzdálenostmi od začátku (mm). */
function piece(p: Path, from: number, to: number): Path {
  const total = pathLength(p);
  const head = to < total - 0.01 ? splitPath(p, pointAt(p, to / total))[0] : p;
  return from > 0.01 ? splitPath(head, pointAt(p, from / total))[1] : head;
}

/** Tělesa pásku pasu shodná s kresbou řezu; pas bez pásku je nemá. */
export function earthStripBodies(m: Model, s: FootingSolved): Loft[] {
  const earth = earthStripOf(m, s);
  if (!earth) return [];
  const { path, strip } = earth;
  const total = pathLength(path);
  const start = stripExtentOf(m, s)?.start ?? 0;
  const band = (from: number, to: number, z0: number, z1: number): Loft[] => {
    if (to - from < 0.5) return [];
    const line = piece(path, from, to);
    const side = (k: number) => tessellate(offsetPath(line, (k * strip.thickness) / 2));
    const ring = [...side(-1), ...side(1).reverse()];
    return [{ z0, z1, shape: [{ outer: signedArea(ring) < 0 ? ring.reverse() : ring, holes: [] }] }];
  };
  const cut = (at: number) =>
    Math.min(total, Math.max(0, lengthAt(path, stationAt(s.base, start + at).point)));
  return s.segments.flatMap((x, i) => {
    const next = s.segments[i + 1];
    const [from, to] = [i ? cut(x.from) : 0, next ? cut(x.to) : total];
    const z = x.bottom + strip.cover;
    const own = band(from, to, z, z + strip.width);
    if (!next) return own;
    // Svislý kus jde vyšším úsekem, aby zůstal v betonu.
    const [low, high] = [Math.min(z, next.bottom + strip.cover), Math.max(z, next.bottom + strip.cover)];
    const riser = z < high ? [to - strip.width, to] : [to, to + strip.width];
    return [...own, ...band(riser[0] ?? to, riser[1] ?? to, low + strip.width, high)];
  });
}
