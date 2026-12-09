// Deska ze stěn (D2; Revit „Vybrat stěny“, Archicad obrys podle stěn): stěny se seřadí do smyčky podle
// koncových bodů a každá dá navázanou hranu na vnitřní straně (líc, nebo líc nosného jádra); obrys spočítá
// edge-link.ts (sousední čáry se protnou, oblouková stěna dá oblouk rozložený na body, základ 23).
import { dist, reversePath, tessellate, type Path } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { getWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { signedArea } from './geometry.ts';
import type { SlabEdgeLink } from './types.ts';

/** Kudy vede obrys: vnitřní líc stěny, nebo vnitřní líc nosného jádra (Revit „k jádru“). */
export type WallBoundary = 'face' | 'core';
export const WALL_BOUNDARIES: readonly WallBoundary[] = ['face', 'core'];

interface Leg {
  readonly wall: Wall;
  /** Osa ve směru oběhu smyčky. */
  readonly path: Path;
  readonly reversed: boolean;
}

/** Seřadí stěny do smyčky: další je ta, jejíž konec je nejblíž volnému konci předchozí. */
function orderLoop(walls: readonly Wall[]): Leg[] {
  const rest = [...walls];
  const first = rest.shift() as Wall;
  const legs: Leg[] = [{ wall: first, path: first.path, reversed: false }];
  while (rest.length) {
    const at = (legs[legs.length - 1] as Leg).path.end;
    let best = 0;
    let bestD = Infinity;
    let rev = false;
    rest.forEach((w, i) => {
      const ds = dist(w.path.start, at);
      const de = dist(w.path.end, at);
      if (Math.min(ds, de) < bestD) [best, bestD, rev] = [i, Math.min(ds, de), de < ds];
    });
    const w = rest.splice(best, 1)[0] as Wall;
    legs.push({ wall: w, path: rev ? reversePath(w.path) : w.path, reversed: rev });
  }
  return legs;
}

/**
 * Vazby hran desky na stěny uzavřené smyčky (Revit „Vybrat stěny“): hrana po vnitřní straně každé stěny
 * (líc, nebo hranice nosného jádra), v pořadí proti směru hodin – tak jdou hrany po obrysu desky.
 */
export function loopLinks(model: Model, wallIds: readonly Id[], boundary: WallBoundary): SlabEdgeLink[] {
  if (wallIds.length < 2) throw new Error('Obrys ze stěn potřebuje aspoň 2 stěny');
  const legs = orderLoop(wallIds.map((id) => getWall(model, id)));
  // Smysl oběhu z celých os (u dvou stěn – úsečka a oblouk – nestačí koncové body).
  const ccw = signedArea(legs.flatMap((l) => tessellate(l.path).slice(0, -1))) > 0;
  const links = legs.map((l): SlabEdgeLink => {
    // Uvnitř je vlevo od směru oběhu (proti směru hodin); u obrácené stěny je to její pravá strana.
    const side = (ccw ? 1 : -1) * (l.reversed ? -1 : 1);
    return { wallIds: [l.wall.id], reference: boundary, offset: 0, side: side > 0 ? 1 : -1 };
  });
  return ccw ? links : links.reverse();
}
