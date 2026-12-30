// Řez střešním oknem ve sklonu: krytina, latě, krokev se zateplením, podhled; rám kolmo ke střeše, ostění
// nahoře a dole podle typu (vodorovně, svisle, kolmo ke střeše), lemování a ovládání.
import { liningOf, type RoofRevealPlane, type WindowType } from '@bim-light/core';
import { arc, dec1, dim, f1, hotLine, line, mm, path, poly, rad } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { caption, corners, hatched, hatches, mapped, picture, pline, uid, type Hatch } from './base.ts';
import { PREVIEW, type ViewSize } from './elev.ts';
import { roofCut, SLOPE, type RoofCut } from './roof-frame.ts';
import { esc } from '../kit/svg-html.ts';

type Span = readonly [number, number];
const band = (c: RoofCut, cls: string, u: Span, v: Span, k?: string, hatch?: Hatch): string => {
  const pts = mapped(corners(u[0], v[0], u[1], v[1]), c.m);
  return hatch ? hatched(pts, c.id, hatch, k) : poly(cls, pts, k);
};

/** Skladba střechy pod oknem a nad ním. */
function roof(c: RoofCut): string {
  const { t, rafter: r } = c;
  const trim = t.joint + 60;
  const parts: Span[] = [
    [c.u[0], -trim],
    [c.len + trim, c.u[1]],
  ];
  let g = '';
  for (const p of parts) {
    g += band(c, 'ws', p, [r[1], r[0]], 'layers', 'i') + band(c, 'pl', p, [c.inside, r[1]], 'linth');
    g += band(c, 'kw', p, [r[0], -c.batten]);
    const rows: number[] = [];
    for (let u = Math.ceil(p[0] / 320) * 320; u < p[1] - 30; u += 320) rows.push(u);
    for (const u of rows) g += band(c, 'kw', [u, u + 60], [-c.batten, 0]);
    for (const u of rows) {
      const tile: P2[] = [
        [u - 40, 6],
        [u + 330, 30],
        [u + 330, 48],
        [u - 40, 24],
      ];
      g += poly('fls tl', mapped(tile, c.m));
    }
  }
  // Výměny nad a pod oknem.
  g += band(c, 'ws', [-trim, -t.joint], [r[1], r[0]], 'core', 'm');
  return g + band(c, 'ws', [c.len + t.joint, c.len + trim], [r[1], r[0]], 'core', 'm');
}

/** Směr roviny ostění dovnitř (v souřadnicích střechy). */
function lead(plane: RoofRevealPlane, lower: boolean): P2 {
  const [sin, cos] = [Math.sin(rad(SLOPE)), Math.cos(rad(SLOPE))];
  if (plane === 'normal') return [0, -1];
  if (plane === 'vertical') return [-sin, -cos];
  return lower ? [-cos, sin] : [cos, -sin];
}

/** Ostění od rámu k vnitřnímu líci: obklad a volný prostor před ním. */
function reveal(c: RoofCut, u: number, plane: RoofRevealPlane, k: string, lower: boolean): string {
  const from = c.frame[1];
  const dir = lead(plane, lower);
  // Vodorovně dolů pod oknem míří ven ze střechy – k podhledu nedojde, kreslí se kolmo.
  const run = dir[1] < -0.05 ? ((c.inside - from) / dir[1]) * dir[0] : 0;
  const end = u + run;
  const th = lower ? -22 : 22;
  const board: P2[] = [
    [u, from],
    [end, c.inside],
    [end + th, c.inside],
    [u + th, from],
  ];
  const near = lower ? Math.max(end, u) : Math.min(end, u);
  const air: P2[] = [
    [u, from],
    [end, c.inside],
    [near, c.inside - 30],
    [u, c.inside - 30],
  ];
  return poly('m sa', mapped(board, c.m), k) + poly('air', mapped(air, c.m));
}

/** Rám, křídlo, sklo, lemování a ovládání. */
function windowParts(c: RoofCut): string {
  const { t, r, len, m } = c;
  const [top, low] = c.frame;
  const [fw, sw] = [t.frame.width, t.frame.sash];
  const k = 'fw fd seat mount color';
  let g = band(c, 'm', [0, fw], [low, top], k) + band(c, 'm', [len - fw, len], [low, top], k);
  for (const u of [fw, len - fw - sw]) g += band(c, 'm sa', [u, u + sw], [low + 30, top + 12], 'sash');
  g += band(c, 'gls', [fw + sw, len - fw - sw], [top - 40, top - 12], 'glazing');
  if (r.flashing !== 'none') {
    const v = r.flashing === 'flat' ? 14 : 34;
    const width = r.flashingWidth ?? 50;
    const up: P2[] = [
      [len, top + 14],
      [len + 70, top + 14],
      [len + 130 + width, v + 30],
    ];
    const down: P2[] = [
      [0, top + 14],
      [-70, top + 14],
      [-190 - width, v + 4],
    ];
    g += pline('fl2', mapped(up, m), 'flash flw') + pline('fl2', mapped(down, m), 'flash flw');
  }
  if (c.broken) g += breakMark(c);
  const k2 = 'control handle';
  if (r.control === 'top') return g + line('hw', m(len - fw - 40, low + 10), m(len - fw - 150, low - 12), k2);
  return g + line('hw', m(fw + 60, low + 20), m(fw + 60, low - 70), k2);
}

function breakMark(c: RoofCut): string {
  const at = (u: number) => path([c.m(u, c.frame[0] + 30), c.m(u, c.frame[0] - 80)]);
  const mid = c.len / 2;
  const gap = 9 / c.s;
  return `<path class="brk" d="${at(mid)}"/><path class="brl" d="${at(mid - gap)}${at(mid + gap)}"/>`;
}

const scene = (c: RoofCut): string =>
  hatches(c.id) +
  roof(c) +
  reveal(c, 0, c.r.reveal.bottom, 'rvb linth', true) +
  reveal(c, c.len, c.r.reveal.top, 'rvt linth', false) +
  windowParts(c);

/** Spodní hrana otvoru nad podlahou: kóta míří dolů mimo výřez, ukáže se jen při najetí. */
function sillDim(c: RoofCut, h: number): string {
  const p = c.m(0, c.inside);
  const end: P2 = [p[0], h - 10];
  const at: P2 = [p[0] + 34, (p[1] + end[1]) / 2 + 4];
  const floor: [P2, P2] = [
    [p[0] - 26, end[1]],
    [p[0] + 60, end[1]],
  ];
  return dim(p, end, mm(c.t.sill), { k: 'sill', opt: true, at, ext: [floor] });
}

function dims(c: RoofCut): string {
  const { t, m, len, inside } = c;
  const [top, low] = c.frame;
  const fw = t.frame.width;
  const off = (u: number) => m(u, c.tile + 46 / c.s);
  let g = dim(off(0), off(len), mm(t.height), {
    k: 'h',
    side: -8,
    ext: [
      [m(0, top), off(0)],
      [m(len, top), off(len)],
    ],
  });
  // Ryska: horní líc latí × spodní líc rámu.
  g += hotLine('seat mount', m(-260, 0), m(fw + 120, 0), 'hx');
  const at: P2 = [m(fw + 60, 0)[0] + 26, m(fw + 60, low / 2)[1] + 4];
  g += dim(m(fw + 60, low), m(fw + 60, 0), mm(c.seat), { k: 'seat mount', opt: true, at });
  g += dim(m(-110, low), m(-110, top), mm(t.frame.depth), { k: 'fd', opt: true, side: -9 });
  const u = c.u[0] + 60;
  const lining = dec1(liningOf(t).thickness);
  g += dim(m(u, inside), m(u, c.rafter[1]), lining, { k: 'linth', opt: true, side: -9 });
  const p = m(c.u[0] + 20, inside - 20);
  g += `<path class="e" d="M${f1(p[0])} ${f1(p[1])}h70"/>`;
  return g + arc(p, 46, [0, SLOPE], `${SLOPE}°`, { k: 'slope', gap: 13 });
}

/** Velký řez s kótami. */
export function roofSection(t: WindowType, size: ViewSize = PREVIEW): string {
  if (!t.roof) return '';
  const c = roofCut(t, t.roof, size, uid(), { around: 470, pad: [26, 34, 22, 30] });
  const words = caption([8, 12], 'vně') + caption([size.w - 8, size.h - 10], 'uvnitř · řez po spádu', 'end');
  return picture(size.w, size.h, scene(c) + dims(c) + sillDim(c, size.h) + words, {
    label: `${esc(t.name)} – řez střechou`,
  });
}

/** Dlaždice volby: výřez [x, y] řezu v měřítku 1 : 1. */
export function roofTile(t: WindowType, at: P2, w: number, h: number): string {
  if (!t.roof) return '';
  const c = roofCut(t, t.roof, { w: 300, h: 240 }, uid(), { around: 330, pad: [3, 3, 3, 3], scale: 0.2 });
  return picture(w, h, scene(c), { cls: 'sm', at });
}
