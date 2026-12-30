// Materiál v Editoru typů (maketa povrch.mjs, material): vzorek, jak se kreslí v řezu, a skutečná skladba, která ho
// používá. Šrafu a podklad kreslí stejná vrstva jako náhledy skladeb (layer-picture), a ta bere tvar z jádra.
import {
  materialFill,
  materialLines,
  type Id,
  type LayerFunction,
  type Material,
  type Model,
  type TypeCutPart,
} from '@bim-light/core';
import type { P2 } from '../field-picture/solids.ts';
import { Ink, layerShape } from '../layer-picture/layer-shape.ts';
import { flag, note, wave } from '../layer-picture/notes.ts';
import { comma, layerViews } from '../layer-picture/rows.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import type { MaterialStack } from './material-stack.ts';
import { esc } from '../kit/svg-html.ts';

const flat: Mapper = (a, b) => [a, b];

/** Jedna vrstva jako obdélník v px; `along` = směr vrstvy (šrafa přes šířku jde napříč). */
function part(materialId: Id, fn: LayerFunction, a: P2, b: P2, along: 'v' | 'h'): TypeCutPart {
  const [x0, x1, y0, y1] = [a[0], b[0], a[1], b[1]];
  const outer = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  const band =
    along === 'v'
      ? {
          path: { kind: 'line' as const, start: { x: x0, y: y1 }, end: { x: x0, y: y0 } },
          sideA: 0,
          sideB: x1 - x0,
          extend: 0,
        }
      : {
          path: { kind: 'line' as const, start: { x: x0, y: y0 }, end: { x: x1, y: y0 } },
          sideA: 0,
          sideB: y1 - y0,
          extend: 0,
        };
  return { layer: null, materialId, fn, shapes: [{ outer, holes: [] }], band };
}

/** Vzorek materiálu přes celou plochu. */
export function materialPicture(m: Model, id: Id, { w, h }: StageSize): string {
  const ink = new Ink(m, uid());
  const half = Math.min(190, w / 2 - 60);
  const [a, b]: [P2, P2] = [
    [w / 2 - half, 78],
    [w / 2 + half, h - 78],
  ];
  const body =
    layerShape(ink, part(id, 'core', a, b, 'h'), flat, { k: 'hat col' }) +
    rect('lo', a, b) +
    note([a[0], b[1] + 18], 'jak se kreslí v řezu', 'start');
  return picture(w, h, ink.defs() + body, { label: 'Materiál v řezu', cls: 'lp' });
}

/** Skladba s materiálem: ostatní vrstvy šedě, materiál modře. */
export function materialStackPicture(m: Model, id: Id, stack: MaterialStack | null, size: StageSize): string {
  const { w, h } = size;
  if (!stack)
    return picture(w, h, note([w / 2, h / 2], 'materiál zatím není v žádné skladbě'), {
      label: 'Materiál není ve skladbě',
      cls: 'lp',
    });
  const ink = new Ink(m, uid());
  const views = layerViews(m, stack.layers);
  const T = views.reduce((s, l) => s + l.layer.thickness, 0) || 1;
  const wall = stack.dir === 'v';
  const s = Math.min((wall ? w - 300 : h - 170) / T, 0.62);
  const from = wall ? Math.max(40, (w - 210 - T * s) / 2) : (h - T * s) / 2;
  const [c0, c1] = wall ? [70, h - 70] : [40, w - 250];
  let at = from;
  const dots: P2[] = [];
  const layers = views.map((l) => {
    const t = Math.max(0.8, l.layer.thickness * s);
    const [a, b]: [P2, P2] = wall
      ? [
          [at, c0],
          [at + t, c1],
        ]
      : [
          [c0, at],
          [c1, at + t],
        ];
    dots.push(wall ? [at + t / 2, h * 0.5] : [c1 - 40, at + t / 2]);
    at += t;
    const own = l.layer.materialId === id;
    return layerShape(
      ink,
      part(l.layer.materialId, l.layer.function, a, b, stack.dir),
      flat,
      own ? { k: 'hat col' } : { env: true },
    );
  });
  const edges = wall
    ? wave([from - 8, c0], [at + 8, c0]) + wave([from - 8, c1], [at + 8, c1])
    : wave([c0, from - 8], [c0, at + 8]) + wave([c1, from - 8], [c1, at + 8]);
  const mine = views.flatMap((l, i) => (l.layer.materialId === id ? [{ l, dot: dots[i] as P2 }] : []));
  const x = (wall ? at : c1) + 26;
  const y = mine[0]?.dot[1] ?? h / 2;
  const label = `<g class="fgt"><text font-size="12" x="${x}" y="${Math.round(from > 60 || wall ? 56 : 40)}">${esc(stack.name)}</text></g>`;
  const rows = mine.map((q) => ({ ...q.l, k: 'hat col', text: comma(q.l.layer.thickness) }));
  const body =
    layers.join('') +
    edges +
    flag(
      rows,
      mine.map((q) => q.dot),
      { x, y: y - (rows.length - 1) * 11, dy: 22, w: w - x - 20 },
    ) +
    label;
  return picture(w, h, ink.defs() + body, { label: 'Materiál ve skladbě', cls: 'lp' });
}

/** Miniatura do seznamu: barvy a šrafa materiálu, jak se kreslí v řezu. */
export function materialThumb(m: Model, mat: Material): string {
  const ink = new Ink(m, uid());
  const [a, b]: [P2, P2] = [
    [3, 3],
    [31, 31],
  ];
  const fill = materialFill(mat);
  const body = layerShape(ink, part(mat.id, 'core', a, b, 'h'), flat);
  const colors = `--ld:${materialLines(mat)};--lc:${fill};--lf:${fill};--dc:${fill}`;
  return picture(34, 34, `<g style="${esc(colors)}">${ink.defs()}${body}</g>` + rect('en0', a, b), {
    cls: 'lp sm',
  });
}
