// Kóty svislého řezu: výška otvoru a parapet jsou vidět pořád, ostatní až při najetí na své pole (opt).
import { dec1, dim, hotLine, mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { isSolid, lintelHeight, picParts } from './parts.ts';
import { BOARD_TOP, railingDepth } from './section-scene.ts';
import type { SectionFrame } from './section.ts';
import { insulationOver, insulationPull } from './wall-edge.ts';

/** Výšky vpravo: parapet, otvor, překlad. */
function heights({ t, d, x, y, side }: SectionFrame): string {
  const [z0, z1] = [t.sill, t.sill + t.height];
  const xr = x(side[1]) + 6;
  const out = (z: number): [P2, P2] => [
    [x(d.total) + 4, y(z)],
    [xr, y(z)],
  ];
  const span = (a: number, b: number): [P2, P2] => [
    [xr, y(a)],
    [xr, y(b)],
  ];
  let g = dim(...span(z0, z1), mm(t.height), { k: 'h', side: 9, ext: [out(z0), out(z1)] });
  if (z0 > 0) g += dim(...span(0, z0), mm(z0), { k: 'sill', side: 9, ext: [out(0)] });
  // Otvor od podlahy: nulu není na čem kótovat, ukáže se úroveň podlahy.
  else g += hotLine('sill', ...out(0));
  const lh = lintelHeight(t);
  if (lh) g += dim(...span(z1, z1 + lh), mm(lh), { k: 'linh', opt: true, side: 9, ext: [out(z1 + lh)] });
  return g;
}

/** Rám a zateplení přes něj. */
function head({ t, d, x, y }: SectionFrame): string {
  const top = t.sill + t.height - t.joint;
  const low = top - t.frame.width;
  const yf = y(low) + 12;
  let g = dim([x(d.front), yf], [x(d.back), yf], mm(t.frame.depth), { k: 'fd', opt: true, side: 9 });
  const xf = x(d.front) - 9;
  const at: P2 = [x(d.front) - 24, y((top + low) / 2)];
  g += dim([xf, y(low)], [xf, y(top)], mm(t.frame.width), { k: 'fw', opt: true, at });
  const edge = t.sill + t.height;
  const pull = insulationPull(t, d, 'top');
  if (pull && d.front > d.c0 + 1) {
    const xp = x((d.c0 + d.front) / 2);
    const at: P2 = [xp, y(edge - pull) + 9];
    g += dim([xp, y(edge - pull)], [xp, y(edge)], mm(pull), { k: 'insrevealtop', opt: true, at });
  }
  const over = insulationOver(t, d, 'top');
  if (!over) return g;
  const xo = x(d.c0 * 0.45);
  return (
    g +
    dim([xo, y(top - over)], [xo, y(top)], mm(over), {
      k: 'overlaptop',
      opt: true,
      at: [xo - 16, y(top - over / 2)],
    })
  );
}

function sills({ t, d, x, y }: SectionFrame): string {
  const { inner, outer } = t.sills;
  let g = '';
  if (inner.on) {
    const top = t.sill + t.joint + BOARD_TOP;
    const low = top - inner.thickness;
    const end = x(d.total + inner.overhang);
    const yo = y(low) + 11;
    g += dim([x(d.total), yo], [end, yo], mm(inner.overhang), { k: 'sinover', opt: true, side: 9 });
    const at: P2 = [end + 25, y(t.sill + t.joint)];
    g += dim([end + 9, y(low)], [end + 9, y(top)], dec1(inner.thickness), { k: 'sinth', opt: true, at });
  }
  if (!outer.on || !d.exterior) return g;
  const yo = y(t.sill - 80);
  return (
    g + dim([x(-outer.overhang), yo], [x(0), yo], mm(outer.overhang), { k: 'soutover', opt: true, side: 9 })
  );
}

/** Práh a křídlo dveří, zábradlí. */
function lower({ t, d, x, y }: SectionFrame): string {
  let g = '';
  if (t.kind === 'door') {
    const th = t.door.threshold;
    const xt = x(d.front) - 10;
    if (th > 0)
      g += dim([xt, y(0)], [xt, y(th)], mm(th), { k: 'thr', opt: true, at: [x(d.front) - 26, y(th) - 9] });
    else g += hotLine('thr', [x(d.front), y(0)], [x(d.back), y(0)]);
    const z = y(t.sill + 190);
    if (picParts(t).panels.some(isSolid)) {
      const at: P2 = [x(d.back) + 18, z];
      g += dim([x(d.back - t.door.leaf), z], [x(d.back), z], mm(t.door.leaf), { k: 'leaf', opt: true, at });
    }
  }
  if (t.railing <= 0) return g;
  const xr = x(railingDepth(d)) - 12;
  return (
    g + dim([xr, y(t.sill)], [xr, y(t.sill + t.railing)], mm(t.railing), { k: 'rail', opt: true, side: -9 })
  );
}

export const sectionDims = (f: SectionFrame): string =>
  heights(f) +
  head(f) +
  sills(f) +
  lower(f) +
  hotLine('place off', [f.x(f.d.ref), f.edge[0] + 4], [f.x(f.d.ref), f.edge[1] - 4], 'hx');
