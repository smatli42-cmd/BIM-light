// Schéma průřezu trámu (maketa panelu trámů, část 3): skutečný poměr šířky a výšky (i tvar ocelového profilu),
// devět bodů, kterými může procházet osa, natočení a kóty. Pohled od začátku ke konci: levý bok je vlevo
// a kladné natočení jde po směru hodin (beam/geometry.ts › beamFrame).
import { profileParts, type BeamHAlign, type BeamProfile, type BeamVAlign } from '@bim-light/core';
import {
  arc,
  dec1,
  diagram,
  dim,
  f1,
  hotLine,
  line,
  mm,
  path,
  poly,
  rad,
  spot,
} from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';

export interface SectionInput {
  readonly b: number;
  readonly h: number;
  readonly profile?: BeamProfile | undefined;
  readonly rot: number;
  readonly v: BeamVAlign;
  readonly hh: BeamHAlign;
}
export interface SectionSize {
  readonly w: number;
  readonly h: number;
  /** Bez kót (tlačítko s devíti body). */
  readonly bare?: boolean;
  /** Bez vybraného bodu – vybrané trámy mají osu různě. */
  readonly noAxis?: boolean;
}

const HX: Readonly<Record<BeamHAlign, number>> = { left: -0.5, center: 0, right: 0.5 };
const VY: Readonly<Record<BeamVAlign, number>> = { top: -0.5, center: 0, bottom: 0.5 };

/** Rozměr průřezu na obrázku (px) a střed. */
export function sectionFit(o: SectionInput, size: SectionSize): { bw: number; bh: number; c: P2 } {
  const s = size.bare
    ? Math.min((size.w - 24) / o.b, (size.h - 24) / o.h)
    : Math.min((size.w - 46) / o.b, (size.h - 52) / o.h, 0.42);
  return {
    bw: o.b * s,
    bh: o.h * s,
    c: [size.w / 2 - (size.bare ? 0 : 7), size.h / 2 - (size.bare ? 0 : 2)],
  };
}

/** Otočení bodu průřezu kolem osy trámu (px, kladně po směru hodin). */
export function turner(axis: P2, rot: number): (p: P2) => P2 {
  const [c, s] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  return ([x, y]) => {
    const [dx, dy] = [x - axis[0], y - axis[1]];
    return [axis[0] + dx * c - dy * s, axis[1] + dx * s + dy * c];
  };
}

/** Obrys průřezu: obdélník s úhlopříčkami (řezivo), u ocelového profilu jeho části. */
function shape(o: SectionInput, bw: number, bh: number, at: (p: P2) => P2): string {
  const corners = [
    [-bw / 2, -bh / 2],
    [bw / 2, -bh / 2],
    [bw / 2, bh / 2],
    [-bw / 2, bh / 2],
  ].map((p) => at(p as unknown as P2)) as [P2, P2, P2, P2];
  const [c0, c1, c2, c3] = corners;
  const edges = hotLine('b', c3, c2) + hotLine('h', c1, c2);
  const parts = profileParts(o.profile, o.b, o.h);
  if (parts.length === 1) return poly('m', corners) + line('mx', c0, c2) + line('mx', c1, c3) + edges;
  // x profilu jde od pravého boku k levému, y od spodu.
  const k = bw / o.b;
  const rect = ([x0, y0, x1, y1]: (typeof parts)[number]) =>
    `${path(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ].map(([x, y]) => at([bw / 2 - (x as number) * k, bh / 2 - (y as number) * k])),
    )}Z`;
  return `<path class="m steel" d="${parts.map(rect).join('')}"/>${poly('gh', corners)}${edges}`;
}

/** Devět bodů a osa: vybraný bod plný, čáry obou poloh se ukážou při zvýraznění. */
function axisPoints(
  o: SectionInput,
  size: SectionSize,
  bw: number,
  bh: number,
  at: (p: P2) => P2,
  c: P2,
): string {
  const hs = Object.keys(HX) as BeamHAlign[];
  const vs = Object.keys(VY) as BeamVAlign[];
  const dots = hs.flatMap((hh) =>
    vs
      .filter((v) => size.noAxis || hh !== o.hh || v !== o.v)
      .map((v) => spot(at([HX[hh] * bw, VY[v] * bh]), 'an', 2.3)),
  );
  if (size.noAxis) return dots.join('');
  const [x, y] = at([HX[o.hh] * bw, VY[o.v] * bh]);
  const lines =
    hotLine('v', [c[0] - bw / 2 - 9, y], [c[0] + bw / 2 + 9, y], 'hx') +
    hotLine('hh', [x, c[1] - bh / 2 - 9], [x, c[1] + bh / 2 + 9], 'hx');
  const cross = `<path class="ax" d="M${f1(x - 8)} ${f1(y)}h16M${f1(x)} ${f1(y - 8)}v16"/>`;
  return `${dots.join('')}${lines}${cross}<g data-d="v"><g data-d="hh">${spot([x, y], 'on', 3.6)}</g></g>`;
}

export function sectionPicture(o: SectionInput, size: SectionSize): string {
  const { bw, bh, c } = sectionFit(o, size);
  const axis: P2 = [HX[o.hh] * bw, VY[o.v] * bh];
  const turn = turner(axis, o.rot);
  const at = (p: P2): P2 => {
    const q = turn(p);
    return [c[0] + q[0], c[1] + q[1]];
  };
  const [x0, x1, y1] = [c[0] - bw / 2, c[0] + bw / 2, c[1] + bh / 2];
  const ghost =
    `<rect class="gh opt" data-d="rot" x="${f1(x0)}" y="${f1(c[1] - bh / 2)}" ` +
    `width="${f1(bw)}" height="${f1(bh)}"/>`;
  const dims =
    dim([x0, y1 + 11], [x1, y1 + 11], mm(o.b), { side: 8, k: 'b' }) +
    dim([x1 + 11, c[1] - bh / 2], [x1 + 11, y1], mm(o.h), { side: -9, k: 'h' });
  const angle = o.rot
    ? arc([c[0] + axis[0], c[1] + axis[1]], Math.max(bw, bh) / 2 + 9, [90, 90 - o.rot], `${dec1(o.rot)}°`, {
        k: 'rot',
        gap: 12,
      })
    : arc(c, bh / 2 + 7, [68, 112], '0°', { k: 'rot', gap: 9, opt: true });
  const body =
    (o.rot ? ghost : '') +
    shape(o, bw, bh, at) +
    axisPoints(o, size, bw, bh, at, c) +
    (size.bare || o.rot ? '' : dims) +
    angle;
  return diagram(size.w, size.h, body, `Průřez ${mm(o.b)} × ${mm(o.h)} mm`);
}

/**
 * Šířky tří sloupců (nebo řad) klikací mřížky přes průřez o rozměru `size` na ploše `total` px: třetiny, ale
 * krajní body průřezu vždy patří do krajní části (úzký průřez).
 */
export function axisZones(total: number, size: number): [number, number, number] {
  const half = Math.max(3, Math.min(total / 6, size / 2 - 3.5));
  return [total / 2 - half, 2 * half, total / 2 - half];
}
