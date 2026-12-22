// Skladba ve 3D po vrstvách: vrstvy postupně odkryté s čísly (maketa ostatních prvků, stena.mjs axo a skl.mjs
// stack). Stěna stojí a odkrývá se zvenku, deska leží a střecha je ve sklonu, odkrývá se shora.
import type { Model } from '@bim-light/core';
import { f1, rad } from '../field-picture/drawing.ts';
import { renderSolids } from '../field-picture/render-solids.ts';
import { box, extrude, type P2, type P3, type Plane3, type Solid } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { esc } from '../window-picture/base.ts';
import type { LayerView } from './rows.ts';

const tone = (l: LayerView) => (l.layer.function === 'core' ? 'a' : 'g');
const mid = 'dominant-baseline="central"';

/** Číslo vrstvy v kroužku. */
const badge = (l: LayerView, [x, y]: P2): string =>
  `<g class="nb" data-d="${l.k}"><circle cx="${f1(x)}" cy="${f1(y)}" r="9"/>` +
  `<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" ${mid}>${l.no}</text></g>`;

/** Výpis vrstev vlevo dole. */
const legend = (ls: readonly LayerView[], h: number): string =>
  ls
    .map((l, i) => {
      const y = h - 22 - (ls.length - 1 - i) * 19;
      return (
        `<g class="fgt" data-d="${l.k}"><text class="n" x="18" y="${y}">${l.no}</text>` +
        `<text x="34" y="${y}">${esc(l.name)} ${l.text}</text></g>`
      );
    })
    .join('');

/** Nejtenčí vrstva, kterou je ve 3D vidět (mm). */
const thick = (l: LayerView) => Math.max(l.layer.thickness, 6);

export function wallAxo(ls: readonly LayerView[], { w, h }: StageSize): string {
  const n = ls.length;
  const [H, L] = [1500, 1500];
  const step = n > 3 ? Math.min(300, 1250 / n) : 380;
  const T = ls.reduce((s, l) => s + thick(l), 0);
  const at = (i: number) => ({ x: L - (n - 1 - i) * step * 0.95, z: H - (n - 1 - i) * step * 0.62 });
  let y = -T;
  const spots: P3[] = [];
  const solids = ls.map((l, i): Solid => {
    const { x, z } = at(i);
    const y2 = y + thick(l);
    spots.push([x - step * 0.45, y, z - step * 0.3]);
    const s = box([0, x], [y, y2], [0, z], tone(l), { bias: (n - i) * 9000, k: l.k });
    y = y2;
    return s;
  });
  solids.push(box([-150, L + 250], [0.5, 700], [-120, 0], 'c', { bias: -9000 }));
  return renderSolids(solids, {
    az: -58,
    el: 24,
    w,
    h,
    pad: [26, 40, 34, w > 800 ? 200 : 130],
    step: 260,
    cls: 'wp lp lp3',
    label: 'Stěna ve 3D po vrstvách',
    over: (px) => ls.map((l, i) => badge(l, px(spots[i] ?? [0, 0, 0]))).join('') + legend(ls, h),
  });
}

export interface StackAxoOptions {
  /** Sklon (°); 0 = vodorovně. */
  readonly slope: number;
  /** Pořadí vrstvy s krokvemi (ve výpisu), −1 = žádná. */
  readonly rafters: number;
  readonly m: Model;
}

export function stackAxo(ls: readonly LayerView[], { w, h }: StageSize, o: StackAxoOptions): string {
  const n = ls.length;
  const a = rad(o.slope);
  const [LX, LY] = o.slope ? [1700, 1500] : [1500, 1300];
  const st = (0.62 * LX) / Math.max(1, n - 1);
  const pl: Plane3 = { o: [0, 0, 0], u: [1, 0, 0], v: [0, Math.cos(a), Math.sin(a)] };
  const at = (x: number, y: number, z: number): P3 => [
    x,
    y * Math.cos(a) - z * Math.sin(a),
    y * Math.sin(a) + z * Math.cos(a),
  ];
  let z = ls.reduce((s, l) => s + thick(l), 0);
  const solids: Solid[] = [];
  const spots: P3[] = [];
  ls.forEach((l, i) => {
    const x0 = (n - 1 - i) * st;
    const low = z - thick(l);
    const bias = (n - i) * 9000;
    const plate = (xa: number, xb: number, y0: number, top: number, g: 'a' | 'g', more: number) =>
      solids.push(
        extrude(
          pl,
          [
            [xa, y0],
            [xb, y0],
            [xb, LY],
            [xa, LY],
          ],
          [low, top],
          g,
          { bias: bias + more, k: l.k },
        ),
      );
    plate(x0, LX, 0, z, i === o.rafters ? 'g' : tone(l), 0);
    if (i === o.rafters)
      for (let x = LX - 120; x > x0 - 60; x -= 420) plate(Math.max(x, x0), x + 100, -8, z + 1, 'a', 900);
    spots.push(at(x0 + st * 0.42, LY * 0.16, z));
    z = low;
  });
  const big = w > 800;
  return renderSolids(solids, {
    az: o.slope ? -122 : -118,
    el: o.slope ? 26 : 30,
    w,
    h,
    pad: [20, 26, 20 + n * (big ? 8 : 14), big ? 150 : 40],
    step: 300,
    cls: 'wp lp lp3',
    label: 'Skladba ve 3D po vrstvách',
    over: (px) => ls.map((l, i) => badge(l, px(spots[i] ?? [0, 0, 0]))).join('') + legend(ls, h),
  });
}
