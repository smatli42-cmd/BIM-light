// Kusy sestavy ve výkresu kusu jako hrany pro společné řady kót (assembly-dims.ts): skříně, které jsou v pohledu vidět,
// a desky a společné díly, které jen doplní konce řad.
import { cabinetHeights } from '../furniture-assembly/members.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { furnitureSpans } from '../piece-drawing/spans.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { drawnSolids } from './drawn-solids.ts';
import type { ChainSide, SheetRect } from './section-chains.ts';
import { onSheet } from './section-place.ts';
import { boardRects, cabinetFacing, rectAround, type BoardRect } from './section-rects.ts';
import { edges, type Stretch } from './shared-rows.ts';
import type { BoardOrientation, Cabinet } from './types.ts';

export interface AssemblyPiece {
  readonly id: Id;
  readonly side: ChainSide;
  readonly box: SheetRect;
  /** Horní skříňka: začíná až nad nejnižší skříní; její vodorovné řady jsou nahoře. */
  readonly upper: boolean;
  /** Hrany dílců, které řadu dělí tloušťkou: po výkrese a svisle. */
  readonly across: Stretch;
  readonly up: Stretch;
  /** Dělení čel po výšce (zásuvky nad sebou). */
  readonly fronts: readonly Stretch[];
}

export interface AssemblyPieces {
  readonly pieces: readonly AssemblyPiece[];
  /** Pracovní desky a společné díly (sokl, krycí deska…): vodorovně podle řady, svisle všechny. */
  readonly loose: readonly { readonly id: Id; readonly box: SheetRect; readonly upper: boolean }[];
}

/** Skříň celá schovaná za jinou, bližší (v boku linky další skříňky řady) kóty nemá – není vidět. */
function behindOther(rects: ReadonlyMap<Id, SheetRect & { near: number; far: number }>, id: Id): boolean {
  const r = rects.get(id);
  return (
    !!r &&
    [...rects].some(
      ([other, q]) =>
        other !== id &&
        q.far <= r.near + 1 &&
        q.u0 <= r.u0 + 1 &&
        q.u1 >= r.u1 - 1 &&
        q.z0 <= r.z0 + 1 &&
        q.z1 >= r.z1 - 1,
    )
  );
}

/** Dílce, které se do řady nepočítají: vnitřek zásuvky a sokl zapuštěný za čelem patří do výkresu skříně. */
const INNER: ReadonlySet<string> = new Set(['drawerBox', 'plinth']);

/** Hrany dílců stojících k řadě tloušťkou (bok, příčka, dno…) a kraje skříně. */
function thick(boards: readonly BoardRect[], o: BoardOrientation, ends: number[], axis: 'u' | 'z'): number[] {
  const own = boards.filter(({ board: b }) => b?.orientation === o && !INNER.has(b.role));
  return edges([...ends, ...own.flatMap(({ r }) => (axis === 'u' ? [r.u0, r.u1] : [r.z0, r.z1]))]);
}

/** Čela nad sebou po výšce; čela vedle sebe s jiným dělením jsou další sloupec. Jedno čelo přes celou výšku se nekótuje. */
function frontStacks(id: Id, view: string, boards: readonly BoardRect[]): Stretch[] {
  const spans = boards
    .filter(({ board: b }) => b?.role === 'door' || b?.role === 'drawerFront')
    .map(({ r }): [number, number] => [Math.round(r.z0), Math.round(r.z1)])
    .sort((p, q) => p[0] - q[0] || p[1] - q[1])
    .filter((p, i, all) => all.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i);
  const stacks: [number, number][][] = [];
  for (const s of spans) {
    const free = stacks.find((x) => (x.at(-1)?.[1] ?? 0) <= s[0]);
    if (free) free.push(s);
    else stacks.push([s]);
  }
  return stacks
    .filter((x) => x.length > 1)
    .map((only) => ({
      ...{ id, only, stops: only.flat() },
      keyOf: (i) => `${view}:linka-čela-v/${spans.indexOf(only[i] as [number, number])}`,
    }));
}

/** Kusy sestavy, které pohled `s` ukazuje. */
export function assemblyPieces(
  m: Model,
  s: Section,
  f: SectionFrame,
  cabinets: readonly Cabinet[],
): AssemblyPieces {
  const view = s.piece?.side ?? '';
  const seen = cabinets.flatMap((c) => {
    const facing = cabinetFacing(m, c, f);
    const got = facing && boardRects(m, c, f);
    return got ? [{ c, ...facing, ...got }] : [];
  });
  const own = seen.filter(({ c }) => !c.shared);
  const base = own.length ? own : seen;
  const heights = new Map(base.map(({ c }) => [c.id, cabinetHeights(m, c)]));
  const lowest = Math.min(...[...heights.values()].map((h) => h.z1));
  const isUpper = (id: Id) => (heights.get(id)?.z0 ?? 0) >= lowest - 1;
  const rects = new Map(
    base.map(({ c }) => {
      const rs = drawnSolids(m, c, f).map((x) => onSheet(f, x));
      const [near, far] = [Math.min(...rs.map((r) => r.near)), Math.max(...rs.map((r) => r.far))];
      return [c.id, { ...rectAround(rs), near, far }] as const;
    }),
  );
  const pieces = base
    .filter(({ c }) => !behindOther(rects, c.id))
    .map(({ c, side, along, boards, box }): AssemblyPiece => {
      const deep = side === 'shora';
      const [wide, tall]: BoardOrientation[] = [along ? 'side' : 'front', deep ? (along ? 'front' : 'side') : 'flat']; // prettier-ignore
      const chain = (stops: number[], name: string): Stretch => ({
        ...{ id: c.id, stops },
        keyOf: (i) => `${view}:linka-${name}/${i}`,
      });
      return {
        ...{ id: c.id, side, box, upper: isUpper(c.id) },
        across: chain(thick(boards, wide as BoardOrientation, [box.u0, box.u1], 'u'), 'dílce-š'),
        up: chain(thick(boards, tall as BoardOrientation, [box.z0, box.z1], 'z'), 'dílce-v'),
        fronts: side === 'čelo' && view !== 'back' ? frontStacks(c.id, view, boards) : [],
      };
    })
    .sort((p, q) => p.box.u0 - q.box.u0 || p.box.z0 - q.box.z0);
  const hasUpper = pieces.some((p) => p.upper);
  const shared = seen.filter((x) => !base.includes(x));
  return {
    pieces,
    loose: [
      ...shared.map(({ c, box }) => ({ id: c.id, box, upper: hasUpper && c.shared?.row === 'upper' })),
      ...furnitureSpans(m, s)
        .filter((x) => !!m.worktops[x.id])
        .map((x) => ({ id: x.id, box: x.span, upper: false })),
    ],
  };
}
