// Rozhodnutí o hranách při Načíst znovu a při změně čtení (navrh-teren 3.2): druh, konce, odchylka a zapsané výšky se
// přenesou na čáru, která v novém souboru leží na stejném místě.
import type { Breakline, BreakVertex } from '../breakline-types.ts';

/** O kolik se čára mohla posunout, aby byla táž (m). */
const NEAR = 0.5;

const gap = (a: BreakVertex | undefined, b: BreakVertex | undefined) =>
  a && b ? Math.hypot(a.e - b.e, a.n - b.n) : Infinity;

interface Match {
  readonly turned: boolean;
  /** Součet vzdáleností konců (m). */
  readonly far: number;
}

/** Je to táž čára, jak je otočená a jak daleko; null = není. */
function match(l: Breakline, old: Breakline): Match | null {
  const [a, b] = [l.vertices[0], l.vertices.at(-1)];
  const [c, d] = [old.vertices[0], old.vertices.at(-1)];
  const middle = l.vertices[l.vertices.length >> 1];
  if (!old.vertices.some((v, i) => i > 0 && toSegment(middle, old.vertices[i - 1], v) < NEAR)) return null;
  if (gap(a, c) < NEAR && gap(b, d) < NEAR) return { turned: false, far: gap(a, c) + gap(b, d) };
  return gap(a, d) < NEAR && gap(b, c) < NEAR ? { turned: true, far: gap(a, d) + gap(b, c) } : null;
}

function toSegment(p: BreakVertex | undefined, a: BreakVertex | undefined, b: BreakVertex): number {
  if (!p || !a) return Infinity;
  const [dx, dy] = [b.e - a.e, b.n - a.n];
  const k = Math.min(1, Math.max(0, ((p.e - a.e) * dx + (p.n - a.n) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.e - a.e - dx * k, p.n - a.n - dy * k);
}

/** Jméno od uživatele zůstane, jméno hladiny s číslem dá znovu soubor. */
const named = (l: Breakline, old: Breakline) =>
  old.name === l.name ||
  (old.name.startsWith(`${l.name} `) && /^\d+$/.test(old.name.slice(l.name.length + 1)))
    ? l.name
    : old.name;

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
    id: old.id, kind: old.kind, name: named(l, old), vertices,
    ...(old.foot && { foot: old.foot }),
    ...(old.tolerance !== undefined && { tolerance: old.tolerance }),
    ...(old.height !== undefined && { height: old.height }),
    ...(start && { start }),
    ...(end && { end }),
    ...(side && { lowSide: side }),
  };
} // prettier-ignore

/** Dvojice nová – stará čára, nejbližší první: zídka ze dvou čar má hlavu a patu blíž, než je dovolený posun. */
function pairsOf(fresh: readonly Breakline[], old: readonly Breakline[]): Map<Breakline, readonly [Breakline, Match]> {
  const all = fresh.flatMap((l) =>
    old.flatMap((o) => {
      const m = match(l, o);
      return m ? [{ l, o, m }] : [];
    }),
  );
  all.sort((a, b) => a.m.far - b.m.far);
  const taken = new Set<Breakline>();
  const out = new Map<Breakline, readonly [Breakline, Match]>();
  for (const { l, o, m } of all) {
    if (out.has(l) || taken.has(o)) continue;
    taken.add(o);
    out.set(l, [o, m]);
  }
  return out;
} // prettier-ignore

/** Nové čáry se starými rozhodnutími; pata zídky ze dvou čar se vezme z nového souboru, je-li v něm. */
export function carryEdges(fresh: readonly Breakline[], old: readonly Breakline[]): Breakline[] {
  if (!old.length) return [...fresh];
  const pairs = pairsOf(fresh, old);
  const feet = new Set<Breakline>();
  const out = fresh.map((l) => {
    const pair = pairs.get(l);
    if (!pair) return l;
    const [o, how] = pair;
    const next = carried(l, o, how.turned);
    if (!o.foot) return next;
    const lower = { ...o, vertices: o.foot };
    const near = fresh
      .filter((f) => f !== l && !pairs.has(f) && !feet.has(f))
      .flatMap((f) => {
        const m = match(f, lower);
        return m ? [{ f, far: m.far }] : [];
      })
      .sort((a, b) => a.far - b.far)[0];
    if (!near) return next;
    feet.add(near.f);
    return { ...next, foot: near.f.vertices };
  });
  return out.filter((_, i) => !feet.has(fresh[i] as Breakline));
}
