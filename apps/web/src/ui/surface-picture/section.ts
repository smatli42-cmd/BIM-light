// Řez u stěny (maketa povrch.mjs, sect): úprava je jen čára na líci, tloušťku má skladba stěny nebo podlahy.
import { f1, line, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note, wave } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { hatched, hatches, picture, rect, uid } from '../window-picture/base.ts';
import type { SurfaceLook } from './look.ts';
import { heightOn, type Place } from './place.ts';
import { esc } from '../kit/svg-html.ts';

const FACE = 'stroke:var(--dc, var(--accent));fill:none';

interface Room {
  /** Líc stěny, podlaha, strop, konce stěny (px) a měřítko. */
  readonly x: number;
  readonly floor: number;
  readonly ceiling: number;
  readonly top: number;
  readonly bottom: number;
  readonly s: number;
}

/** Čára na líci s ryskami ve spárách; `a` → `b` od rohu, `out` = kam rysky míří. */
function faceLine(a: P2, b: P2, step: number, out: P2): string {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: P2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n = step > 3 ? Math.ceil(L / step) - 1 : 0;
  const ticks = Array.from({ length: Math.max(0, n) }, (_, i): string => {
    const p: P2 = [a[0] + u[0] * step * (i + 1), a[1] + u[1] * step * (i + 1)];
    return path([
      [p[0] - out[0] * 3, p[1] - out[1] * 3],
      [p[0] + out[0] * 5, p[1] + out[1] * 5],
    ]);
  });
  return (
    `<path style="${FACE};stroke-width:3" d="${path([a, b])}"/>` +
    (n > 0 ? `<path style="${FACE};stroke-width:1.4" d="${ticks.join('')}"/>` : '')
  );
}

/** Okolí: zděná stěna s omítkou, podlaha na desce, u podhledu i strop. */
function room(r: Room, id: string, ceiling: boolean): string {
  const { x, s, top, bottom } = r;
  const wall: P2[] = [
    [x - 300 * s, top],
    [x - 10 * s, top],
    [x - 10 * s, bottom],
    [x - 300 * s, bottom],
  ];
  const right = x + 420 * s;
  const slab = (y0: number, y1: number, y2: number) =>
    rect('en2', [x, y0], [right, y1]) + rect('en1', [x, y1], [right, y2]);
  const cuts = wave([x - 310 * s, top], [x + 6, top]) + wave([x - 310 * s, bottom], [x + 6, bottom]);
  if (ceiling)
    return (
      hatched(wall, id, 'm') +
      rect('en2', [x - 10 * s, top], [x, bottom]) +
      rect('en0', wall[0] as P2, wall[2] as P2) +
      rect('en1', [x, r.ceiling - 260 * s], [right, r.ceiling - 120 * s]) +
      rect('en2', [x, r.ceiling - 13 * s], [right, r.ceiling]) +
      cuts +
      wave([right, r.ceiling - 270 * s], [right, r.ceiling + 8])
    );
  return (
    hatched(wall, id, 'm') +
    rect('en2', [x - 10 * s, top], [x, bottom]) +
    rect('en0', wall[0] as P2, wall[2] as P2) +
    slab(r.floor, r.floor + 60 * s, r.floor + 200 * s) +
    line('gl', [x, r.floor], [right, r.floor]) +
    cuts +
    wave([right, r.floor - 8], [right, r.floor + 210 * s])
  );
}

const WHERE: Readonly<Record<Place, readonly [string, string]>> = {
  tiling: ['úprava je čára na líci stěny', 'tloušťku má skladba, ne úprava'],
  wall: ['úprava je čára na líci stěny', 'tloušťku má skladba, ne úprava'],
  facade: ['úprava je čára na líci stěny', 'tloušťku má skladba, ne úprava'],
  skirting: ['sokl je čára na líci stěny', 'výšku má dílec, tloušťku nemá'],
  floor: ['úprava je čára na podlaze', 'tloušťku má skladba podlahy'],
  ceiling: ['úprava je čára na podhledu', 'tloušťku má skladba, ne úprava'],
};

export function sectionPicture(l: SurfaceLook, place: Place, { w, h }: StageSize): string {
  const id = uid();
  const s = Math.min((h - 100) / 900, 0.62);
  const x = w * 0.42;
  const top = (h - 900 * s) / 2;
  const r: Room = { x, s, top, bottom: top + 900 * s, floor: top + 640 * s, ceiling: top + 300 * s };
  const t = l.tile;
  const row = t ? (t.height + t.joint) * s : 0;
  const col = t ? (t.width + t.joint) * s : 0;
  const right = x + 420 * s;
  const wallTop = place === 'skirting' ? r.floor - heightOn(place, l, 900) * s : top + 2;
  const face =
    place === 'floor'
      ? faceLine([x, r.floor - 2], [right, r.floor - 2], col, [0, -1])
      : place === 'ceiling'
        ? faceLine([x, r.ceiling + 2], [right, r.ceiling + 2], col, [0, 1])
        : faceLine([x + 2, r.floor], [x + 2, wallTop], place === 'skirting' ? 0 : row, [1, 0]);
  const from: P2 =
    place === 'floor'
      ? [x + 60 * s, r.floor - 6]
      : place === 'ceiling'
        ? [x + 60 * s, r.ceiling + 8]
        : [x + 4, place === 'skirting' ? (wallTop + r.floor) / 2 : top + 200 * s];
  const ty = place === 'floor' ? r.floor - 60 : place === 'ceiling' ? r.ceiling + 60 : from[1];
  const lead: P2[] = ty === from[1] ? [from, [from[0] + 34, ty]] : [from, [from[0], ty], [from[0] + 34, ty]];
  const tx = f1(from[0] + 40);
  const [a, b] = WHERE[place];
  const text =
    `<g data-d="face" class="fgt"><path class="fgl" d="${path(lead)}"/>` +
    `<text font-size="12" x="${tx}" y="${f1(ty - 7)}" dominant-baseline="central">${esc(a)}</text>` +
    `<text class="n" font-size="12" x="${tx}" y="${f1(ty + 9)}" dominant-baseline="central">${esc(b)}</text></g>`;
  const inCeiling = place === 'ceiling';
  const names =
    note([x - 155 * s, top + 450 * s], 'stěna') +
    (inCeiling
      ? note([x + 250 * s, r.ceiling - 190 * s], 'strop')
      : note([x + 250 * s, r.floor + 130 * s], 'podlaha'));
  const body = hatches(id) + room(r, id, inCeiling) + `<g data-d="col face">${face}</g>` + text + names;
  return picture(w, h, body, { label: 'Řez stěnou s úpravou povrchu', cls: 'lp sf' });
}
