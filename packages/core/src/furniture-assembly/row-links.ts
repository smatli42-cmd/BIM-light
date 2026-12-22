// Jak na sebe řady sestavy navazují (navrh-nozky S7, S8, S12): vnitřní roh do L (řady hledí do společného
// kouta), řada opřená koncem o jinou (poloostrov, skříňka na čele ostrůvku) a řady zády k sobě (ostrůvek).
// Vazba se pozná z obdélníků řad; malé mezery (zaslepený kout, výplň, prostor pro instalace) se doplní.
import { across, opposite, reach, sideOf, turnBy, withReach, type Rect, type Side } from './row-sides.ts';

export interface LinkRow {
  readonly turn: Side;
  readonly rect: Rect;
}

/** Mezera v koutě, kterou sokl překlene (zaslepený roh bez skříňky). */
const CORNER_GAP = 200;
/** Mezera mezi koncem řady a řadou, o kterou se opírá. */
const BUTT_GAP = 100;
/** Mezera mezi zády dvou řad ostrůvku (instalace). */
const BACK_GAP = 300;
const TOL = 50;

export type RowEnd = 'left' | 'right';

/** Konec `end` řady `i` je ve vnitřním rohu s řadou `j`. */
export interface CornerLink {
  readonly i: number;
  readonly end: RowEnd;
  readonly j: number;
}

export interface RowLinks {
  readonly corners: readonly CornerLink[];
  /** Dvojice řad, které se dotýkají (roh, opření, záda k sobě). */
  readonly touching: readonly (readonly [number, number])[];
  /** Řady, které mají za zády jinou řadu. */
  readonly backed: ReadonlySet<number>;
  /** Obdélníky řad po doplnění mezer. */
  readonly rects: readonly Rect[];
}

/** Mezera v rohu na konci `d` řady `p` s kolmou řadou `q`; null = vnitřní roh to není. */
export function cornerGap(p: LinkRow, q: LinkRow, d: Side): number | null {
  if (q.turn !== opposite(d)) return null;
  const [f, b] = [p.turn, opposite(p.turn)];
  const end = reach(p.rect, d);
  const near = -reach(q.rect, opposite(d));
  const tip = reach(q.rect, b);
  const ok =
    end >= near - CORNER_GAP &&
    end <= reach(q.rect, d) + TOL &&
    tip >= -reach(p.rect, f) - CORNER_GAP &&
    tip <= reach(p.rect, b) + TOL &&
    reach(q.rect, f) > reach(p.rect, f) + 2 * TOL;
  return ok ? Math.abs(near - end) : null;
}

/** Řada `p` na konci `d` dotažená do rohu: až k zádům kolmé řady. */
export const intoCorner = (p: LinkRow, q: LinkRow, d: Side): Rect =>
  withReach(p.rect, d, Math.max(reach(p.rect, d), reach(q.rect, d)));

/** Kolmá řada `q` dotažená k líci řady `p`. */
export const toFront = (p: LinkRow, q: LinkRow): Rect => {
  const b = opposite(p.turn);
  return withReach(q.rect, b, Math.max(reach(q.rect, b), -reach(p.rect, p.turn)));
};

/** Mezera mezi koncem `d` řady `p` a řadou `q`, o kterou se opírá; null = neopírá. */
function buttGap(p: LinkRow, q: LinkRow, d: Side): number | null {
  const [a0, a1] = across(p.rect, d);
  const [b0, b1] = across(q.rect, d);
  const mid = (a0 + a1) / 2;
  const gap = -reach(q.rect, opposite(d)) - reach(p.rect, d);
  return mid > b0 && mid < b1 && gap >= -TOL && gap <= BUTT_GAP ? gap : null;
}

/** Mezera mezi zády řad `p` a `q` stojících zády k sobě; null = nestojí. */
function backGap(p: LinkRow, q: LinkRow): number | null {
  if (q.turn !== opposite(p.turn)) return null;
  const [a0, a1] = across(p.rect, p.turn);
  const [b0, b1] = across(q.rect, p.turn);
  const gap = -reach(q.rect, p.turn) - reach(p.rect, opposite(p.turn));
  return Math.min(a1, b1) - Math.max(a0, b0) > TOL && gap >= -TOL && gap <= BACK_GAP ? gap : null;
}

/** Vazby mezi řadami a obdélníky s doplněnými mezerami. */
export function linkRows(rows: readonly LinkRow[]): RowLinks {
  const rects = rows.map((r) => r.rect);
  const corners: CornerLink[] = [];
  const touching: [number, number][] = [];
  const backed = new Set<number>();
  const grow = (i: number, s: Side, v: number) => {
    const r = rects[i] as Rect;
    if (v > reach(r, s)) rects[i] = withReach(r, s, v);
  };
  rows.forEach((p, i) => {
    for (const end of ['left', 'right'] as const) {
      const d = sideOf(p.turn, end);
      const hits = rows.flatMap((q, j) => {
        const gap = j === i ? null : cornerGap(p, q, d);
        return gap === null ? [] : [{ q, j, gap }];
      });
      const hit = hits.sort((a, b) => a.gap - b.gap)[0];
      if (hit) {
        corners.push({ i, end, j: hit.j });
        touching.push([i, hit.j]);
        grow(i, d, reach(intoCorner(p, hit.q, d), d));
        grow(hit.j, opposite(p.turn), reach(toFront(p, hit.q), opposite(p.turn)));
        continue;
      }
      rows.forEach((q, j) => {
        const gap = j === i ? null : buttGap(p, q, d);
        if (gap === null) return;
        touching.push([i, j]);
        grow(i, d, reach(p.rect, d) + gap);
      });
    }
    rows.forEach((q, j) => {
      const gap = j === i ? null : backGap(p, q);
      if (gap === null) return;
      backed.add(i);
      touching.push([i, j]);
      grow(i, turnBy(p.turn, 2), reach(p.rect, opposite(p.turn)) + gap / 2);
    });
  });
  // Roh se počítá z konce i ze začátku druhé řady – oba konce ho mají.
  for (const c of [...corners]) {
    const other: RowEnd = c.end === 'right' ? 'left' : 'right';
    if (!corners.some((k) => k.i === c.j && k.end === other)) corners.push({ i: c.j, end: other, j: c.i });
  }
  return { corners, touching, backed, rects };
}
