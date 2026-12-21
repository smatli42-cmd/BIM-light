// Hlídač výkonu: stejný výsledek a počet výpočtů (memo/work-counts.ts), ne milisekundy.
import { describe, expect, it } from 'vitest';
import { pathIntersections, vec } from '../geometry/index.ts';
import { snapCandidates } from './candidates.ts';
import { wallGrid } from '../testing/wall-grid.ts';
import { allWallGeometry } from '../wall/geometry.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';

const grid = wallGrid(6, 5);

describe('fronta 38-1: průsečíky lící jen u kurzoru', () => {
  const geoms = [...allWallGeometry(grid.editor.model, grid.storeyId).values()];

  it('fronta 38-1: stejné průsečíky jako při porovnání každé stěny s každou', () => {
    const tol = 150;
    const outer = ['ref', 'opp'] as const;
    const all = geoms.flatMap((a, i) =>
      geoms
        .slice(i + 1)
        .flatMap((b) =>
          outer.flatMap((fa) => outer.flatMap((fb) => pathIntersections(a.faces[fa], b.faces[fb], 1))),
        ),
    );
    let found = 0;
    for (let n = 0; n < 80; n++) {
      const raw = vec(3850 + (n % 10) * 40, 7850 + Math.floor(n / 10) * 50);
      const near = all.filter((p) => Math.hypot(p.x - raw.x, p.y - raw.y) <= tol);
      // Jen průsečíky: jinak je v témže bodě přebije konec líce (vyšší priorita).
      const got = snapCandidates(geoms, raw, tol, null, undefined, [], (c) => c.kind === 'intersection');
      for (const p of near)
        expect(got.some((c) => Math.hypot(c.point.x - p.x, c.point.y - p.y) < 1)).toBe(true);
      for (const c of got) expect(near).toContainEqual(c.point);
      found += got.length;
    }
    expect(found).toBeGreaterThan(0);
  });

  it('fronta 38-1: pohyb myši nezkouší dvojice vzdálených stěn', () => {
    const before = workCounts();
    snapCandidates(geoms, vec(6000, 6000), 150);
    expect(workSince(before).snapPair).toBe(0);
    snapCandidates(geoms, vec(4000, 4000), 150);
    // V křížení čtyř příček jsou v dosahu jen ony, ne všech 53 stěn (1 378 dvojic).
    expect(workSince(before).snapPair).toBeLessThan(30);
  });
});
