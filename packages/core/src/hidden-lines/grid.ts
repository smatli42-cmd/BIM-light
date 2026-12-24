// Mřížka v rovině kresby: ke každému políčku trojúhelníky, které se ho dotýkají, od nejbližšího. Čára se tak
// porovnává jen s trojúhelníky podél sebe.
import type { Soup } from './soup.ts';
import type { Rect2 } from './types.ts';

export interface Grid {
  readonly box: Rect2;
  readonly nx: number;
  readonly ny: number;
  readonly size: number;
  readonly start: Int32Array;
  readonly items: Int32Array;
  /** Značky „tento trojúhelník už čára viděla“. */
  readonly seen: Int32Array;
  stamp: number;
  /** Kolikrát se čára porovnala s trojúhelníkem (hlídá test růstu). */
  tests: number;
}

/** Nejvýš políček. */
const CELLS = 40_000;

export function soupBox(s: Soup): Rect2 {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.xy.length; i += 2) {
    const [x, y] = [s.xy[i] as number, s.xy[i + 1] as number];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return x0 <= x1 ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 1, y1: 1 };
}

const clamp = (v: number, max: number) => (v < 0 ? 0 : v > max ? max : v);

type Layout = Pick<Grid, 'box' | 'nx' | 'ny' | 'size'>;

/** Střed políčka (dosah `h`) proti straně trojúhelníku: +1 celé uvnitř, −1 celé vně, 0 na hraně. */
function side(px: number, py: number, qx: number, qy: number, mx: number, my: number, h: number): number {
  const dx = qx - px;
  const dy = qy - py;
  const d = dx * (my - py) - dy * (mx - px);
  const reach = h * (Math.abs(dx) + Math.abs(dy));
  return d > reach ? 1 : d < -reach ? -1 : 0;
}

/**
 * Projde políčka, kterých se trojúhelník dotýká; `whole` = zakrývá celé políčko, `far` = jeho největší hloubka v něm.
 * `wall` = hloubka, za kterou už v políčku nic není vidět.
 */
function cellsOf(
  s: Soup,
  t: number,
  g: Layout,
  wall: Float64Array,
  fn: (c: number, whole: boolean, far: number) => void,
) {
  const { box, size, nx, ny } = g;
  const v = [0, 1, 2, 3, 4, 5].map((k) => s.xy[6 * t + k] as number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const [ax, ay, bx, by, cx, cy] = v;
  const [lx, hx, ly, hy] = [
    Math.min(ax, bx, cx),
    Math.max(ax, bx, cx),
    Math.min(ay, by, cy),
    Math.max(ay, by, cy),
  ];
  if (hx < box.x0 || lx > box.x1 || hy < box.y0 || ly > box.y1) return;
  const ix = (x: number) => clamp(Math.floor((x - box.x0) / size), nx - 1);
  const iy = (y: number) => clamp(Math.floor((y - box.y0) / size), ny - 1);
  const [x0, x1, y0, y1] = [ix(lx), ix(hx), iy(ly), iy(hy)];
  const h = size * 0.5001;
  const [g0, g1, g2] = [s.depth[3 * t] as number, s.depth[3 * t + 1] as number, s.depth[3 * t + 2] as number];
  const bulge = h * (Math.abs(g1) + Math.abs(g2));
  const near = s.dmin[t] as number;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const c = y * nx + x;
      if (near > (wall[c] as number)) continue;
      const mx = box.x0 + (x + 0.5) * size;
      const my = box.y0 + (y + 0.5) * size;
      const p = side(ax, ay, bx, by, mx, my, h);
      const q = p < 0 ? -1 : side(bx, by, cx, cy, mx, my, h);
      const r = q < 0 ? -1 : side(cx, cy, ax, ay, mx, my, h);
      if (r < 0) continue;
      fn(c, p + q + r === 3, g0 + g1 * mx + g2 * my + bulge);
    }
}

function layoutOf(s: Soup, frame: Rect2 | null): Layout {
  const box = frame ?? soupBox(s);
  const [w, h] = [Math.max(1e-6, box.x1 - box.x0), Math.max(1e-6, box.y1 - box.y0)];
  const size = Math.max(Math.sqrt((w * h) / CELLS), Math.max(w, h) / 2000);
  return { box, size, nx: Math.floor(w / size) + 1, ny: Math.floor(h / size) + 1 };
}

/** `kind` = které trojúhelníky; `slack` = o kolik dál za povrchem přes celé políčko se ještě trojúhelníky drží. */
export function buildGrid(s: Soup, frame: Rect2 | null, slack: (d: number) => number, kind = 0): Grid {
  const g = layoutOf(s, frame);
  // Od nejbližšího: kdo je dál než čára, končí hledání v políčku. Co je celé za povrchem přes celé políčko, v něm není.
  const order = Uint32Array.from({ length: s.count }, (_, t) => t)
    .filter((t) => s.kind[t] === kind)
    .sort((a, b) => (s.dmin[a] as number) - (s.dmin[b] as number));
  const wall = new Float64Array(g.nx * g.ny).fill(Infinity);
  const lists: (number[] | undefined)[] = Array.from({ length: g.nx * g.ny });
  let total = 0;
  for (const t of order)
    cellsOf(s, t, g, wall, (c, whole, far) => {
      (lists[c] ??= []).push(t);
      total++;
      if (whole) wall[c] = Math.min(wall[c] as number, far + slack(far));
    });
  const start = new Int32Array(g.nx * g.ny + 1);
  const items = new Int32Array(total);
  let at = 0;
  lists.forEach((l, c) => {
    for (const t of l ?? []) items[at++] = t;
    start[c + 1] = at;
  });
  return { ...g, start, items, seen: new Int32Array(s.count).fill(-1), stamp: 0, tests: 0 };
}

/**
 * O kolik velikostí políčka se rozšíří úsek čáry v políčku. Trojúhelník se při ořezu zvětšuje (tolerance.ts), nejvýš
 * o 0,04 políčka u kresby od 1 mm papíru, takže co políčko přidá, leží uvnitř úseku. Výjimka: špička velmi ostrého
 * trojúhelníku se zvětšením prodlouží víc; ten přesah nic skutečného nezakrývá, proto se nehledá.
 */
const WIDE = 0.05;

/** Úsek podílů [z, do], ve kterém je souřadnice a + d·u mezi `lo` a `hi`; d ≈ 0 = celá úsečka. */
const from = (a: number, d: number, lo: number, hi: number) =>
  Math.abs(d) > 1e-12 ? Math.max(0, ((d > 0 ? lo : hi) - a) / d) : 0;
const to = (a: number, d: number, lo: number, hi: number) =>
  Math.abs(d) > 1e-12 ? Math.min(1, ((d > 0 ? hi : lo) - a) / d) : 1;

/**
 * Projde políčka pod úsečkou (řádek po řádku). `fn` dostane políčko a úsek čáry (podíly délky), který v něm s rezervou
 * leží; vrátí-li true, hledání skončí.
 */
export function alongCells(
  g: Grid,
  s: { readonly ax: number; readonly ay: number; readonly bx: number; readonly by: number },
  fn: (c: number, from: number, to: number) => boolean,
): void {
  const { box, size, nx, ny } = g;
  const { ax, ay } = s;
  const pad = 1e-3 * size;
  const wide = WIDE * size;
  const dx = s.bx - ax;
  const dy = s.by - ay;
  const y0 = Math.max(0, Math.floor((Math.min(ay, s.by) - pad - box.y0) / size));
  const y1 = Math.min(ny - 1, Math.floor((Math.max(ay, s.by) + pad - box.y0) / size));
  for (let y = y0; y <= y1; y++) {
    const low = box.y0 + y * size;
    const t0 = from(ay, dy, low - pad, low + size + pad);
    const t1 = to(ay, dy, low - pad, low + size + pad);
    if (t0 > t1) continue;
    const u0 = from(ay, dy, low - wide, low + size + wide);
    const u1 = to(ay, dy, low - wide, low + size + wide);
    const p = ax + dx * t0;
    const q = ax + dx * t1;
    const x0 = Math.max(0, Math.floor((Math.min(p, q) - pad - box.x0) / size));
    const x1 = Math.min(nx - 1, Math.floor((Math.max(p, q) + pad - box.x0) / size));
    for (let x = x0; x <= x1; x++) {
      const left = box.x0 + x * size;
      const v0 = Math.max(u0, from(ax, dx, left - wide, left + size + wide));
      const v1 = Math.min(u1, to(ax, dx, left - wide, left + size + wide));
      if (fn(y * nx + x, v0, v1)) return;
    }
  }
}
