// Kóty pohledu: šířka, výška, parapet a dělení jsou vidět pořád, ostatní míry až při najetí na své pole (opt).
import { type WindowType } from '@bim-light/core';
import { dim, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { OUTER_BOARD, type ElevFrame } from './elev.ts';
import { boundsOf, handleOf, lintelHeight, moves, picParts, sillSide } from './parts.ts';

/** Kóty dílů prvního dělení; díl „zbytek“ kurzívou. */
function splitDims(t: WindowType, f: ElevFrame, y: number, x: number): string {
  const { m } = f;
  const splits = picParts(t).splits;
  const cols = splits.find((s) => s.dir === 'cols');
  const rows = splits.find((s) => s.dir === 'rows');
  let out = '';
  if (cols) {
    const n = cols.bounds.length - 1;
    const xs = cols.bounds.map((b, i) => (i === 0 ? 0 : i === n ? t.width : cols.rect.x0 + b));
    for (let i = 0; i < n; i++) {
      const [a, b] = [xs[i] ?? 0, xs[i + 1] ?? 0];
      out += dim([m(a, 0)[0], y], [m(b, 0)[0], y], mm(b - a), {
        k: 'cols',
        side: -8,
        result: cols.sizes[i] == null,
      });
    }
  }
  if (rows) {
    const n = rows.bounds.length - 1;
    const zs = rows.bounds.map((b, i) => (i === 0 ? t.height : i === n ? 0 : rows.rect.z1 - b));
    for (let i = 0; i < n; i++) {
      const [a, b] = [zs[i + 1] ?? 0, zs[i] ?? 0];
      out += dim([x, m(0, a)[1]], [x, m(0, b)[1]], mm(b - a), {
        k: 'cols',
        side: 9,
        result: rows.sizes[i] == null,
      });
    }
  }
  return out;
}

/** Celkové kóty: šířka nahoře, výška vpravo, parapet vlevo. */
function mainDims(t: WindowType, f: ElevFrame): string {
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
  out += splitDims(t, f, top - 8, xr - 17);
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

export const elevationDims = (t: WindowType, f: ElevFrame, outside: boolean): string =>
  mainDims(t, f) + profileDims(t, f) + shapeDims(t, f, outside) + aroundDims(t, f, outside);
