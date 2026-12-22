// Kóty pohledu: šířka, výška, parapet a dělení jsou vidět pořád, ostatní míry až při najetí na své pole (opt).
import { type WindowType } from '@bim-light/core';
import { dim, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { OUTER_BOARD, type ElevFrame } from './elev.ts';
import {
  boundsOf,
  handleOf,
  lintelHeight,
  mirrorPath,
  moves,
  picParts,
  seenOutside,
  shownEdges,
  sillSide,
} from './parts.ts';

/** Klíč kóty dílu: cesta k dělení v typu a pořadí dílu („cell-0-1:2“). */
export const cellKey = (path: readonly number[], i: number): string => `cell-${path.join('-')}:${i}`;

/** Které dělení se kótuje: nejbližší kolem vybraného pole, jinak první. */
function dimmed(t: WindowType, dir: 'cols' | 'rows', focus: readonly number[] | null) {
  const all = picParts(t).splits.filter((s) => s.dir === dir);
  const around = all.filter(
    (s) => focus && s.path.every((v, i) => v === focus[i]) && s.path.length < focus.length,
  );
  return around.at(-1) ?? all[0];
}

/** Kóty dílů; díl „zbytek“ kurzívou. */
function splitDims(
  t: WindowType,
  f: ElevFrame,
  [y, x]: P2,
  outside: boolean,
  focus: readonly number[] | null,
): string {
  const seen = focus && outside ? mirrorPath(seenOutside(t), focus) : focus;
  return (['cols', 'rows'] as const)
    .map((dir) => {
      const s = dimmed(t, dir, seen);
      if (!s) return '';
      const at = shownEdges(t, s);
      const n = s.sizes.length;
      const own = outside ? mirrorPath(t, s.path) : s.path;
      const px = (v: number): P2 => (dir === 'cols' ? [f.m(v, 0)[0], y] : [x, f.m(0, v)[1]]);
      return s.sizes
        .map((size, i) => {
          const [a, b] = [at[i] ?? 0, at[i + 1] ?? 0];
          const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
          const k = cellKey(own, outside && dir === 'cols' ? n - 1 - i : i);
          return dim(px(lo), px(hi), mm(hi - lo), {
            k: `cols ${k}`,
            side: dir === 'cols' ? -8 : 9,
            result: size == null,
          });
        })
        .join('');
    })
    .join('');
}

/** Celkové kóty: šířka nahoře, výška vpravo, parapet vlevo. */
function mainDims(t: WindowType, f: ElevFrame, outside: boolean, focus: readonly number[] | null): string {
  const { m, wall } = f;
  const top = m(0, wall.z1)[1];
  const y = top - (f.cols ? 25 : 8);
  const [x0, x1] = [m(0, 0)[0], m(t.width, 0)[0]];
  const [z0, z1] = [m(0, 0)[1], m(0, t.height)[1]];
  const xr = m(wall.x1, 0)[0] + (f.rows ? 26 : 9);
  let out = dim([x0, y], [x1, y], mm(t.width), {
    k: 'w',
    side: -8,
    ext: [
      [m(0, t.height), [x0, y]],
      [m(t.width, t.height), [x1, y]],
    ],
  });
  out += splitDims(t, f, [top - 8, xr - 17], outside, focus);
  out += dim([xr, z0], [xr, z1], mm(t.height), {
    k: 'h',
    side: 9,
    ext: [
      [m(t.width, 0), [xr, z0]],
      [m(t.width, t.height), [xr, z1]],
    ],
  });
  if (t.roof || t.sill <= 0) return out;
  const xl = m(wall.x0, 0)[0] - 9;
  const ext: [P2, P2][] = [[m(0, 0), [xl, z0]]];
  return out + dim([xl, m(0, -t.sill)[1]], [xl, z0], mm(t.sill), { k: 'sill', side: -9, ext });
}

/** Profily: rám, křídlo, sloupek. */
function profileDims(t: WindowType, { m }: ElevFrame): string {
  const edge = t.joint + t.frame.width;
  const z = t.height * 0.22;
  const beside = (x: number, y: number): P2 => [m(x, 0)[0] + 16, m(0, y)[1] - 10];
  let out = dim(m(t.joint, z), m(edge, z), mm(t.frame.width), { k: 'fw', opt: true, at: beside(edge, z) });
  const p = picParts(t);
  const q = p.panels.find((x) => x.sash);
  if (q) {
    const b = boundsOf(q.outline);
    const zs = b.z0 + (b.z1 - b.z0) * 0.36;
    const xs = b.x0 + t.frame.sash;
    out += dim(m(b.x0, zs), m(xs, zs), mm(t.frame.sash), { k: 'sash', opt: true, at: beside(xs, zs) });
  }
  const bar = p.bars[0];
  if (!bar) return out;
  const r = bar.rect;
  const [zb, xb] = [t.height * 0.7, t.width * 0.3];
  return bar.dir === 'cols'
    ? out + dim(m(r.x0, zb), m(r.x1, zb), mm(r.x1 - r.x0), { k: 'bar', opt: true, at: beside(r.x1, zb) })
    : out + dim(m(xb, r.z0), m(xb, r.z1), mm(r.z1 - r.z0), { k: 'bar', opt: true, at: beside(xb, r.z1) });
}

/** Výška kliky a vzepětí tvaru. */
function shapeDims(t: WindowType, { m }: ElevFrame, outside: boolean): string {
  let out = '';
  const q = picParts(t).panels.find(moves);
  if (q && t.hardware.handle !== 'none' && !(outside && t.kind === 'window')) {
    const hp = handleOf(t, q);
    const x = m(hp.x + hp.to * 150, 0)[0];
    const label = t.hardware.handleHeight > 0 ? mm(t.hardware.handleHeight) : 'střed';
    out += dim([x, m(0, 0)[1]], [x, m(0, hp.z)[1]], label, { k: 'hh', opt: true, side: hp.to * 9 });
  }
  const sh = t.shape;
  if (sh.kind !== 'segment' && sh.kind !== 'slope') return out;
  const low = sh.kind === 'slope' && sh.high === 'left' ? t.width : 0;
  const x = sh.kind === 'segment' ? m(t.width / 2, 0)[0] : m(low, 0)[0] + (low ? -14 : 14);
  const [a, b] = [m(0, t.height - sh.rise)[1], m(0, t.height)[1]];
  return out + dim([x, a], [x, b], mm(sh.rise), { k: 'rise', opt: true, side: 9 });
}

/** Překlad, přesah parapetu do stran, zábradlí, lemování. */
function aroundDims(t: WindowType, f: ElevFrame, outside: boolean): string {
  const { m } = f;
  let out = '';
  if (!t.roof && t.lintel?.on) {
    const top = t.height + lintelHeight(t);
    const mid = top - lintelHeight(t) / 2;
    const b = t.lintel.bearing;
    const x = t.width + b + 60;
    out += dim(m(-b, mid), m(0, mid), mm(b), { k: 'linbear', opt: true, side: -8 });
    out += dim(m(x, t.height), m(x, top), mm(t.lintel.height), { k: 'linh', opt: true, side: 9 });
  }
  const side = outside ? 'outer' : 'inner';
  if (!t.roof && t.sills[side].on) {
    const z = -(outside ? OUTER_BOARD : t.sills.inner.thickness) - 70;
    const v = sillSide(t, side);
    out += dim(m(-v, z), m(0, z), mm(v), { k: outside ? 'soutside' : 'sinside', opt: true, side: 9 });
  }
  if (t.railing > 0) {
    const x = m(t.width * 0.5, 0)[0];
    out += dim([x, m(0, 0)[1]], [x, m(0, t.railing)[1]], mm(t.railing), { k: 'rail', opt: true, side: 9 });
  }
  if (t.roof && t.roof.flashing !== 'none') {
    const v = t.roof.flashingWidth ?? 50;
    out += dim(m(-v - 40, -150), m(0, -150), mm(v), { k: 'flw', opt: true, side: 9 });
  }
  return out;
}

export const elevationDims = (
  t: WindowType,
  f: ElevFrame,
  outside: boolean,
  focus: readonly number[] | null = null,
): string =>
  mainDims(t, f, outside, focus) + profileDims(t, f) + shapeDims(t, f, outside) + aroundDims(t, f, outside);
