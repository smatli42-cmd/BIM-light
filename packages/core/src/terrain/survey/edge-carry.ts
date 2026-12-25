// Rozhodnutí o hranách při Načíst znovu a při změně čtení (navrh-teren 3.2): druh, konce, odchylka a zapsané výšky se
// přenesou na čáru, která v novém souboru leží na stejném místě.
import type { Breakline, BreakVertex } from '../breakline-types.ts';

/** O kolik se čára mohla posunout, aby byla táž (m). */
const NEAR = 0.5;

const gap = (a: BreakVertex | undefined, b: BreakVertex | undefined) =>
  a && b ? Math.hypot(a.e - b.e, a.n - b.n) : Infinity;

/** Jak je stará čára otočená proti nové; null = není to táž. */
function match(l: Breakline, old: Breakline): 'same' | 'turned' | null {
  const [a, b] = [l.vertices[0], l.vertices.at(-1)];
  const [c, d] = [old.vertices[0], old.vertices.at(-1)];
  const middle = l.vertices[l.vertices.length >> 1];
  if (!old.vertices.some((v, i) => i > 0 && toSegment(middle, old.vertices[i - 1], v) < NEAR)) return null;
  if (gap(a, c) < NEAR && gap(b, d) < NEAR) return 'same';
  return gap(a, d) < NEAR && gap(b, c) < NEAR ? 'turned' : null;
}

function toSegment(p: BreakVertex | undefined, a: BreakVertex | undefined, b: BreakVertex): number {
  if (!p || !a) return Infinity;
  const [dx, dy] = [b.e - a.e, b.n - a.n];
  const k = Math.min(1, Math.max(0, ((p.e - a.e) * dx + (p.n - a.n) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.e - a.e - dx * k, p.n - a.n - dy * k);
}

const SIDES = { left: 'right', right: 'left' } as const;

function carried(l: Breakline, old: Breakline, turned: boolean): Breakline {
  const manual = old.vertices.filter((v) => v.from === 'manual');
  const vertices = l.vertices.map((v): BreakVertex => {
    const m = manual.find((q) => gap(q, v) < NEAR);
    return m ? { e: v.e, n: v.n, z: m.z as number, from: 'manual', ...(m.low !== undefined && { low: m.low }) } : v;
  });
  const [start, end] = turned ? [old.end, old.start] : [old.start, old.end];
  const side = old.lowSide && (turned ? SIDES[old.lowSide] : old.lowSide);
  return {
    id: old.id, kind: old.kind, name: l.name, vertices,
    ...(old.foot && { foot: old.foot }),
    ...(old.tolerance !== undefined && { tolerance: old.tolerance }),
    ...(old.height !== undefined && { height: old.height }),
    ...(start && { start }),
    ...(end && { end }),
    ...(side && { lowSide: side }),
  };
} // prettier-ignore

/** Nové čáry se starými rozhodnutími; pata zídky ze dvou čar se vezme z nového souboru, je-li v něm. */
export function carryEdges(fresh: readonly Breakline[], old: readonly Breakline[]): Breakline[] {
  if (!old.length) return [...fresh];
  const feet = new Set<Breakline>();
  const free = new Set(old);
  const out = fresh.map((l) => {
    for (const o of free) {
      const how = match(l, o);
      if (!how) continue;
      free.delete(o);
      const foot = o.foot && fresh.find((f) => f !== l && match(f, { ...o, vertices: o.foot ?? [] }));
      if (foot) feet.add(foot);
      const next = carried(l, o, how === 'turned');
      return foot ? { ...next, foot: foot.vertices } : next;
    }
    return l;
  });
  return out.filter((_, i) => !feet.has(fresh[i] as Breakline));
}
