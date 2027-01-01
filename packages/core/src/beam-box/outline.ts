// Půdorys kaslíku: hrany dna a jeho plocha po úsecích.
import type { Vec2 } from '../geometry/index.ts';
import { atBox } from './hull.ts';
import { boxSteps } from './reach.ts';
import type { BoxSide } from './sides.ts';
import type { BoxSolved } from './solve.ts';

/** Hrany dna: podélné po úsecích, příčné na koncích, kde je čelo, a v místě, kde se šířka mění. U stěny čára není. */
export function boxEdges(b: BoxSolved): Vec2[][] {
  const { frame } = b.hull;
  const out: { s0: number; s1: number; x: number }[] = [];
  for (const side of ['left', 'right'] as const) {
    const drawn = (e: BoxSide) => e.join !== 'wall';
    for (const p of b.spans) {
      const e = p[side];
      if (!drawn(e)) continue;
      const last = out.at(-1);
      if (last && Math.abs(last.s1 - p.s0) < 0.1 && Math.abs(last.x - e.x) < 0.1) last.s1 = p.s1;
      else out.push({ s0: p.s0, s1: p.s1, x: e.x });
    }
  }
  const long = out.map((l) => [atBox(frame, l.s0, l.x), atBox(frame, l.s1, l.x)]);
  const across = (p: (typeof b.spans)[number] | undefined, s: number | undefined): Vec2[][] =>
    p && s !== undefined ? [[atBox(frame, s, p.left.x), atBox(frame, s, p.right.x)]] : [];
  const [first, last] = [b.spans[0], b.spans.at(-1)];
  return [
    ...long,
    ...boxSteps(b).map((t) => [atBox(frame, t.s, t.narrow.x), atBox(frame, t.s, t.wide.x)]),
    ...(b.caps.start ? across(first, first?.s0) : []),
    ...(b.caps.end ? across(last, last?.s1) : []),
  ];
}

/** Půdorys dna po úsecích. */
export const boxOutlines = (b: BoxSolved): Vec2[][] =>
  b.spans.map((p) =>
    [
      [p.s0, p.left.x],
      [p.s0, p.right.x],
      [p.s1, p.right.x],
      [p.s1, p.left.x],
    ].map(([s, x]) => atBox(b.hull.frame, s as number, x as number)),
  );
