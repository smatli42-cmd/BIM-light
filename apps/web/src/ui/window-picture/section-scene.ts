// Svislý řez ostěním: vně vlevo, uvnitř vpravo. Souřadnice d od vnějšího líce dovnitř, z od podlahy (mm):
// stěna pod a nad otvorem, překlad, parapety, podlaha, rám, křídlo a klika.
import { hasSash, type WindowType } from '@bim-light/core';
import { f1, line, poly, rad } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { circle, corners, hatched, mapped, type Hatch, type Mapper } from './base.ts';
import { isSolid, lintelHeight, picParts, type PicPanel } from './parts.ts';
import { layerPolygon, openingEdge, revealStrip, type WallDepths } from './wall-edge.ts';

/** Spád vnějšího parapetu (praxe nejméně 3°, kreslí se 5°). */
const FALL = Math.tan(rad(5));
/** Vnitřní deska: vršek nad spodní hranou rámu (mm). */
export const BOARD_TOP = 12;

export interface SectionScene {
  readonly t: WindowType;
  readonly d: WallDepths;
  readonly m: Mapper;
  readonly id: string;
}

type Span = readonly [number, number];
const box = (c: SectionScene, cls: string, d: Span, z: Span, k?: string, hatch?: Hatch): string => {
  const pts = mapped(corners(d[0], z[0], d[1], z[1]), c.m);
  return hatch ? hatched(pts, c.id, hatch, k) : poly(cls, pts, k);
};

/** Poloha zábradlí před rámem (mm od vnějšího líce). */
export const railingDepth = (d: WallDepths): number => Math.max(40, d.front - 90);
/** Spodní hrana rámu nad podlahou; dveře dole rám ani spáru nemají. */
export const frameBottom = (t: WindowType): number => t.sill + (t.kind === 'door' ? 0 : t.joint);

/** Stěna pod otvorem a podlaha. */
function wallBelow(c: SectionScene): string {
  const { t, d, m } = c;
  const z0 = t.sill;
  const low = -260;
  let out = d.exterior ? line('lc', m(-260, -60), m(0, -60)) : '';
  if (z0 <= 0) {
    const from = d.exterior ? d.c0 : -330;
    if (d.insulation) out += box(c, 'ws', [d.plaster, d.c0], [low, -60], 'layers', 'i');
    out += box(c, 'ws', [d.c0, d.c1], [low, -150], 'core', 'c');
    return out + box(c, 'pl', [from, d.total + 330], [-150, 0]) + line('gl', m(from, 0), m(d.total + 330, 0));
  }
  out += box(c, 'pl', [d.total, d.total + 330], [-150, 0]) + line('gl', m(d.total, 0), m(d.total + 330, 0));
  if (!d.exterior) out += box(c, 'pl', [-330, 0], [-150, 0]) + line('gl', m(-330, 0), m(0, 0));
  const drop = t.sills.outer.on && d.exterior ? d.front * FALL : 0;
  if (d.insulation) {
    const pts: P2[] = [
      [d.plaster, low],
      [d.c0, low],
      [d.c0, z0],
      [d.plaster, z0 - drop],
    ];
    out += hatched(mapped(pts, m), c.id, 'i', 'layers');
  }
  if (d.plaster) out += box(c, 'pl', [0, d.plaster], [low, z0]);
  return out + box(c, 'ws', [d.c0, d.c1], [low, z0], 'core', 'm') + box(c, 'pl', [d.c1, d.total], [low, z0]);
}

/** Stěna nad otvorem: ostění, překlad a zateplení přetažené přes rám. */
function wallAbove(c: SectionScene): string {
  const { t, d, m } = c;
  const top = t.sill + t.height;
  const lintel = lintelHeight(t);
  const far = lintel + 400;
  const edge = openingEdge(t, d, 'top');
  const pts = (a: number, b: number, to = far) => layerPolygon(edge, a, b, to).map(([u, v]) => m(v, top + u));
  let out = '';
  if (d.plaster) out += poly('pl', pts(0, d.plaster));
  if (d.insulation) out += hatched(pts(d.plaster, d.c0), c.id, 'i', 'overlaptop layers');
  if (lintel) {
    out += hatched(pts(d.c0, d.c1, lintel), c.id, 'c', 'lin linh linbear linmat');
    out += box(c, 'ws', [d.c0, d.c1], [top + lintel, top + far], 'core', 'm');
  } else out += hatched(pts(d.c0, d.c1), c.id, 'm', 'core');
  const strip = revealStrip(t, d, 'top')?.map(([u, v]) => m(v, top + u));
  if (strip) out += hatched(strip, c.id, 'i', 'overlaptop layers');
  return out + poly('pl', pts(d.c1, d.total));
}

/** Vnější plech ve spádu s nosem a vnitřní deska zasunutá pod rám. */
function sills(c: SectionScene): string {
  const { t, d, m } = c;
  const { inner, outer } = t.sills;
  const z = t.sill + t.joint;
  let out = '';
  if (outer.on && d.exterior) {
    const end = z - (d.front + outer.overhang) * FALL;
    const x = -outer.overhang;
    const pts: P2[] = [
      [d.front, z],
      [x, end],
      [x, end - 28],
      [x + 7, end - 28],
      [x + 7, end - 7],
      [d.front, z - 7],
    ];
    out += poly('m so', mapped(pts, m), 'sout soutover soutside');
  }
  if (!inner.on) return out;
  const top = z + BOARD_TOP;
  const k = 'sin sinover sinth sinside';
  return out + box(c, 'sl', [d.back - 12, d.total + inner.overhang], [top - inner.thickness, top], k);
}

/** Pole v řezu: spodní a horní pole ve svislici největšího (u dveří plného) pole. */
function cutPanels(t: WindowType): { low: PicPanel; high: PicPanel } | null {
  const { panels } = picParts(t);
  const area = (q: PicPanel) => (q.rect.x1 - q.rect.x0) * (q.rect.z1 - q.rect.z0);
  const main = panels.find(isSolid) ?? [...panels].sort((a, b) => area(b) - area(a))[0];
  if (!main) return null;
  const x = (main.rect.x0 + main.rect.x1) / 2;
  const col = panels.filter((q) => q.rect.x0 <= x && q.rect.x1 >= x).sort((a, b) => a.rect.z0 - b.rect.z0);
  return { low: col[0] ?? main, high: col[col.length - 1] ?? main };
}

/** Zasklené pole: profily křídla, sklo a klika z interiéru. */
function glazed(c: SectionScene, low: PicPanel, high: PicPanel, z0: number, z1: number): string {
  const { t, d, m } = c;
  const [fd, sash] = [t.frame.depth, t.frame.sash];
  const depth: Span = [d.front + fd * 0.22, d.back + Math.min(18, fd * 0.2)];
  const [g0, g1] = [z0 + (low.sash ? sash : 0), z1 - (high.sash ? sash : 0)];
  let out = '';
  if (low.sash) out += box(c, 'm sa', depth, [z0, g0], 'sash');
  if (high.sash) out += box(c, 'm sa', depth, [g1, z1], 'sash');
  const g = d.front + fd / 2;
  out += box(c, 'gls', [g - 18, g + 18], [g0, g1], 'glazing');
  if (t.hardware.handle === 'none' || !hasSash(low.panel.op)) return out;
  const hh = t.hardware.handleHeight;
  const z = t.sill + (hh > 0 ? hh : t.height / 2);
  const [a, b] = [depth[1], depth[1] + 55];
  return out + line('hw', m(a, z), m(b, z), 'handle hh') + line('hw', m(b, z), m(b, z - 110), 'handle hh');
}

/** Příčky dělení, které řez přetne. */
function crossBars(c: SectionScene, q: PicPanel): string {
  const { t, d } = c;
  const x = (q.rect.x0 + q.rect.x1) / 2;
  return picParts(t)
    .bars.filter((b) => b.dir === 'rows' && b.rect.x0 <= x && b.rect.x1 >= x)
    .map((b) => box(c, 'm', [d.front, d.back], [t.sill + b.rect.z0, t.sill + b.rect.z1], 'bar'))
    .join('');
}

function windowParts(c: SectionScene): string {
  const { t, d } = c;
  const top = t.sill + t.height - t.joint;
  const low = frameBottom(t);
  const fw = t.frame.width;
  const depth: Span = [d.front, d.back];
  const k = 'fw fd color place off';
  let out = box(c, 'm', depth, [top - fw, top], k);
  const door = t.kind === 'door';
  if (!door) out += box(c, 'm', depth, [low, low + fw], k);
  if (door && t.door.threshold > 0) out += box(c, 'sl', depth, [0, t.door.threshold], 'thr');
  const cut = cutPanels(t);
  if (!cut) return out;
  const from = door ? t.sill + t.door.threshold + 7 : low + fw;
  if (isSolid(cut.low)) out += box(c, 'lf', [d.back - t.door.leaf, d.back], [from, top - fw], 'leaf');
  else out += glazed(c, cut.low, cut.high, from, top - fw);
  return out + crossBars(c, cut.low);
}

function railing(c: SectionScene): string {
  const { t, d, m } = c;
  if (t.railing <= 0) return '';
  const x = railingDepth(d);
  const bars = [0.33, 0.66, 1].map((k) =>
    circle('rl', m(x, t.sill + t.railing * k), k === 1 ? 3 : 1.8, 'rail'),
  );
  return line('rl', m(x, t.sill), m(x, t.sill + t.railing), 'rail') + bars.join('');
}

export const sectionScene = (c: SectionScene): string =>
  wallBelow(c) + wallAbove(c) + sills(c) + windowParts(c) + railing(c);

export const waveLine = (x0: number, x1: number, y: number): string =>
  `M${f1(x0)} ${f1(y)}q${f1((x1 - x0) / 4)} 4 ${f1((x1 - x0) / 2)} 0t${f1((x1 - x0) / 2)} 0`;
