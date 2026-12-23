// Pohled na místnost s úpravou nebo fasáda s povrchem (maketa povrch.mjs, elev); podlaha shora a strop zespodu.
// Spárořez se klade stejně jako v modelu: od rohu, dílec na střed, spára na střed plochy.
import type { TileAlign } from '@bim-light/core';
import { dim, f1, line, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { clipped, picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import { patch, skin, type SurfaceLook } from './look.ts';
import { heightOn, type Place } from './place.ts';

const [RW, RH] = [3600, 2600];

/** Zařizovací předměty před obkladem: vana, umyvadlo a zrcadlo. */
const BATH: readonly (readonly P2[])[] = [
  [
    [250, 0],
    [250, 560],
    [1950, 560],
    [1950, 0],
  ],
  [
    [2350, 690],
    [2350, 850],
    [3050, 850],
    [3050, 690],
  ],
  [
    [2400, 1150],
    [2400, 1900],
    [3000, 1900],
    [3000, 1150],
  ],
];
const DOOR: readonly P2[] = [
  [2350, 0],
  [2350, 2020],
  [3250, 2020],
  [3250, 0],
];

const windows = (at: Mapper): string =>
  [
    [700, 900, 1500, 2300],
    [2200, 900, 3000, 2300],
  ]
    .map(
      ([a = 0, b = 0, c = 0, d = 0]) =>
        rect('en2', at(a, d), at(c, b)) + rect('en0', at(a + 70, d - 70), at(c - 70, b + 70)),
    )
    .join('');

/** Osy, od kterých se klade: roh, nebo střed plochy v obou směrech. */
function alignAxes(align: TileAlign, top: number, at: Mapper): string {
  const [u, v] = align === 'corner' ? [0, 0] : [RW / 2, top / 2];
  const [a, b] = [at(u, 0), at(u, top)];
  const [c, d] = [at(0, v), at(RW, v)];
  const lines =
    path([
      [a[0], a[1] + 6],
      [b[0], b[1] - 14],
    ]) +
    path([
      [c[0] - 6, c[1]],
      [d[0] + 6, d[1]],
    ]);
  return `<path data-d="al" class="opt" style="stroke:var(--hot);stroke-width:2.4;stroke-dasharray:9 3 2 3;fill:none" d="${lines}"/>`;
}

function wallFront(l: SurfaceLook, place: Place, at: Mapper): string {
  const top = heightOn(place, l, RH);
  const front =
    place === 'facade'
      ? windows(at)
      : place === 'tiling'
        ? BATH.map((s) => `<path class="en2" d="${path(s.map((p) => at(p[0], p[1])))}Z"/>`).join('')
        : `<path class="en2" d="${path(DOOR.map((p) => at(p[0], p[1])))}Z"/>`;
  const x = at(0, 0)[0] - 18;
  const partial = top < RH;
  return (
    rect('en2', at(0, RH), at(RW, 0)) +
    `<g data-d="col face">${clipped(uid(), at(0, top), at(RW, 0), skin(l, patch(RW, top), at))}</g>` +
    rect('en0', at(0, top), at(RW, 0)) +
    front +
    line('gl', at(-120, 0), at(RW + 120, 0)) +
    (partial ? dim([x, at(0, 0)[1]], [x, at(0, top)[1]], mm(top), { result: true, side: -10 }) : '') +
    (partial ? note(at(RW * 0.5, (top + RH) / 2), 'malba – jiná úprava') : '')
  );
}

/** Otevřené křídlo dveří s obloukem. */
function leaf(at: Mapper): string {
  const [hinge, tip, jamb] = [at(2500, 0), at(2500, 800), at(3300, 0)];
  const r = f1(hinge[1] - tip[1]);
  const arc = `A${r} ${r} 0 0 1 ${f1(jamb[0])} ${f1(jamb[1])}`;
  return `<path class="en0" d="${path([hinge, tip])}${arc}"/>`;
}

/** Podlaha shora nebo strop zespodu: místnost ve zdech, u podlahy s dveřmi, u stropu se svítidly. */
function roomPlan(l: SurfaceLook, place: Place, at: Mapper): string {
  const t = 150;
  const ring = [
    [at(-t, RH + t), at(RW + t, RH + t), at(RW + t, -t), at(-t, -t)],
    [at(0, RH), at(RW, RH), at(RW, 0), at(0, 0)],
  ] as const;
  const wall = `<path class="en1" fill-rule="evenodd" d="${ring.map((r) => `${path(r)}Z`).join('')}"/>`;
  const lamps =
    place === 'ceiling'
      ? [900, 2700].map((x) => rect('en2', at(x - 300, RH / 2 + 60), at(x + 300, RH / 2 - 60))).join('')
      : rect('en2', at(2500, 0), at(3300, -t)) + leaf(at);
  return (
    wall +
    `<g data-d="col face">${clipped(uid(), at(0, RH), at(RW, 0), skin(l, patch(RW, RH), at))}</g>` +
    rect('en0', at(0, RH), at(RW, 0)) +
    lamps
  );
}

export function elevationPicture(
  l: SurfaceLook,
  place: Place,
  align: TileAlign,
  { w, h }: StageSize,
): string {
  const plan = place === 'floor' || place === 'ceiling';
  const s = Math.min((w - 110) / (RW + (plan ? 300 : 0)), (h - 100) / (RH + (plan ? 300 : 0)));
  const x0 = (w - RW * s) / 2 + (plan ? 0 : 10);
  const y1 = h / 2 + (RH * s) / 2 + (plan ? 2 : 10);
  const at: Mapper = (u, v) => [x0 + u * s, y1 - v * s];
  const top = heightOn(place, l, RH);
  const label =
    place === 'facade'
      ? 'Povrch na fasádě'
      : plan
        ? 'Podlaha nebo strop místnosti'
        : 'Pohled na stěnu místnosti';
  const body =
    (plan ? roomPlan(l, place, at) : wallFront(l, place, at)) +
    (l.tile && place !== 'facade' ? alignAxes(align, top, at) : '') +
    (plan
      ? note([x0 + (RW * s) / 2, y1 + 150 * s + 14], place === 'floor' ? 'podlaha shora' : 'strop zespodu')
      : '');
  return picture(w, h, body, { label, cls: 'lp sf' });
}
