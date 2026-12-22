// Tělo pohledu na okno / dveře: rám, sloupky, křídla, sklo, značky otevírání (čáry z rohů u závěsů, vrchol
// u kliky) a kování. Stejné tělo kreslí velký náhled, miniatury seznamu i dlaždice voleb.
import {
  hasSash,
  slides,
  turnsSideways,
  type GridPanel,
  type GridRect,
  type WindowType,
} from '@bim-light/core';
import { line, poly } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { circle, mapped, pline, rect, ring, type Mapper } from './base.ts';
import { handleOf, isSolid, moves, picParts, type PicPanel, type PicParts } from './parts.ts';

/** Podrobnost: 0 miniatura (plochy bez profilů), 1 dlaždice, 2 velký náhled. */
export type Level = 0 | 1 | 2;

function slideArrow(p: GridPanel, b: GridRect): P2[][] {
  const [xm, zm] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  const dir = p.hinge === 'right' ? 1 : -1;
  const len = (b.x1 - b.x0) * 0.34;
  const tip: P2 = [xm + (dir * len) / 2, zm];
  const head = Math.min(90, len / 3);
  return [
    [[xm - (dir * len) / 2, zm], tip],
    [[tip[0] - dir * head, zm + head / 2], tip, [tip[0] - dir * head, zm - head / 2]],
  ];
}

/** Čáry otevírání pole v mezích `b` (mm). */
export function openingLines(p: GridPanel, b: GridRect): P2[][] {
  const [xm, zm] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  const [hinge, handle] = p.hinge === 'left' ? [b.x0, b.x1] : [b.x1, b.x0];
  const vee = (z: number, tip: number): P2[] => [
    [b.x0, z],
    [xm, tip],
    [b.x1, z],
  ];
  const side: P2[] = [
    [hinge, b.z0],
    [handle, zm],
    [hinge, b.z1],
  ];
  const tilt = vee(b.z0, b.z1);
  const top = vee(b.z1, b.z0);
  const pivot = [vee(b.z1, zm), vee(b.z0, zm)];
  if (p.op === 'turn' || p.op === 'door') return [side];
  if (p.op === 'tilt') return [tilt];
  if (p.op === 'tilt-turn') return [side, tilt];
  if (p.op === 'top-hung') return [top];
  if (p.op === 'pivot') return pivot;
  if (p.op === 'pivot-top-hung') return [top, ...pivot];
  return slides(p.op) ? slideArrow(p, b) : [];
}

function handle(t: WindowType, q: PicPanel, m: Mapper, s: number, lvl: Level): string {
  const h = t.hardware.handle;
  const { x, z, to } = handleOf(t, q);
  const c = m(x, z);
  const len = Math.max(7, 130 * s);
  const bar = (half: number) =>
    rect('hwb', [c[0] - 2, c[1] - half * s], [c[0] + 2, c[1] + half * s], 'handle hh');
  let out = '';
  if (lvl === 2 && t.hardware.rosette !== 'none' && h !== 'slide' && h !== 'flush') {
    const down = t.hardware.rosette === 'plate' ? 105 : 25;
    out += rect(
      'ros',
      [c[0] - 22 * s - 1, c[1] - 25 * s - 1],
      [c[0] + 22 * s + 1, c[1] + down * s + 1],
      'rosette',
    );
  }
  if (h === 'window') out += line('hw', c, [c[0], c[1] + len], 'handle hh');
  else if (h === 'slide') out += bar(200);
  else if (h === 'flush') out += bar(60);
  else out += line('hw', c, [c[0] + to * len, c[1]], 'handle hh');
  if (lvl === 2 && t.hardware.lock !== 'none' && t.kind === 'door') {
    const down = t.hardware.rosette === 'plate' ? 170 : 90;
    out += circle('ros', [c[0], c[1] + down * s], Math.max(1.6, 9 * s), 'lock');
  }
  return out;
}

/** Závěsy: krátké značky na straně závěsů. */
function hinges(t: WindowType, q: PicPanel, m: Mapper): string {
  const r = q.rect;
  const n = t.hardware.hinges;
  const x = q.panel.hinge === 'left' ? r.x0 : r.x1;
  return Array.from({ length: n }, (_, i) => {
    const p = m(x, r.z0 + 180 + ((r.z1 - r.z0 - 360) * i) / Math.max(1, n - 1));
    return rect('hng', [p[0] - 1.8, p[1] - 5], [p[0] + 1.8, p[1] + 5], 'hinges');
  }).join('');
}

function panel(q: PicPanel, m: Mapper, lvl: Level): string {
  const pg = mapped(q.outline, m);
  if (lvl === 0) return poly(isSolid(q) ? 'lf' : 'gls', pg);
  const glass = mapped(q.glass, m);
  if (q.sash) return ring('m sa', pg, glass, 'sash') + poly('gls', glass, 'glazing');
  if (isSolid(q)) return poly('lf', pg, 'leaf');
  return q.panel.fill === 'none' ? '' : poly('gls', pg, 'glazing');
}

export interface BodyOptions {
  /** Bez kliky a závěsů (okenní klika zvenku není, miniatura je moc malá). */
  readonly bare?: boolean;
}

export function elevationBody(
  t: WindowType,
  m: Mapper,
  s: number,
  lvl: Level,
  o: BodyOptions = {},
): { readonly svg: string; readonly parts: PicParts } {
  const p = picParts(t);
  const frame = 'fw fd color';
  let out =
    lvl === 0
      ? poly('m', mapped(p.outer, m), frame)
      : ring('m', mapped(p.outer, m), mapped(p.inner, m), frame);
  for (const q of p.panels) out += panel(q, m, lvl);
  for (const b of p.bars) out += poly('m', mapped(b.outline, m), 'bar');
  for (const x of p.stulps) out += line('la', m(...x.a), m(...x.b), 'bar');
  for (const q of p.panels.filter((x) => hasSash(x.panel.op))) {
    for (const l of openingLines(q.panel, q.box)) out += pline('sy', mapped(l, m), 'op');
    if (lvl < 1 || o.bare || !moves(q)) continue;
    if (t.hardware.handle !== 'none') out += handle(t, q, m, s, lvl);
    if (lvl === 2 && turnsSideways(q.panel.op)) out += hinges(t, q, m);
  }
  return { svg: out, parts: p };
}
