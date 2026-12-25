// Obrázky funkcí: otevřená skříň zepředu s hloubkou (jednobodová perspektiva) – deska, police, příčka, křídlo.
import { D, L, n1, pg, R, type Draw, type P2 } from './base.ts';

export interface CabOpts {
  x0?: number;
  x1?: number;
  y0?: number;
  y1?: number;
}

const T = 2.6;
const S = 0.7;

/** Rozměry skříně a její kreslicí pomůcky; a, b, c, e = vnitřní hrany (vlevo, nahoře, vpravo, dole). */
export function openCab({ x0 = 9, x1 = 67, y0 = 3, y1 = 56 }: CabOpts = {}) {
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const P = (x: number, y: number, d: number): P2 => {
    const q = 1 - (1 - S) * d;
    return [cx + (x - cx) * q, cy + (y - cy) * q];
  };
  const [a, b, c, e] = [x0 + T, y0 + T, x1 - T, y1 - T];
  const wall = (p: P2, q: P2, k: string) => pg([P(...p, 0), P(...p, 1), P(...q, 1), P(...q, 0)], k);
  const shell =
    L(1, y1, 75, y1, 'flr') +
    pg([P(a, b, 1), P(c, b, 1), P(c, e, 1), P(a, e, 1)], 'w0') +
    wall([a, b], [a, e], 'w1') +
    wall([c, b], [c, e], 'w2') +
    wall([a, b], [c, b], 'w3') +
    wall([a, e], [c, e], 'w4') +
    `<path class="gf" fill-rule="evenodd" d="M${x0} ${y0}H${x1}V${y1}H${x0}ZM${a} ${b}V${e}H${c}V${b}Z"/>`;
  /** Deska: k = g (stojí), n (nová); d0 přední, d1 zadní hloubka. */
  const box = (bx0: number, by0: number, bx1: number, by1: number, k = 'g', d0 = 0.04, d1 = 1) => {
    const q = (p: P2, r: P2, c2: string) => pg([P(...p, d0), P(...r, d0), P(...r, d1), P(...p, d1)], c2);
    let r = '';
    if (by0 > cy) r += q([bx0, by0], [bx1, by0], k + 't');
    if (by1 < cy) r += q([bx0, by1], [bx1, by1], k + 'b');
    if (bx1 < cx) r += q([bx1, by0], [bx1, by1], k + 's');
    if (bx0 > cx) r += q([bx0, by0], [bx0, by1], k + 's');
    return r + pg([P(bx0, by0, d0), P(bx1, by0, d0), P(bx1, by1, d0), P(bx0, by1, d0)], k + 'f');
  };
  const shelf = (y: number, k: string, xa = a, xb = c, d0?: number) => box(xa, y, xb, y + T, k, d0);
  const post = (x: number, k: string, ya = b, yb = e) => box(x - T / 2, ya, x + T / 2, yb, k);
  /** Otevřené křídlo na závěsu vlevo / vpravo. */
  const door = (dx0: number, dx1: number, dy0: number, dy1: number, side: 'l' | 'r') => {
    const w = (dx1 - dx0) * 0.5;
    const [h, f] = side === 'l' ? [dx0, dx0 + 0.35 * w] : [dx1, dx1 - 0.35 * w];
    const hx = f + (side === 'l' ? -2.4 : 2.4);
    const wing: P2[] = [
      [h, dy0],
      [f, dy0 - 2.6],
      [f, dy1 + 2.6],
      [h, dy1],
    ];
    return pg(wing, 'nf') + L(hx, (dy0 + dy1) / 2 - 5, hx, (dy0 + dy1) / 2 + 5, 'hn');
  };
  return { a, b, c, e, cx, P, shell, box, shelf, post, door };
}
export type Cab = ReturnType<typeof openCab>;

/** Obrázek „skříň a v ní něco“. */
export const cab =
  (f: (c: Cab) => string, o?: CabOpts): Draw =>
  () => {
    const c = openCab(o);
    return c.shell + f(c);
  };

/** Ramínko s oblečením. */
export const hanger = (x: number, y: number, k = 1) =>
  D(`M${n1(x)} ${n1(y)}v${2 * k}l${-6 * k} ${4 * k}h${12 * k}l${-6 * k} ${-4 * k}`, 'hg') +
  D(`M${n1(x - 5 * k)} ${n1(y + 6 * k)}l${-0.6 * k} ${17 * k}h${11.2 * k}l${-0.6 * k} ${-17 * k}Z`, 'clo');
