// Části kaslíku po délce (kaslík dvou šířek): části se liší tím, které trámy v nich leží. Na tuhle sadu trámů se váže i ručně
// zadaná šířka, takže s ocelí jde její část dál a oba konce se samotným trámem mají jednu společnou hodnotu.
import type { Id } from '../ids/index.ts';
import { LEAST, type BeamCell, type BoxReach, type Run } from './reach.ts';
import type { BeamBox } from './types.ts';

interface Pair {
  readonly left: number;
  readonly right: number;
}
const total = (p: Pair) => p.left + p.right;
const even = (a: number, b: number) => Math.abs(a - b) < 0.05;
const evenPair = (a: Pair, b: Pair) => even(a.left, b.left) && even(a.right, b.right);

/** Sada trámů bez ohledu na pořadí. */
export const beamsKey = (ids: readonly Id[]): string => [...new Set(ids)].sort().join(' ');

export interface BoxPartLength {
  /** Trámy v nejdelším úseku části; podle nich část pozná příkaz. */
  readonly beamIds: readonly Id[];
  /** Všechny sady trámů, které část tvoří (ocel ze dvou kusů za sebou jich má víc). */
  readonly sets: readonly (readonly Id[])[];
  readonly spans: readonly (readonly [number, number])[];
  readonly length: number;
  /** Šířka části, jestli je zadaná ručně a kolik by měla podle trámů (mm). */
  readonly width: number;
  readonly manual: boolean;
  readonly auto: number;
}

/** Nejmenší úsek se stejnými trámy. */
interface Piece {
  readonly s0: number;
  readonly s1: number;
  readonly ids: readonly Id[];
  /** Dosah podle trámů v úseku a po vynechání malých rozdílů a krátkých zúžení. */
  readonly raw: Pair;
  readonly auto: Pair;
  readonly own: number | undefined;
}
interface Group {
  readonly pieces: readonly Piece[];
  /** Krátké úseky, které k části patří, ale šířku jí neurčují. */
  readonly extra: readonly Piece[];
}

const byAt = (r: BoxReach, k: 'left' | 'right', s: number) =>
  (r[k].find((q) => s <= q.s1) ?? r[k].at(-1))?.by ?? 0;
const pairAt = (r: BoxReach, s: number): Pair => ({ left: byAt(r, 'left', s), right: byAt(r, 'right', s) });
const lengthOf = (list: readonly Piece[]) => list.reduce((a, p) => a + p.s1 - p.s0, 0);
const biggest = (list: readonly Pair[]): Pair => list.reduce((a, p) => (total(p) > total(a) + 0.05 ? p : a));
const ownOf = (g: Group) => g.pieces.find((p) => p.own !== undefined)?.own;
/**
 * Kam část sahá podle svých trámů. Krátký konec s ruční šířkou se bere bez rozšíření po širším sousedovi, ať je souměrný
 * k trámu stejně jako dlouhý.
 */
const byBeams = (g: Group): Pair => {
  const alone = ownOf(g) !== undefined && !g.pieces.some((p) => evenPair(p.raw, p.auto));
  return biggest(g.pieces.map((p) => (alone ? p.raw : p.auto)));
};

/**
 * Patří úsek k předchozí části? Spočítané šířky musí vyjít stejně. Krátké zúžení s ručně zadanou šířkou zůstane samo:
 * pravidla pro malé rozdíly platí jen pro spočítané šířky.
 */
function continues(g: Group, p: Piece): boolean {
  const last = g.pieces.at(-1);
  if (!last || !evenPair(last.auto, p.auto)) return false;
  const diff = total(last.raw) - total(p.raw);
  const narrow = Math.abs(diff) < 0.05 ? null : diff < 0 ? last : p;
  if (narrow?.own !== undefined) return false;
  const was = ownOf(g);
  return was === undefined || p.own === undefined || was === p.own;
}

/** Krátký úsek vedle širšího (ocel vlevo začíná o kousek dřív než vpravo) není vlastní část. */
function withoutShort(groups: readonly Group[]): Group[] {
  let list = [...groups];
  for (;;) {
    const weak = list.flatMap((g, i) => {
      const length = lengthOf(g.pieces);
      if (length >= LEAST.length || ownOf(g) !== undefined) return [];
      const width = total(byBeams(g));
      const [to] = [i - 1, i + 1]
        .filter((k) => list[k] && total(byBeams(list[k])) > width + 0.05)
        .sort((a, b) => total(byBeams(list[a] as Group)) - total(byBeams(list[b] as Group)));
      return to === undefined ? [] : [{ i, to, length }];
    });
    const [first] = weak.sort((a, b) => a.length - b.length);
    if (!first) return list;
    const gone = list[first.i] as Group;
    list = list.flatMap((g, i) => {
      if (i === first.i) return [];
      return i === first.to ? [{ ...g, extra: [...g.extra, ...gone.pieces, ...gone.extra] }] : [g];
    });
  }
}

/** Sady trámů, které šířku části opravdu určují; pohlcené krátké zúžení mezi ně nepatří. */
function setsOf(g: Group): (readonly Id[])[] {
  const named = g.pieces.filter((p) => p.ids.length);
  const own = named.filter((p) => evenPair(p.raw, p.auto));
  const sorted = [...(own.length ? own : named)].sort((a, b) => b.s1 - b.s0 - (a.s1 - a.s0));
  return [...new Map(sorted.map((p) => [beamsKey(p.ids), p.ids])).values()];
}

/** Úseky se stejnou sadou trámů jsou jedna část, i když na sebe nenavazují. */
function sameBeams(groups: readonly Group[]): { groups: Group[]; sets: (readonly Id[])[] }[] {
  const out: { groups: Group[]; sets: (readonly Id[])[] }[] = [];
  for (const g of groups) {
    const sets = setsOf(g);
    if (!sets.length) continue;
    const keys = new Set(sets.map(beamsKey));
    const known = out.filter((p) => p.sets.some((ids) => keys.has(beamsKey(ids))));
    const all = [...known.flatMap((p) => p.sets), ...sets];
    const joined = {
      groups: [...known.flatMap((p) => p.groups), g],
      sets: [...new Map(all.map((ids) => [beamsKey(ids), ids])).values()],
    };
    const [first] = known;
    if (first) out[out.indexOf(first)] = joined;
    else out.push(joined);
    for (const p of known.slice(1)) out.splice(out.indexOf(p), 1);
  }
  return out;
}

export interface PartsInput {
  readonly cells: readonly BeamCell[];
  /** Dosah podle trámů před vynecháním malých rozdílů a po něm. */
  readonly raw: BoxReach;
  readonly auto: BoxReach;
  readonly s0: number;
  readonly s1: number;
  readonly manual: BeamBox['partWidths'];
}

export interface BoxParts {
  readonly parts: readonly BoxPartLength[];
  /** Dosah s ručními šířkami; null = žádná se neuplatní. */
  readonly reach: BoxReach | null;
}

function piecesOf(c: PartsInput): Piece[] {
  const widths = new Map(c.manual?.map((w) => [beamsKey(w.beamIds), w.width]));
  return c.cells.flatMap((cell, i): Piece[] => {
    const s0 = Math.max(i ? cell.s0 : -Infinity, c.s0);
    const s1 = Math.min(i < c.cells.length - 1 ? cell.s1 : Infinity, c.s1);
    if (s1 - s0 < 0.05) return [];
    const mid = (s0 + s1) / 2;
    const own = widths.get(beamsKey(cell.beamIds));
    return [{ s0, s1, ids: cell.beamIds, raw: pairAt(c.raw, mid), auto: pairAt(c.auto, mid), own }];
  });
}

/** Části kaslíku v délce, kde je vidět, a dosah s ručně zadanými šířkami. */
export function boxParts(c: PartsInput): BoxParts {
  const pieces = piecesOf(c);
  const first = pieces.reduce<Group[]>((out, p) => {
    const last = out.at(-1);
    if (last && continues(last, p)) out[out.length - 1] = { ...last, pieces: [...last.pieces, p] };
    else out.push({ pieces: [p], extra: [] });
    return out;
  }, []);
  // Ruční šířka může kaslík o kousek prodloužit (konec v šikmině), krajní části proto platí i dál.
  const reached = (p: Piece) =>
    [p === pieces[0] ? -Infinity : p.s0, p === pieces.at(-1) ? Infinity : p.s1] as const;
  const wide = new Map<Piece, Pair>();
  const parts = sameBeams(withoutShort(first)).map(({ groups, sets }): BoxPartLength => {
    const own = groups.map(ownOf).find((w) => w !== undefined);
    const auto = Math.max(...groups.map((g) => total(byBeams(g))));
    const all = groups.flatMap((g) => [...g.pieces, ...g.extra]);
    if (own !== undefined)
      for (const g of groups) {
        const { left, right } = byBeams(g);
        const more = (own - left - right) / 2;
        for (const p of [...g.pieces, ...g.extra]) wide.set(p, { left: left + more, right: right + more });
      }
    return {
      ...{ beamIds: sets[0] ?? [], sets, auto, manual: own !== undefined, width: own ?? auto },
      ...{ spans: all.map(reached), length: lengthOf(all) },
    };
  });
  if (!wide.size) return { parts, reach: null };
  const side = (k: 'left' | 'right'): Run[] =>
    pieces.map((p) => ({ s0: p.s0, s1: p.s1, by: (wide.get(p) ?? p.auto)[k] }));
  return { parts, reach: { left: side('left'), right: side('right') } };
}
