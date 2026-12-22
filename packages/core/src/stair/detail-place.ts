// Kde vést detaily nástupu a výstupu schodiště (K5b, navrh-schodiste-2 část 5.1 „detail nástupu a výstupu“;
// Rozhodl Code 150): krátký řez po výstupní čáře přes první tři stupně a 800 mm podlahy před nástupem, resp.
// přes poslední tři stupně a 800 mm podlahy za výstupem; výška oříznutá na skladbu podlahy a tři stupně
// (rozsah řezu). Pohled doleva do poloviny šířky ramene (vidět bok ramene, ne celé schodiště).
import { add, cross, dot, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Section, SectionRange } from '../section/types.ts';
import { stairGeometryOf } from './geometry.ts';
import type { Stair } from './types.ts';

export interface StairDetailLine {
  readonly which: 'start' | 'end';
  readonly points: readonly [Vec2, Vec2];
  /** Bod nástupu / výstupu na výstupní čáře a jeho výška nad ±0 (mm). */
  readonly at: Vec2;
  readonly z: number;
  readonly depth: number;
  readonly range: SectionRange;
}

const FLOOR = 800; // podlaha před nástupem / za výstupem (mm)
const BELOW = 600; // pod úrovní podlahy – skladba a strop (mm)
const ABOVE = 500; // nad třetím stupněm / nad podlahou výstupu (mm)
const STEPS = 3;

/** Čáry detailu nástupu a výstupu, nebo [] (schodiště nejde postavit). */
export function stairDetailLines(model: Model, s: Stair): StairDetailLine[] {
  const g = stairGeometryOf(model, s);
  if (typeof g === 'string') return [];
  const runs = g.layout.runs;
  const first = runs[0];
  const last = runs[runs.length - 1];
  if (!first || !last || first.walk.length < 2 || last.walk.length < 2) return [];
  const h = first.rise;
  const p0 = first.walk[0] as Vec2;
  const d0 = norm(sub(first.walk[1] as Vec2, p0));
  const pn = last.walk[last.walk.length - 1] as Vec2;
  const dn = norm(sub(pn, last.walk[last.walk.length - 2] as Vec2));
  const along = (n: number, b: number) => n * b + 200;
  return [
    {
      which: 'start',
      at: p0,
      z: g.bottom,
      points: [add(p0, mul(d0, -FLOOR)), add(p0, mul(d0, along(STEPS, first.going)))],
      depth: Math.ceil(first.width / 2 + 100),
      range: { bottom: g.bottom - BELOW, top: g.bottom + STEPS * h + ABOVE },
    },
    {
      which: 'end',
      at: pn,
      z: g.top,
      points: [add(pn, mul(dn, -along(STEPS, last.going))), add(pn, mul(dn, FLOOR))],
      depth: Math.ceil(last.width / 2 + 100),
      range: { bottom: g.top - STEPS * h - BELOW, top: g.top + ABOVE },
    },
  ];
}

/** Řez `sec` je detailem místa `l`: vede přes nástup / výstup v šířce ramene a jeho výška je v rozsahu řezu. */
export function stairDetailAt(l: StairDetailLine, sec: Section): boolean {
  const [a, b] = [sec.points[0], sec.points[sec.points.length - 1]];
  if (!a || !b || !sec.range || l.z < sec.range.bottom || l.z > sec.range.top) return false;
  const d = norm(sub(b, a));
  const [along, off] = [dot(sub(l.at, a), d), Math.abs(cross(d, sub(l.at, a)))];
  return off <= l.depth && along >= 0 && along <= dot(sub(b, a), d);
}
