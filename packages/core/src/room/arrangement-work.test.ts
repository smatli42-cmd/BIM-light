// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { FIELD, wallGrid } from '../testing/wall-grid.ts';
import { freeSpaceLoops } from './arrangement.ts';
import { boxed, insideBoxed } from './boxed.ts';
import { allRoomGeometry } from './queries.ts';

const square = (x: number, y: number, a: number): Vec2[] => [
  vec(x, y),
  vec(x + a, y),
  vec(x + a, y + a),
  vec(x, y + a),
];

describe('fronta 26-1: obrysy místností', () => {
  it('fronta 26-1: zkouška s obálkou dá totéž co paprsková metoda, i na hranách a ve vrcholech', () => {
    const poly = [vec(0, 0), vec(300, 40), vec(260, 200), vec(150, 90), vec(-20, 180)];
    const b = boxed(poly);
    for (let x = -60; x <= 340; x += 10)
      for (let y = -40; y <= 240; y += 10)
        expect(insideBoxed(vec(x, y), b)).toBe(pointInPolygon(vec(x, y), poly));
    for (const p of poly) expect(insideBoxed(p, b)).toBe(pointInPolygon(p, poly));
  });

  it('fronta 26-1: počet zkoušených dvojic hran roste s počtem stěn, ne s jeho druhou mocninou', () => {
    const pairs = (n: number) => {
      const solids = Array.from({ length: n }, (_, i) =>
        square((i % 20) * 5000, Math.floor(i / 20) * 5000, 900),
      );
      const before = workCounts();
      expect(freeSpaceLoops(solids)).toHaveLength(n);
      return workSince(before).roomEdgePair;
    };
    // Dvacet sloupců v řadě × víc řad: v pásu přibývají jen řady nad sebou.
    expect(pairs(20)).toBeLessThan(20 * 4 * 12);
    expect(pairs(80)).toBeLessThan((80 * 4) ** 2 / 5);
  });

  it('fronta 26-1: obrys omylem v obrovské vzdálenosti výpočet nezastaví', () => {
    const near = square(0, 0, 900);
    const far = [vec(5000, 0), vec(1e12, 0), vec(1e12, 900), vec(5000, 900)];
    expect(freeSpaceLoops([near, far])).toHaveLength(2);
    const lost = [vec(5000, 0), vec(Infinity, 0), vec(Infinity, 900), vec(5000, 900)];
    expect(() => freeSpaceLoops([near, lost])).not.toThrow();
  });

  it('fronta 26-1: mřížka 6 × 5 polí má všech 30 místností uzavřených se správnou plochou', () => {
    const g = wallGrid(6, 5);
    const geo = [...allRoomGeometry(g.editor.model).values()];
    expect(geo).toHaveLength(30);
    for (const r of geo) {
      expect(r.state).toBe('ok');
      expect(r.area).toBeGreaterThan((FIELD - 500) ** 2);
      expect(r.area).toBeLessThanOrEqual(FIELD ** 2);
    }
  });
});
