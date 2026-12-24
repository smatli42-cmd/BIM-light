// Zacyklení knihovny průniků (docs/revize/2026-12-24-data-ai.md RD-98): tvary jsou kousky střechy, na kterých
// zátěžová zkouška zamrzla (přepnutí povrchových šraf, obrys střechy v řezu). Bez pojistky test nikdy neskončí.
import { describe, expect, it } from 'vitest';
import { polygonsArea, union } from './polygon.ts';
import { guardTree } from './tree-guard.ts';

// prettier-ignore
const ROOF = [
  [[11800, 280.201], [7972.237, 4126.348], [11800, 298.586]],
  [[7800, 4280.201], [8933.539, 3146.662], [8933.539, 3165.046]],
  [[7800, 4280.201], [8933.539, 3165.046], [7800, 4298.586]],
  [[11800, 280.201], [8145.864, 3934.337], [8145.864, 3952.722]],
  [[8145.864, 3934.337], [7972.237, 4126.348], [8145.864, 3952.722]],
  [[7972.237, 4107.964], [11800, 298.586], [7972.237, 4126.348]],
  [[8458.392, 3621.809], [8145.864, 3934.337], [8145.864, 3952.722]],
  [[8458.392, 3621.809], [8145.864, 3952.722], [8458.392, 3640.194]],
  [[8145.864, 3934.337], [11800, 280.201], [11800, 298.586]],
].map((r) => r.map(([x = 0, y = 0]) => ({ x, y })));

/** Strom o `size` položkách, jehož sousedi jdou dokola. */
class Ring {
  readonly size: number;
  constructor(size: number) {
    this.size = size;
  }
  next(i: number) {
    return (i + 1) % this.size;
  }
  prev(i: number) {
    return (i + this.size - 1) % this.size;
  }
}

describe('revize 2026-12-24 RD-98: knihovna průniků se nezacyklí', () => {
  it('RD-98: sjednocení kousků střechy doběhne', () => {
    const area = polygonsArea(union([], ROOF));
    const parts = ROOF.map((outer) => polygonsArea([{ outer, holes: [] }]));
    expect(area).toBeGreaterThan(Math.max(...parts));
    expect(area).toBeLessThan(parts.reduce((s, a) => s + a, 0));
  });

  it('RD-98: pojistka pustí průchod celým stromem oběma směry a zastaví až smyčku', () => {
    class Guarded extends Ring {}
    guardTree(Guarded.prototype);
    guardTree(Guarded.prototype);
    const t = new Guarded(5);
    const walk = (way: 'next' | 'prev', n: number) => {
      let i = 0;
      for (let k = 0; k < n; k++) i = t[way](i);
      return i;
    };
    for (let k = 0; k < 3; k++) expect([walk('next', 5), walk('prev', 5)]).toEqual([0, 0]);
    expect(() => walk('next', 50)).toThrow('Smyčka');
    expect(walk('prev', 5)).toBe(0);
    expect(new Ring(5).next(4)).toBe(0);
  });
});
