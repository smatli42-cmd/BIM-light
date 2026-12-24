// Výřezy v čele se stylem (revize 2026-12-24, RN-79): otvor se odečte z výplně (deska, sklo, lamely), vlysy
// rámu zůstanou celé – výřez přes rám příkazy odmítnou. Souřadnice v rovině čela (x, z) v soustavě skříně.
import { cutoutHoles, cutoutPolygon } from '../cutout/outline.ts';
import { isDerivedCutout, type Cutout } from '../cutout/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { LocalBox } from './frame.ts';
import type { FrameFrontSpec } from './front-style-types.ts';
import { frameFitsBox } from './front-style-pieces.ts';
import { frontStyleOf } from './front-style.ts';
import type { Board, Cabinet } from './types.ts';

/** Otvory výřezů čela v rovině čela. */
export const frontHoles = (b: Board): Vec2[][] =>
  cutoutHoles(b.cutouts).map((h) => h.map((p) => ({ x: b.x + p.x, y: b.z + p.y })));

/** Otvory, které do kusu zasahují. */
export function holesIn(k: LocalBox, holes: readonly (readonly Vec2[])[]): (readonly Vec2[])[] {
  return holes.filter((h) => {
    const [xs, zs] = [h.map((p) => p.x), h.map((p) => p.y)];
    const inX = Math.min(...xs) < k.x + k.dx && Math.max(...xs) > k.x;
    return inX && Math.min(...zs) < k.z + k.dz && Math.max(...zs) > k.z;
  });
}

const TOL = 0.5;

/** Výřez `cu` zasahuje do vlysů rámového čela `b`. */
function crossesFrame(b: Board, s: Pick<FrameFrontSpec, 'stile' | 'rail'>, cu: Cutout): boolean {
  if (!frameFitsBox({ dx: b.length, dz: b.width }, s)) return false;
  return cutoutPolygon(cu).some(
    (p) =>
      p.x < s.stile - TOL ||
      p.x > b.length - s.stile + TOL ||
      p.y < s.rail - TOL ||
      p.y > b.width - s.rail + TOL,
  );
}

/** Proč výřezy `cs` v čele nejdou (přes rám); null = jdou. Výřez, který počítá program, se nehlídá. */
export function frameCutoutProblem(
  m: Model,
  c: Pick<Cabinet, 'fronts' | 'spaces'>,
  b: Board,
  cs = b.cutouts ?? [],
): string | null {
  const s = frontStyleOf(m, c, b);
  if (s?.kind !== 'frame' || !cs.some((x) => !isDerivedCutout(x) && crossesFrame(b, s, x))) return null;
  const [w, h] = [b.length - 2 * s.stile, b.width - 2 * s.rail].map(Math.round);
  return `Výřez zasahuje do rámu čela – musí se vejít do výplně ${w} × ${h} mm`;
}
