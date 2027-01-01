// Vodorovná skladba desky nebo střechy v náhledu typu: praporek nahoře, kóty vpravo, okolí šedě (maketa ostatních
// prvků 2.2 a 2.3, deska.mjs a strecha.mjs cut). U střechy jsou v nosné vrstvě schematicky krokve.
import {
  isRafterLayer,
  layerStackCut,
  rafterMaterial,
  type Id,
  type Model,
  type TypeCutPart,
} from '@bim-light/core';
import { dim, line, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';
import { breakEdge, chain, flag, note } from './notes.ts';
import { boundsOf, keyOf, layerViews, lineStops, type LayerView } from './rows.ts';
import { esc } from '../kit/svg-html.ts';

export interface StackPicture {
  readonly m: Model;
  readonly compositionId: Id;
  /** floor = podlaha u stěny na nosné desce, slab = deska sama, roof = napříč krokvemi. */
  readonly scene: 'floor' | 'slab' | 'flat' | 'roof';
  /** Šířka krokve u střechy (mm). */
  readonly rafter?: number;
}

const UNDER = 200;
/** Popisky nad a pod skladbou. */
const SIDES = {
  floor: ['', ''],
  slab: ['', ''],
  flat: ['nahoře', 'místnost'],
  roof: ['', 'místnost'],
} as const;

/** Materiál okolí: první materiál projektu dané kategorie. */
const envMaterial = (m: Model, category: string): Id =>
  Object.values(m.materials).find((x) => x.category === category)?.id ?? '';

const block = (materialId: Id, x0: number, x1: number, y0: number, y1: number): TypeCutPart => ({
  layer: null,
  materialId,
  fn: 'core',
  shapes: [
    {
      outer: [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ],
      holes: [],
    },
  ],
  band: {
    path: { kind: 'line', start: { x: x0, y: y0 }, end: { x: x1, y: y0 } },
    sideA: 0,
    sideB: y1 - y0,
    extend: 0,
  },
});

/** Stěna u podlahy (okolí): zdivo, omítka, sokl, obvodový pásek a nosná deska pod podlahou. */
function floorSetting(
  ink: Ink,
  a: { x0: number; x1: number; y0: number; yb: number; under: number },
): string {
  const { x0, x1, y0, yb, under } = a;
  const px: Mapper = (x, y) => [x, y];
  const env = { env: true };
  const wall = layerShape(ink, block(envMaterial(ink.m, 'Zdivo'), 34, x0 - 12, y0 - 74, yb), px, env);
  const slab = layerShape(ink, block(envMaterial(ink.m, 'Beton a potěry'), 34, x1, yb, yb + under), px, env);
  return (
    wall +
    rect('en2', [x0 - 12, y0 - 74], [x0 - 4, yb]) +
    rect('en2', [x0 - 4, y0 - 54], [x0 + 5, y0]) +
    rect('en2', [x0 - 4, y0], [x0, yb]) +
    slab +
    breakEdge([28, y0 - 74], [x0 + 2, y0 - 74], [0, -8]) +
    note([x0 + (x1 - x0) * 0.24, yb + under + 13], 'nosná deska – vlastní typ')
  );
}

/** Průřez krokve s úhlopříčkami. */
export const timber = (a: P2, b: P2, cls = ''): string =>
  `<path class="wd${cls}" d="${path([a, [b[0], a[1]], b, [a[0], b[1]]])}Z"/>` +
  `<path class="wdx${cls}" d="${path([a, b])}${path([
    [b[0], a[1]],
    [a[0], b[1]],
  ])}"/>`;

/** Pořadí vrstvy s krokvemi a izolací mezi nimi ve výpisu (−1 = skladba ji nemá). */
export function rafterRow(m: StackPicture['m'], ls: readonly LayerView[]): number {
  const i = ls.findIndex((l) => l.layer.function === 'core');
  const l = ls[i]?.layer;
  return l && isRafterLayer(m.materials, l) && rafterMaterial(m, l) !== l.materialId ? i : -1;
}

/** Krokve v nosné vrstvě (jen izolace mezi krokvemi nebo dřevo): schematicky po osové vzdálenosti. */
function rafters(p: StackPicture, ls: readonly LayerView[], ys: readonly number[], x: P2, s: number): string {
  const i = p.scene === 'roof' ? rafterRow(p.m, ls) : -1;
  const l = ls[i];
  if (!l) return '';
  const w = (p.rafter ?? 80) * s;
  const bay = Math.max(620 * s, w * 3);
  const out: string[] = [];
  for (let at = x[0] + bay * 0.2; at + w < x[1]; at += bay)
    out.push(timber([at, ys[i] ?? 0], [at + w, ys[i + 1] ?? 0]));
  return `<g data-d="${esc(l.k)}">${out.join('')}</g>`;
}

export function stackPicture(p: StackPicture, { w, h }: StageSize): string {
  const ink = new Ink(p.m, uid());
  const layers = p.m.compositions[p.compositionId]?.layers ?? [];
  const n = layers.length;
  const ls = layerViews(p.m, layers, p.scene === 'flat');
  const zs = boundsOf(ls);
  const T = zs.at(-1) || 1;
  const big = w > 800;
  const floor = p.scene === 'floor';
  const under = floor ? UNDER : 0;
  const dy = Math.min(big ? 26 : 22, (h * 0.4) / n);
  const top = 44 + n * dy + 24;
  const s = Math.min((h - top - 44) / (T + (under || 20)), big ? 1.5 : 1.15);
  const y0 = top + Math.max(0, (h - top - 44 - (T + under) * s) * 0.4);
  const wallW = floor ? (big ? 150 : 92) : 0;
  const x0 = (p.scene === 'roof' || !floor ? 48 : 34) + wallW;
  const x1 = w - (big ? 120 : 82);
  const ys = zs.map((v) => y0 + v * s);
  const yb = ys.at(-1) ?? y0;
  const yB = yb + under * s;
  const map: Mapper = (a, b) => [x0 + a * s, yb - b * s];
  const cut = layerStackCut(p.m, p.compositionId, (x1 - x0) / s);
  const body =
    (floor ? floorSetting(ink, { x0, x1, y0, yb, under: under * s }) : '') +
    typeOutline(cut.own, map) +
    cut.own.map((x) => layerShape(ink, x, map, { k: keyOf(x.layer ?? 0, n) })).join('') +
    rafters(p, ls, ys, [x0, x1], s) +
    lineStops(ls, ys)
      .map((y) => line('lml', [x0, y], [x1, y]))
      .join('') +
    breakEdge([x1, y0 - 9], [x1, yB + 9], [8, 0]) +
    (floor ? line('lo1', [x0, y0], [x0, yb]) : breakEdge([x0, y0 - 9], [x0, yB + 9], [-8, 0]));
  const xl = x0 + (x1 - x0) * (floor ? 0.3 : 0.34);
  const dots = ls.map((_, i): P2 => [xl, ((ys[i] ?? 0) + (ys[i + 1] ?? 0)) / 2]);
  const xt = x0 - (floor ? wallW + 14 : 18);
  const from = p.scene === 'flat' && ls.some((l) => l.layer.variable) ? 'od ' : '';
  const [above, below] = SIDES[p.scene];
  const notes =
    flag(ls, dots, { x: xl, y: y0 - 26 - (n - 1) * dy, dy, w: big ? 270 : 230, vy: dots.at(-1)?.[1] ?? yb }) +
    chain(ls, ys, { horiz: false, at: x1 + 20, side: 1, min: 16 }) +
    dim([xt, yb], [xt, y0], `${from}${mm(T)}`, { k: 'tot', side: -10, result: true }) +
    (above && note([x1 - 6, y0 - 14], above, 'end')) +
    (below && note([x1 - 6, yB + 16], below, 'end')) +
    (p.scene === 'roof' ? note([x0 + 4, yb + 16], 'řez napříč krokvemi', 'start') : '');
  return picture(w, h, ink.defs() + body + notes, {
    label: p.scene === 'roof' ? 'Skladba střechy – řez napříč krokvemi' : 'Skladba desky – svislý řez',
    cls: 'lp',
  });
}
