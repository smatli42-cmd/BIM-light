// Průchod domem s podkrovím (zadání ukázky 2026-12-22, část 3): kruh 800 mm (o 10 mm míň, ať mřížka po 25 mm
// trefí i střed dveří se světlou šířkou právě 800) projde z haly do každé místnosti a postaví se před sanitu, linku, skříně, stoly, postele i oba konce schodiště.
import { describe, expect, it } from 'vitest';
import { LOFT, STAIR } from './loft-house-plan.ts';
import { pieces, storeyNamed, type Piece } from './loft-house-test-kit.ts';
import { distance, reach } from './loft-house-test-walk.ts';

const CLEAR = 790;
const ground = reach(storeyNamed('1.NP'), { x: 7300, y: 5300 }, CLEAR);
const attic = reach(storeyNamed(LOFT), { x: 7800, y: 5300 }, CLEAR);
const near = (from: typeof ground, x: number, y: number) =>
  from.some((p) => Math.hypot(p.x - x, p.y - y) <= 100);

/** Před čelem kusu se dá stát: střed kruhu je proti čelu (ne šikmo za rohem), nejdál 150 mm od dotyku. */
function served(p: Piece, from: typeof ground): boolean {
  // K posteli se chodí z boku.
  if (p.name === 'Postel') return from.some((c) => distance(c, p.ring) <= CLEAR / 2 + 150);
  const front = Math.max(...p.ring.map((q) => q.x * p.front.x + q.y * p.front.y));
  const side = (q: { x: number; y: number }) => q.x * p.front.y - q.y * p.front.x;
  const [lo, hi] = [Math.min(...p.ring.map(side)), Math.max(...p.ring.map(side))];
  return from.some(
    (c) =>
      side(c) >= lo &&
      side(c) <= hi &&
      c.x * p.front.x + c.y * p.front.y >= front + CLEAR / 2 - 10 &&
      distance(c, p.ring) <= CLEAR / 2 + 150,
  );
}

describe('ukázka dum-podkrovi / průchod 800 mm', () => {
  it('z haly se projde do všech místností obou podlaží', () => {
    const rooms = [
      ...[[9000, 6750], [2000, 5700], [1300, 3500], [4300, 900], [8000, 1500], [8950, 3900], [9150, 5150]].map(
        ([x, y]) => [ground, x, y] as const,
      ),
      ...[[1500, 2300], [5700, 2300], [9400, 2300], [2000, 5700], [9550, 5700]].map(
        ([x, y]) => [attic, x, y] as const,
      ),
    ]; // prettier-ignore
    const closed = rooms.filter(([from, x, y]) => !near(from, x as number, y as number));
    expect(closed.map(([, x, y]) => [x, y])).toEqual([]);
  });

  it('schodiště má volný nástup i výstup', () => {
    expect(near(ground, STAIR.start + 450, (STAIR.outer + 7900) / 2)).toBe(true);
    expect(near(attic, STAIR.start + 450, (STAIR.y0 + STAIR.inner) / 2)).toBe(true);
  });

  it('před sanitou, linkou, skříněmi a nábytkem je manipulační místo', () => {
    // Výjimky: televize na stolku, noční stolky u postele, stůl ze stran, spotřebiče a horní skříňky v lince, roh linky.
    const skip =
      /^(Televize|Noční stolek|Stůl|Digestoř|Umyvadlová mísa|Dřez|Varná|Trouba|Lednice|Myčka|K5|K10|K11)/;
    const stuck = pieces
      .filter((p) => (p.front.x || p.front.y) && !skip.test(p.name))
      .filter((p) => !served(p, p.storeyId === storeyNamed(LOFT) ? attic : ground));
    expect(stuck.map((p) => p.name)).toEqual([]);
  });
});
