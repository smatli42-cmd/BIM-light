// Mez složitosti kresby SVG (atyp A6): soubor do 1 MB umí mít tolik křížení a překryvů, že by jejich výpočet zastavil
// program na minuty. Práce se proto sečte předem a příliš složitý soubor se odmítne.
import type { Vec2 } from '../geometry/index.ts';
import { refuse } from './types.ts';

type Ring = readonly Vec2[];
/** Nejvíc dvojic úseček k porovnání, křížení čar a bodů prošlých při výpočtu ploch. */
export const MAX_TESTS = 40_000_000;
export const MAX_CROSSINGS = 60_000;
export const MAX_WORK = 400_000;

const tooComplex = () =>
  refuse('SVG je příliš složité (moc překrytých nebo křížených tvarů). Zjednodušte ho.');

/** Úsečka seřazená zleva doprava: x0, x1, y dole a nahoře, koncové body. */
type Edge = readonly [number, number, number, number, Vec2, Vec2];

const side = (a: Vec2, b: Vec2, p: Vec2) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
const crosses = (a: Edge, b: Edge) =>
  side(a[4], a[5], b[4]) * side(a[4], a[5], b[5]) <= 0 &&
  side(b[4], b[5], a[4]) * side(b[4], b[5], a[5]) <= 0;

export interface Budget {
  /** Započítá křížení čar mezi obrysy a vrátí jejich počet. */
  readonly cross: (rings: readonly Ring[]) => number;
  readonly work: (points: number) => void;
}

export function budget(): Budget {
  let [tests, hits, work] = [0, 0, 0];
  const cross = (rings: readonly Ring[]) => {
    const before = hits;
    const edges = rings
      .flatMap((r) =>
        r.map((a, i): Edge => {
          const b = r[(i + 1) % r.length] as Vec2;
          return [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y), a, b];
        }),
      )
      .sort((a, b) => a[0] - b[0]);
    let open: Edge[] = [];
    for (const e of edges) {
      if ((tests += open.length) > MAX_TESTS) tooComplex();
      open = open.filter((o) => {
        if (o[1] < e[0]) return false;
        // Sousední úsečky mají společný bod, to křížení není.
        const linked = o[5] === e[4] || o[4] === e[5];
        if (!linked && o[2] <= e[3] && e[2] <= o[3] && crosses(o, e)) hits++;
        return true;
      });
      if (hits > MAX_CROSSINGS) tooComplex();
      open.push(e);
    }
    return hits - before;
  };
  return {
    cross,
    work: (points) => {
      if ((work += points) > MAX_WORK) tooComplex();
    },
  };
}
