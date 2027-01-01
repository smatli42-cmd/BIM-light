// Stěna v náhledu typu: svislý řez skladbou (vně vlevo) s praporkem a kótami a celá výška s prodloužením vrstev
// (maketa ostatních prvků 2.1, stena.mjs). Tvar dává řez výkresu (core/type-cut), tady je jen měřítko a popis.
import { wallTypeCut, type Model, type TypeCutPart, type WallType } from '@bim-light/core';
import { dim, line, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';
import { breakEdge, chain, flag, note } from './notes.ts';
import { boundsOf, keyOf, layerViews, lineStops } from './rows.ts';

export interface WallPicture {
  readonly m: Model;
  readonly type: WallType;
  readonly band: number;
}

const layersOf = (p: WallPicture) => p.type.bands[p.band]?.layers ?? [];

/** Vrstvy řezu s klíči podle výpisu. */
const drawn = (ink: Ink, parts: readonly TypeCutPart[], n: number, map: Mapper): string =>
  parts.map((x) => layerShape(ink, x, map, x.layer === null ? {} : { k: keyOf(x.layer, n) })).join('');

/** Podlaha uvnitř (okolí): od líce stěny doprava, s řezem dole. */
const floorInside = (x: number, y: number, x1: number, y1: number): string =>
  rect('en1', [x, y + 9], [x1, y1]) + rect('en2', [x, y], [x1, y + 9]) + line('gl', [x, y], [x1, y]);

/** Svislý řez skladbou. */
export function wallCutPicture(p: WallPicture, { w, h }: StageSize): string {
  const ink = new Ink(p.m, uid());
  const layers = layersOf(p);
  const ls = layerViews(p.m, layers);
  const xs0 = boundsOf(ls);
  const T = xs0.at(-1) || 1;
  const big = w > 800;
  const fw = big ? 230 : 196;
  const room = w - 74 - fw - 44;
  const s = Math.min(room / T, big ? 1.05 : 0.62);
  const x0 = 58 + Math.max(0, (room - T * s) / 2);
  const [y0, y1] = [64, h - 62];
  const xs = xs0.map((v) => x0 + v * s);
  const x1 = xs.at(-1) ?? x0;
  // Řez o kousek přesahuje vlnovky; prodloužení vrstev ukazuje pohled Celá výška.
  const H = (y1 - y0 + 12) / s;
  const flat = { ...p.type, bands: p.type.bands.map((b) => ({ ...b, layers: b.layers.map(plain) })) };
  const cut = wallTypeCut(p.m, flat, p.band, H);
  const map: Mapper = (a, b) => [x0 + a * s, y1 + 6 - b * s];
  const yf = y1 - 40;
  const body =
    floorInside(x1, yf, w - 14, y1) +
    typeOutline(cut.own, map) +
    drawn(ink, cut.own, layers.length, map) +
    lineStops(ls, xs)
      .map((x) => line('lml', [x, y0], [x, y1]))
      .join('') +
    breakEdge([x0 - 8, y0], [x1 + 8, y0], [0, -9]) +
    breakEdge([x0 - 8, y1], [w - 12, y1], [0, 9]);
  const yl = y0 + (y1 - y0) * 0.46;
  const dy = Math.min(big ? 26 : 22, (yl - y0) / Math.max(1, ls.length - 1));
  const xf = x1 + 26;
  const dots = ls.map((_, i): P2 => [((xs[i] ?? 0) + (xs[i + 1] ?? 0)) / 2, yl]);
  const ext = [x0, x1].map((x) => [[x, y1 + 6] as P2, [x, y1 + 26] as P2] as const);
  const notes =
    chain(ls, xs, { at: y0 - 20, horiz: true, side: -1, min: 21 }) +
    dim([x0, y1 + 22], [x1, y1 + 22], mm(T), { k: 'tot', side: 10, ext, result: true }) +
    flag(ls, dots, { x: xf, y: yl - (ls.length - 1) * dy, dy, w: fw - 10, elbow: [[xf, yl]] }) +
    note([x0 - 14, (y0 + y1) / 2], 'vně', 'end') +
    note([w - 18, yf - 12], 'uvnitř', 'end');
  return picture(w, h, ink.defs() + body + notes, { label: 'Skladba stěny – svislý řez', cls: 'lp' });
}

const plain = <T extends object>(l: T): T => ({ ...l, extendTop: 0, extendBottom: 0 });

const HEIGHT = 3000;

/** Zvětšený konec stěny (hlava nebo pata) v kroužku. */
function detail(ink: Ink, p: WallPicture, parts: readonly TypeCutPart[], c: P2, R: number, top: boolean) {
  const layers = layersOf(p);
  const ls = layerViews(p.m, layers);
  const T = boundsOf(ls).at(-1) || 1;
  const q = Math.min(0.5, (1.15 * R) / T);
  const end = top ? HEIGHT : 0;
  const map: Mapper = (a, b) => [c[0] + (a - T / 2) * q, c[1] - (b - end) * q];
  const id = ink.clip(`M${c[0] - R} ${c[1]}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`);
  let x = 0;
  const dims = ls
    .map((l) => {
      const at = (x += l.layer.thickness) - l.layer.thickness / 2;
      const v = (top ? l.layer.extendTop : l.layer.extendBottom) ?? 0;
      if (!v) return '';
      const [a, b] = [map(at, end), map(at, end + (top ? v : -v))];
      return dim(a, b, mm(v), {
        k: `${l.k} ${l.k}ext${top ? 't' : 'b'}`,
        at: [b[0], b[1] + (top ? -10 : 11)],
      });
    })
    .join('');
  return (
    `<circle class="pap" cx="${c[0]}" cy="${c[1]}" r="${R}"/>` +
    `<g clip-path="url(#${id})">${typeOutline(parts, map)}${drawn(ink, parts, layers.length, map)}` +
    `${line('ax', map(-400, end), map(T + 400, end))}</g>` +
    `<circle class="en0" cx="${c[0]}" cy="${c[1]}" r="${R}"/>${dims}` +
    note([c[0], c[1] + R + 14], `${top ? 'hlava' : 'pata'} stěny, zvětšeno`)
  );
}

/** Celá výška stěny s okolím (terén, podlaha, strop) a zvětšeným koncem, kde vrstvy přesahují. */
export function wallFullPicture(p: WallPicture, { w, h }: StageSize): string {
  const ink = new Ink(p.m, uid());
  const layers = layersOf(p);
  const n = layers.length;
  const T = layers.reduce((s, l) => s + l.thickness, 0);
  const cut = wallTypeCut(p.m, p.type, p.band, HEIGHT);
  const big = w > 800;
  const s = (h - 64) / 3660;
  const x0 = big ? 230 : 120;
  const map: Mapper = (a, b) => [x0 + a * s, h - 30 - (b + 420) * s];
  const [X, Y] = [(a: number) => map(a, 0)[0], (b: number) => map(0, b)[1]];
  const reach = big ? 238 : 94;
  const env =
    rect('en1', [X(0) - (big ? 46 : 32), Y(-120)], [X(T), Y(-400)]) +
    line('gl', [X(0) - (big ? 46 : 32), Y(-120)], [X(0), Y(-120)]) +
    rect('en2', [X(T), Y(0)], [X(T) + reach, Y(-150)]) +
    line('gl', [X(T), Y(0)], [X(T) + reach, Y(0)]) +
    rect('en1', [X(T * 0.35), Y(HEIGHT + 210)], [X(T) + reach, Y(HEIGHT)]);
  const xd = x0 - (big ? 60 : 44);
  const ext = [0, HEIGHT].map((v) => [[xd - 4, Y(v)] as P2, [X(0), Y(v)] as P2] as const);
  const top = layers.some((l) => l.extendTop) && !layers.some((l) => l.extendBottom);
  const R = Math.min(big ? 175 : 124, h * 0.32);
  const c: P2 = [w - R - (big ? 100 : 22), h * 0.47];
  const from: P2 = [X(T / 2), Y(top ? HEIGHT : 0)];
  const body =
    env +
    typeOutline(cut.own, map) +
    drawn(ink, cut.own, n, map) +
    `<circle class="en0" cx="${from[0]}" cy="${from[1]}" r="${Math.max(17, T * s * 0.7)}"/>` +
    line('en0', [from[0] + Math.max(17, T * s * 0.7), from[1]], [c[0] - R, c[1] + R * 0.1]) +
    detail(ink, p, cut.own, c, R, top);
  const notes =
    dim([xd, Y(0)], [xd, Y(HEIGHT)], 'výška stěny', { side: -10, ext, result: true }) +
    note([X(T) + reach, Y(0) - 9], '±0,000', 'end');
  return picture(w, h, ink.defs() + body + notes, { label: 'Celá výška stěny', cls: 'lp' });
}
