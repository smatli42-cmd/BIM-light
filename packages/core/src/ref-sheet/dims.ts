// Kóty listu (navrh-pdf-podklad 4.4 a 4.6 bod 7, PM2): číslo, kótovací čára, změřená vzdálenost značek
// v mm papíru a přilehlá hrana kresby, kterou kóta měří. Měřítko a ověření řeší scale.ts.
import { cross, dot, sub, type Vec2 } from '../geometry/vec.ts';
import { itemBox, rectCenter } from './bbox.ts';
import { dimLineOf, marksOn, segmentsOf, type DimAxis, type RefSeg } from './dim-marks.ts';
import { parseDimNumber, type RefDimKind } from './dim-number.ts';
import { layerRole } from './layers.ts';
import type { RefItem, RefSheet } from './types.ts';

/** outside = text mimo značky (vzata nejbližší dvojice), noMarks = bez značek (délka čáry). */
export type RefDimFlag = 'outside' | 'noMarks' | 'noLine';

export interface RefDimRaw {
  readonly value: number;
  readonly kind: RefDimKind;
  readonly text: Extract<RefItem, { kind: 'text' }>;
  /** Střed textu v mm papíru. */
  readonly at: Vec2;
  /** Id kótovací čáry; null u poloměru a průměru nebo bez čáry. */
  readonly line: number | null;
  /** Vzdálenost značek v mm papíru; null = neměří se (poloměr, bez čáry). */
  readonly measured: number | null;
  /** Sousední úseky (text malé kóty bývá posunutý za značku); ověření je zkusí, když hlavní nesouhlasí. */
  readonly alt?: readonly number[];
  readonly flags: readonly RefDimFlag[];
  /** Hrana kresby se stejnými konci (id položky a délka v mm papíru). */
  readonly edge?: { readonly item: number; readonly length: number };
}

/** Hrana se hledá do 40 mm papíru od kótovací čáry; konce do 0,3 mm. */
const EDGE_REACH = 40;
const EDGE_TOL = 0.3;

/** Úseky mezi značkami, které text přesahuje nebo k nim má do 1 h (kromě hlavního). */
function nearSpans(marks: readonly number[], tc: number, reach: number, lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < marks.length; i++) {
    const [a, b] = [marks[i - 1] as number, marks[i] as number];
    if (a === lo && b === hi) continue;
    if (Math.max(a - tc, tc - b, 0) <= reach) out.push(b - a);
  }
  return out;
}

/** Dvojice značek kolem textu; jinak nejbližší dvojice po straně; jinak konce čáry. */
function bracket(marks: readonly number[], tc: number, len: number) {
  const lo = marks.filter((m) => m <= tc).pop();
  const hi = marks.find((m) => m > tc);
  if (lo !== undefined && hi !== undefined) return { lo, hi, flags: [] as RefDimFlag[] };
  if (marks.length >= 2) {
    const [x, y] =
      lo === undefined ? [marks[0], marks[1]] : [marks[marks.length - 2], marks[marks.length - 1]];
    return { lo: x as number, hi: y as number, flags: ['outside'] as RefDimFlag[] };
  }
  return { lo: 0, hi: len, flags: ['noMarks'] as RefDimFlag[] };
}

/** Hrana kresby rovnoběžná s kótou, jejíž konce padnou na značky. */
function edgeOf(ax: DimAxis, lo: number, hi: number, segs: readonly RefSeg[]) {
  let best: { item: number; length: number } | undefined;
  let bestOff = EDGE_REACH;
  for (const s of segs) {
    if (s.item === ax.seg.item || layerRole(s.item.layer) === 'dimension') continue;
    const [ta, tb] = [dot(sub(s.a, ax.o), ax.u), dot(sub(s.b, ax.o), ax.u)].sort((a, b) => a - b);
    if (Math.abs((ta as number) - lo) > EDGE_TOL || Math.abs((tb as number) - hi) > EDGE_TOL) continue;
    const off = Math.max(Math.abs(cross(ax.u, sub(s.a, ax.o))), Math.abs(cross(ax.u, sub(s.b, ax.o))));
    if (off < bestOff)
      [best, bestOff] = [{ item: s.item.id, length: Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) }, off];
  }
  return best;
}

/** Kóty listu (nebo vybraných položek): texty s číslem kóty a jejich změřená délka. */
export function findDims(sheet: RefSheet, items: readonly RefItem[] = sheet.items): RefDimRaw[] {
  const segs = segmentsOf(sheet.items);
  const symbols = sheet.items.filter((i) => i.kind === 'fill' || i.kind === 'circle');
  const out: RefDimRaw[] = [];
  for (const t of items) {
    if (t.kind !== 'text') continue;
    const num = parseDimNumber(t.str);
    if (!num) continue;
    const at = rectCenter(itemBox(t));
    const base = { value: num.value, kind: num.kind, text: t, at };
    const ax = num.kind === 'linear' ? dimLineOf(t, segs) : null;
    if (!ax) {
      out.push({ ...base, line: null, measured: null, flags: num.kind === 'linear' ? ['noLine'] : [] });
      continue;
    }
    const marks = marksOn(ax, segs, symbols, t.height);
    const tc = dot(sub(at, ax.o), ax.u);
    const b = bracket(marks, tc, ax.len);
    const alt = b.flags.includes('noMarks')
      ? []
      : nearSpans(marks, tc, t.textWidth / 2 + t.height, b.lo, b.hi);
    const edge = b.flags.length ? undefined : edgeOf(ax, b.lo, b.hi, segs);
    const extra = { ...(alt.length ? { alt } : {}), ...(edge ? { edge } : {}) };
    out.push({ ...base, line: ax.seg.item.id, measured: b.hi - b.lo, flags: b.flags, ...extra });
  }
  return out;
}
