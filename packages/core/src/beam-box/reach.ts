// Kam kaslík po délce sahá do stran (navrh-podkrovi-detaily.md 2): každý trám ho rozšíří jen tam, kde leží. Malý rozdíl a krátké
// zúžení se nedělá, vznikl by zub navíc.
import type { Id } from '../ids/index.ts';
import type { BoxHull } from './hull.ts';
import type { BoxPartLength } from './parts.ts';
import type { BoxSide } from './sides.ts';
import type { BoxSolved, BoxSpan } from './solve.ts';

/** Úsek se stejným dosahem od osy na jednu stranu (kladný ven). */
export interface Run {
  readonly s0: number;
  readonly s1: number;
  readonly by: number;
}
export type BoxReach = Readonly<Record<'left' | 'right', readonly Run[]>>;

/** Menší rozdíl šířky a kratší zúžení kaslík nedělá (mm). */
export const LEAST = { step: 20, length: 300 } as const;
const FAR = 1e7;
export const OUT = { left: -1, right: 1 } as const;
export const SIDES = ['left', 'right'] as const;

/** Stejný dosah po celé délce. */
export const evenReach = ([x0, x1]: readonly [number, number]): BoxReach => ({
  left: [{ s0: -FAR, s1: FAR, by: -x0 }],
  right: [{ s0: -FAR, s1: FAR, by: x1 }],
});

/** Úsek mezi konci trámů: které v něm leží a kam s obložením sahají; null = mezera mezi trámy. */
export interface BeamCell {
  readonly s0: number;
  readonly s1: number;
  readonly beamIds: readonly Id[];
  readonly by: { readonly left: number; readonly right: number } | null;
}

/** Úseky podle trámů: `wrap` mezera s obložením do stran, `over` před koncem trámu. */
export function beamCells(
  h: BoxHull,
  wrap: Readonly<Record<'left' | 'right', number>>,
  over: number,
): BeamCell[] {
  const cuts = [...new Set(h.parts.flatMap((p) => [p.s0 - over, p.s1 + over]))].sort((a, b) => a - b);
  return cuts.slice(1).map((s1, i) => {
    const s0 = cuts[i] as number;
    const here = h.parts.filter((p) => p.s0 - over < s1 - 0.01 && p.s1 + over > s0 + 0.01);
    const by = {
      left: Math.max(...here.map((p) => -p.x0)) + wrap.left,
      right: Math.max(...here.map((p) => p.x1)) + wrap.right,
    };
    return { s0, s1, beamIds: here.map((p) => p.beamId), by: here.length ? by : null };
  });
}

/** Dosah podle trámů po celé délce. */
export function beamReach(cells: readonly BeamCell[]): BoxReach {
  // Mezera mezi dvěma trámy za sebou: celá jako užší z nich (trámy mohou být přesazené do strany).
  const beside = (i: number) =>
    [cells.slice(0, i).reverse(), cells.slice(i)]
      .flatMap((l) => l.find((x) => x.by)?.by ?? [])
      .sort((a, b) => a.left + a.right - b.left - b.right)[0];
  const side = (k: 'left' | 'right'): Run[] =>
    cells.map((c, i) => ({
      s0: i ? c.s0 : -FAR,
      s1: i === cells.length - 1 ? FAR : c.s1,
      by: (c.by ?? beside(i))?.[k] ?? 0,
    }));
  return { left: side('left'), right: side('right') };
}

const joined = (runs: readonly Run[]): Run[] =>
  runs.reduce<Run[]>((out, r) => {
    const last = out.at(-1);
    if (last && Math.abs(last.by - r.by) < 0.05)
      out[out.length - 1] = { ...last, s1: r.s1, by: Math.max(last.by, r.by) };
    else out.push(r);
    return out;
  }, []);

/** Bez malých rozdílů a krátkých zúžení v části, kde kaslík opravdu je; širší místo se nikdy neužší. */
function settledRuns(runs: readonly Run[], s0: number, s1: number): Run[] {
  let list = joined(
    runs.flatMap((r) => {
      const [a, b] = [Math.max(r.s0, s0), Math.min(r.s1, s1)];
      return b - a > 0.05 ? [{ ...r, s0: a, s1: b }] : [];
    }),
  );
  for (;;) {
    const weak = list.flatMap((r, i) => {
      const wider = [list[i - 1], list[i + 1]].flatMap((n) => (n && n.by > r.by ? [n.by] : []));
      const by = Math.min(...wider);
      const length = r.s1 - r.s0;
      return wider.length && (by - r.by < LEAST.step || length < LEAST.length) ? [{ i, by, length }] : [];
    });
    const [first] = weak.sort((a, b) => a.length - b.length);
    if (!first) return list;
    list = joined(list.map((r, i) => (i === first.i ? { ...r, by: first.by } : r)));
  }
}

export const settledReach = (r: BoxReach, s0: number, s1: number): BoxReach => ({
  left: settledRuns(r.left, s0, s1),
  right: settledRuns(r.right, s0, s1),
});

/** Dosah jen v části, kde kaslík je. */
export function clippedReach(r: BoxReach, s0: number, s1: number): BoxReach {
  const side = (k: 'left' | 'right') => {
    const last = r[k].length - 1;
    return r[k].flatMap((q, i) => {
      const [a, b] = [i ? Math.max(q.s0, s0) : s0, i < last ? Math.min(q.s1, s1) : s1];
      return b - a > 0.05 ? [{ ...q, s0: a, s1: b }] : [];
    });
  };
  return { left: side('left'), right: side('right') };
}

/** Hrana kaslíku (napříč osou) v místě `s`. */
export function edgeAt(r: BoxReach, k: 'left' | 'right', s: number): number {
  const run = r[k].find((q) => s <= q.s1) ?? r[k].at(-1);
  return OUT[k] * (run?.by ?? 0);
}

/** Místa, kde se dosah mění. */
export const reachCuts = (r: BoxReach): number[] =>
  SIDES.flatMap((k) => r[k].slice(1).map((q) => q.s0)).sort((a, b) => a - b);

/** Šířky po délce bez opakování, od nejmenší (mm na desetiny). */
export function reachWidths(
  b: Pick<BoxSolved, 'spans' | 'reach'>,
  parts: readonly BoxPartLength[] = [],
): number[] {
  const steps = boxSteps(b);
  // Ručně zadaná šířka platí tak, jak ji uživatel napsal.
  const given = (s: number) =>
    parts.find((p) => p.manual && p.spans.some(([s0, s1]) => s > s0 && s < s1))?.width;
  const counted = (k: 'left' | 'right') => {
    const own = b.reach[k].filter((q) => given((q.s0 + q.s1) / 2) === undefined);
    return own.length ? own : b.reach[k];
  };
  // Strana, na které se hrana po délce nemění (dno navazuje na šikminu, u zdi), šířku nedělí.
  const own = (k: 'left' | 'right'): readonly Run[] =>
    steps.some((t) => t.side === k)
      ? b.reach[k]
      : [{ s0: -FAR, s1: FAR, by: Math.max(...counted(k).map((q) => q.by)) }];
  const r: BoxReach = { left: own('left'), right: own('right') };
  const starts = [...new Set(SIDES.flatMap((k) => b.reach[k].map((q) => q.s0)))];
  const all = starts.map(
    (s) => given(s + 0.02) ?? edgeAt(r, 'right', s + 0.02) - edgeAt(r, 'left', s + 0.02),
  );
  return [...new Set(all.map((w) => Math.round(w * 10) / 10))].sort((a, b) => a - b);
}

/** Strana posunutá na hranu `x`; u šikminy s ní jde i výška čela. Dno navazující na šikminu se neposouvá. */
export function movedSide(e: BoxSide, dx: number, out: 1 | -1): BoxSide {
  if (Math.abs(dx) < 0.05 || e.join === 'wall' || (e.join === 'slope' && !e.face)) return e;
  return { ...e, x: e.x + dx, top: e.top + (e.rise ?? 0) * out * dx };
}

/** Místo, kde se kaslík na jedné straně rozšíří. */
export interface BoxStep {
  readonly side: 'left' | 'right';
  readonly s: number;
  /** Na kterou stranu po délce je širší část. */
  readonly way: 1 | -1;
  readonly narrow: BoxSide;
  readonly wide: BoxSide;
}

export function boxSteps(b: Pick<BoxSolved, 'spans' | 'reach'>): BoxStep[] {
  return SIDES.flatMap((side) =>
    b.reach[side].slice(1).flatMap(({ s0: s }): BoxStep[] => {
      const before = b.spans.find((p) => Math.abs(p.s1 - s) < 0.1)?.[side];
      const after = b.spans.find((p) => Math.abs(p.s0 - s) < 0.1)?.[side];
      if (!before || !after || Math.abs(before.x - after.x) < 0.05) return [];
      const grows = OUT[side] * (after.x - before.x) > 0;
      const [narrow, wide] = grows ? [before, after] : [after, before];
      return narrow.join === 'wall' ? [] : [{ side, s, way: grows ? 1 : -1, narrow, wide }];
    }),
  );
}

const beneath = (wide: BoxSide) =>
  wide.join === 'slope' && !wide.face && wide.surface ? { beneath: wide.surface } : {};

/** Úsek vrstvy po délce: strany jejího vnějšího a vnitřního líce. */
export interface LayerSpan {
  readonly s0: number;
  readonly s1: number;
  readonly outer: BoxSpan;
  readonly inner: BoxSpan;
}

/**
 * Úseky vrstvy mezi hloubkami `d0` a `d1` od viditelného líce. V místě rozšíření jde líc v hloubce `d` o `d` dál do širší části,
 * takže mezi oběma líci vyjde příčné čelo samo a na boky i dno navazuje stejně jako v rohu.
 */
export function layerSpans(b: Pick<BoxSolved, 'spans' | 'reach'>, d0: number, d1: number): LayerSpan[] {
  const steps = boxSteps(b).filter((t) => t.narrow.face);
  const [first, last] = [b.spans[0], b.spans.at(-1)];
  if (!steps.length || !first || !last)
    return b.spans.map((p) => ({ s0: p.s0, s1: p.s1, outer: p, inner: p }));
  const cuts = [
    ...b.spans.flatMap((p) => [p.s0, p.s1]),
    ...steps.flatMap((t) => [t.s + t.way * d0, t.s + t.way * d1]),
  ]
    .filter((s) => s >= first.s0 && s <= last.s1)
    .sort((x, y) => x - y);
  const at = (s: number, d: number): BoxSpan | null => {
    const own = b.spans.find((p) => s >= p.s0 && s <= p.s1);
    if (!own) return null;
    const side = (k: 'left' | 'right'): BoxSide => {
      const t = steps.find((x) => x.side === k && (s - x.s) * x.way > 0 && (s - x.s) * x.way < d);
      if (!t) return own[k];
      // Podhled nad čelem dojde až k hraně širší části.
      return t.wide.join === 'open' ? t.narrow : { ...t.narrow, edge: t.wide.x, ...beneath(t.wide) };
    };
    return { s0: own.s0, s1: own.s1, left: side('left'), right: side('right') };
  };
  return cuts.slice(1).flatMap((s1, i): LayerSpan[] => {
    const s0 = cuts[i] as number;
    const mid = (s0 + s1) / 2;
    const [outer, inner] = [at(mid, d0), at(mid, d1)];
    return s1 - s0 > 0.01 && outer && inner ? [{ s0, s1, outer, inner }] : [];
  });
}
