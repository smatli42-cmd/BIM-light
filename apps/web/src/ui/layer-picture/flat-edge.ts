// Plochá střecha od vpusti k atice v náhledu typu (maketa ostatních prvků 2.2, deska.mjs edge): spádová vrstva,
// vytažení hydroizolace a atika z řezu výkresu; svisle ve skutečné míře, vodorovně zkráceno.
import { flatRoofEdgeCut, type Model, type SlabType, type TypeCutPart } from '@bim-light/core';
import { dim, f1, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, pline, rect, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';
import { breakEdge, note, wave } from './notes.ts';
import { comma, keyOf } from './rows.ts';

const DOWN = 280;

/** Klíče dílu: spádová vrstva patří i poli „spád“, vytažení hydroizolace svému poli. */
function keysOf(p: TypeCutPart, n: number, sloped: number): string {
  if (p.part === 'upturn') return 'l1 up';
  const k = keyOf(p.layer ?? 0, n);
  return p.layer === sloped ? `${k} slp` : k;
}

/** Vpust (okolí): svod skrz skladbu a koš na povrchu. */
function drain(x: number, top: number, bottom: number): string {
  const lip = (s: 1 | -1): P2[] => [
    [x + s * 18, top],
    [x + s * 9, top + 3],
    [x + s * 9, top + 10],
  ];
  return rect('en1', [x - 9, top + 3], [x + 9, bottom]) + pline('en0', lip(1)) + pline('en0', lip(-1));
}

export function flatEdgePicture(m: Model, type: SlabType, { w, h }: StageSize): string {
  const ink = new Ink(m, uid());
  const layers = m.compositions[type.compositionId]?.layers ?? [];
  const n = layers.length;
  const cut = ink.of(flatRoofEdgeCut(m, type));
  const big = w > 800;
  const s = Math.min((h - 110) / (cut.top + DOWN), big ? 0.72 : 0.5);
  const x0 = 70;
  const xa = w - (big ? 300 : 190);
  const y = (z: number) => h - 44 - (z + DOWN) * s;
  // Pole střechy zkrácené, kousek u atiky a atika ve skutečné míře.
  const near = cut.wall - 60;
  const map: Mapper = (a, b) => [
    a < near ? x0 + a * ((xa - 60 * s - x0) / near) : xa + (a - cut.wall) * s,
    y(b),
  ];
  const sloped = layers.findIndex((l) => l.variable === 'slope');
  const xe = xa + 560 * s;
  const body =
    cut.env.map((p) => layerShape(ink, p, map, { env: true })).join('') +
    typeOutline(cut.own, map) +
    cut.own.map((p) => layerShape(ink, p, map, { k: keysOf(p, n, sloped) })).join('') +
    drain(x0, y(cut.surface[0]), y(-DOWN + 60)) +
    walkway(xa + 180 * s, y(cut.top), Math.max(26, y(cut.top + 600))) +
    `<path class="pap" d="${path([
      [-60, 0],
      [24, 0],
      [24, h],
      [-60, h],
    ])}Z"/>` +
    wave([24, y(cut.surface[0]) - 10], [24, y(0) + 10]) +
    breakEdge([xa - 12, y(-DOWN + 40)], [xe, y(-DOWN + 40)], [0, 90]);
  const up = type.upturn ?? 150;
  const zs = cut.surface[1];
  const low = layers.slice(0, sloped).reduce((v, l) => v + l.thickness, 0);
  const min = layers[sloped]?.thickness ?? 0;
  const mid = (x0 + xa) / 2;
  const ys = y((cut.surface[0] + zs) / 2);
  const rise = (y(cut.surface[0]) - y(zs)) / (xa - x0);
  const notes =
    dim([xa - 24, y(zs)], [xa - 24, y(zs + up)], mm(up), {
      k: 'up',
      side: -10,
      ext: [
        [
          [xa - 29, y(zs + up)],
          [xa, y(zs + up)],
        ],
      ],
    }) +
    (sloped < 0
      ? ''
      : dim([x0 + 34, y(low)], [x0 + 34, y(low + min)], comma(min), {
          k: `${keyOf(sloped, n)} slp`,
          at: [x0 + 42, y(low + min / 2)],
          anchor: 'start',
        }) + slopeArrow(mid, ys, rise)) +
    note([x0, y(cut.surface[0]) - 16], 'vpust') +
    note([xa + 232 * s, y(cut.top) - 20], 'atika') +
    note([24, h - 14], 'svisle ve skutečné míře, vodorovně zkráceno', 'start');
  return picture(w, h, ink.defs() + body + notes, {
    label: 'Plochá střecha od vpusti k atice',
    cls: 'lp',
  });
}

/** Šipka spádu nad povrchem. */
function slopeArrow(x: number, y: number, rise: number): string {
  const [a, b]: P2[] = [
    [x + 40, y - 16 - 40 * rise],
    [x - 40, y - 16 + 40 * rise],
  ] as [P2, P2];
  return (
    `<g class="d" data-d="slp"><path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}m7 -5.5l-7 5.5l8.5 2.8"/>` +
    `<text x="${f1(x)}" y="${f1(y - 31)}" text-anchor="middle">spád nastavuje deska</text></g>`
  );
}

/** Zábradlí na atice – ukáže se u pole „Provoz na střeše“. */
const walkway = (x: number, y: number, top: number): string =>
  `<g data-d="walk"><path class="wk opt" d="M${f1(x)} ${f1(y)}V${f1(top)}M${f1(x - 14)} ${f1(top)}h28"/></g>`;
