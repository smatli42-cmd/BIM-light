// Stěna v náhledu typu: půdorys s volným koncem a otvorem (maketa ostatních prvků 2.1, stena.mjs plan). Zahnutí
// povrchu a tvar vrstev jsou z půdorysu výkresu; vyznačená je referenční čára se směrem kreslení.
import { wallTypePlan, type ReferenceLine } from '@bim-light/core';
import { f1, line } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, rect, uid, type Mapper } from '../window-picture/base.ts';
import { Ink, layerShape, typeOutline } from './layer-shape.ts';
import { breakEdge, chain, note } from './notes.ts';
import { boundsOf, keyOf, layerViews } from './rows.ts';
import type { WallPicture } from './wall-cut.ts';

/** Referenční čára se směrem kreslení a jménem. */
function refLine(a: P2, b: P2): string {
  const x = a[0] + (b[0] - a[0]) * 0.52;
  return (
    `<g data-d="ref"><path class="rfl" d="M${f1(a[0] - 18)} ${f1(a[1])}H${f1(b[0] - 4)}"/>` +
    `<circle class="rfd" cx="${f1(a[0])}" cy="${f1(a[1])}" r="3.4"/>` +
    `<path class="rfd" d="M${f1(x)} ${f1(a[1] - 5)}l10 5l-10 5z"/>` +
    `<text class="lbk" x="${f1(x + 4)}" y="${f1(a[1] - 14)}" text-anchor="middle" dominant-baseline="central">` +
    'referenční čára</text></g>'
  );
}

/** Rám a sklo okna v otvoru (okolí). */
function frame(M: Mapper, [a, b]: readonly [number, number], T: number): string {
  const d = Math.min(170, T * 0.36);
  const t = Math.min(80, T * 0.4);
  const f = Math.min(70, (b - a) / 5);
  const g = t / 3;
  return (
    rect('en2', M(a, d), M(a + f, d + t)) +
    rect('en2', M(b - f, d), M(b, d + t)) +
    rect('en0', M(a + f, d + g), M(b - f, d + 2 * g)) +
    line('en0', M(a, 0), M(b, 0)) +
    line('en0', M(a, T), M(b, T))
  );
}

export function wallPlanPicture(p: WallPicture, ref: ReferenceLine, { w, h }: StageSize): string {
  const ink = new Ink(p.m, uid());
  const layers = p.type.bands[p.band]?.layers ?? [];
  const n = layers.length;
  const ls = layerViews(p.m, layers);
  const ds = boundsOf(ls);
  const T = ds.at(-1) || 1;
  const big = w > 800;
  const s = Math.min((h - 190) / T, big ? 0.96 : 0.5);
  const y0 = (h - T * s) / 2 - 6;
  const XL = big ? 80 : 56;
  const len = (w - XL - 30) / s;
  const hole = [Math.round(len * 0.5), Math.round(len * 0.83)] as const;
  // Bod: x po délce od volného konce, d od vnějšího líce dovnitř.
  const M: Mapper = (x, d) => [XL + x * s, y0 + d * s];
  const plan = wallTypePlan(p.m, p.type, { band: p.band, length: len + 20, opening: hole, ref });
  const map: Mapper = (x, y) => M(x, T - y);
  const xr = M(len, 0)[0];
  const body =
    frame(M, hole, T) +
    typeOutline(plan.own, map) +
    plan.own.map((x) => layerShape(ink, x, map, { k: keyOf(x.layer ?? 0, n) })).join('') +
    breakEdge([xr, y0 - 8], [xr, y0 + T * s + 8], [24 * s + 4, 0]);
  // Zakončení: konec stěny a ostění do rámu (vnější a vnitřní část); ukáže se při najetí na volbu.
  const d = Math.min(170, T * 0.36);
  const mark = (x: number, from: number, to: number, k: string) => {
    const [a, b] = [M(x, from), M(x, to)];
    return `<g data-d="${k}"><path class="he" d="M${f1(a[0])} ${f1(a[1])}V${f1(b[1])}"/></g>`;
  };
  const inside = d + Math.min(80, T * 0.4);
  const marks =
    hole.map((x) => mark(x, 0, d, 'wop') + mark(x, inside, T, 'wopi')).join('') + mark(0, 0, T, 'wend');
  const stops = ds.map((v) => M(0, v)[1]);
  const at = M(0, T - plan.ref);
  const notes =
    refLine(at, M(hole[0], T - plan.ref)) +
    chain(ls, stops, { horiz: false, at: XL - 24, side: -1, min: 18 }) +
    note([M(0, 0)[0], y0 - 18], 'volný konec', 'start') +
    note([M((hole[0] + hole[1]) / 2, 0)[0], y0 - 18], 'otvor') +
    note([w - 20, y0 - 18], 'vně', 'end') +
    note([w - 20, y0 + T * s + 18], 'uvnitř', 'end');
  return picture(w, h, ink.defs() + body + marks + notes, {
    label: 'Půdorys stěny: volný konec, otvor',
    cls: 'lp',
  });
}
