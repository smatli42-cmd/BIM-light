// Panel drží na ploše, i když ji přesahuje (STAV-nabytek-atyp / panel 3): stačí, že na ní leží část jeho rubu. Skutečné
// potíže přesahu (blokovaná dvířka, náraz) hlásí kontrola, uložení nebrání.
import type { Vec2 } from '../geometry/index.ts';
import { area, clipConvex } from '../stair/clash-geom.ts';

/** Nejmenší část rubu panelu, která musí ležet na hostiteli. */
export const MIN_HOLD = 0.1;

export interface PanelSpot {
  readonly u: number;
  readonly v: number;
  readonly angle: number;
}

/** Rub panelu w × h v soustavě plochy (proti směru hodin). */
export function panelRing(p: PanelSpot, w: number, h: number): Vec2[] {
  const a = (p.angle * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return (
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ] as const
  ).map(([x, y]) => ({ x: p.u + x * c - y * s, y: p.v + x * s + y * c }));
}

/** Leží na ploše (její obrysy) aspoň nejmenší část rubu? */
export function holds(
  rings: readonly (readonly Vec2[])[],
  p: PanelSpot,
  w: number,
  h: number,
  least = MIN_HOLD,
): boolean {
  const clip = panelRing(p, w, h);
  const on = rings.reduce((sum, r) => {
    const x = clipConvex(r, clip);
    return x.length < 3 ? sum : sum + area(x);
  }, 0);
  return on >= least * w * h - 0.01;
}
