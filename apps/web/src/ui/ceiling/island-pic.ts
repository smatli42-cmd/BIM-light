// Obrázek mír ostrůvku s LED (náčrt uživatele 27. 12. 2026): svislý řez se stropem, krčkem, tělesem a páskem na polici
// a půdorys. Výšky a zapuštění jsou v řezu ve stejném měřítku, šířka je zkrácená, ať jsou detaily čitelné.
import type { IslandSizes } from '@bim-light/core';

export interface PicDim {
  readonly key: keyof IslandSizes;
  readonly path: string;
  readonly at: readonly [number, number];
  readonly text: string;
  readonly upright?: boolean;
  readonly anchor?: 'start' | 'middle';
}

const text = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const box = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
const tick = (x: number, y: number) => `M${x - 4} ${y + 4}L${x + 4} ${y - 4}`;

/** Vodorovná kóta pod kresbou s vynášecími čarami od `from`. */
const across = (x0: number, x1: number, y: number, from: number) =>
  `M${x0} ${from}V${y + 4}M${x1} ${from}V${y + 4}M${x0 - 6} ${y}H${x1 + 6}${tick(x0, y)}${tick(x1, y)}`;
const upright = (x: number, y0: number, y1: number, from: number) =>
  `M${from} ${y0}H${x + 4}M${from} ${y1}H${x + 4}M${x} ${y0 - 6}V${y1 + 6}${tick(x, y0)}${tick(x, y1)}`;

/** Polohy v obrázku řezu: kraje tělesa, strop, police, spodní líc, krček a řádek spodní kóty. */
type Lines = Readonly<Record<'left' | 'right' | 'top' | 'shelf' | 'low' | 'n0' | 'row', number>>;

function sectionDims(z: IslandSizes, { left, right, top, shelf, low, n0, row }: Lines) {
  return [
    {
      key: 'width',
      path: across(left, right, row, low + 4),
      at: [(left + right) / 2, row - 5],
      text: text(z.width),
    },
    {
      key: 'inset',
      path: `M${left} ${shelf - 4}V${top + 6}${across(left, n0, shelf - Math.max(10, (shelf - top) / 2), shelf - 4)}`,
      at: [left - 18, shelf - Math.max(10, (shelf - top) / 2) + 5],
      text: text(z.inset),
      anchor: 'middle',
    },
    {
      key: 'gap',
      path: upright(280, top, shelf, right + 4),
      at: [275, (top + shelf) / 2],
      text: text(z.gap),
      upright: true,
    },
    {
      key: 'body',
      path: upright(280, shelf, low, right + 4),
      at: [275, (shelf + low) / 2],
      text: text(z.body),
      upright: true,
    },
  ] satisfies PicDim[];
}

/** Řez: šířka obrázku 320, těleso 60–260; výšky se zmenší tak, aby se vešly. */
export function islandSection(z: IslandSizes) {
  const [left, right, top] = [44, 252, 16];
  const k = Math.min(0.5, 110 / (z.body + z.gap), 80 / z.inset);
  const t = Math.max(3, 12.5 * k);
  const shelf = top + z.gap * k;
  const low = shelf + z.body * k;
  const inset = z.inset * k;
  const [n0, n1] = [left + inset, right - inset];
  const mid = (inset - t) / 2;
  const strip = (x: number) => box(x - 5, shelf - 4, x + 5, shelf);
  const glow = (x: number, dir: number) =>
    `M${x} ${shelf - 4}L${x + dir * Math.min(inset / 2, 14)} ${top}H${x - dir * (18 + z.gap * k * 0.6)}Z`;
  const [ledL, ledR] = [left + t + mid, right - t - mid];
  const row = low + 26;
  return {
    viewBox: `0 0 320 ${Math.round(row + 34)}`,
    slab: box(4, top - 14, 296, top),
    soffit: `M4 ${top}H296`,
    boards: [
      box(left, low - t, right, low),
      box(left, shelf, left + t, low - t),
      box(right - t, shelf, right, low - t),
      box(left + t, shelf, n0, shelf + t),
      box(n1, shelf, right - t, shelf + t),
      box(n0, top, n0 + t, low - t),
      box(n1 - t, top, n1, low - t),
    ].join(''),
    led: strip(ledL) + strip(ledR),
    light: [glow(ledL, 1), glow(ledR, -1)],
    dims: sectionDims(z, { left, right, top, shelf, low, n0, row }),
  };
}

/** Půdorys: těleso, LED pásek a krček ve správném poměru stran, kóta hloubky a poloměr rohu. */
export function islandPlan(z: IslandSizes) {
  const k = Math.min(150 / z.width, 90 / z.depth);
  const [w, d] = [z.width * k, z.depth * k];
  const [x, y] = [148 - w / 2, 6];
  const ring = (by: number) => ({
    ...{ x: x + by * k, y: y + by * k, width: w - 2 * by * k, height: d - 2 * by * k },
    rx: Math.max(0, z.radius - by) * k,
  });
  const right = x + w;
  return {
    viewBox: `0 0 320 ${Math.round(d + 16)}`,
    body: ring(0),
    led: ring(z.inset / 2),
    neck: ring(z.inset),
    dims: [
      {
        key: 'depth',
        path: upright(right + 24, y, y + d, right + 4),
        at: [right + 19, y + d / 2],
        text: text(z.depth),
        upright: true,
      },
      {
        key: 'radius',
        path: `M${x + z.radius * k * 0.3} ${y + z.radius * k * 0.3}L${x - 14} ${y + 14}`,
        at: [x - 28, y + 24],
        text: `R ${text(z.radius)}`,
      },
    ] satisfies PicDim[],
  };
}
