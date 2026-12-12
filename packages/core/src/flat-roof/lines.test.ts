import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { centroid, evalLin } from './convex.ts';
import { creases } from './creases.ts';
import { drainSurface, type DrainSurface } from './surface.ts';
import type { SlabDrainage } from './types.ts';

const R = [
  { x: 0, y: 0 },
  { x: 12000, y: 0 },
  { x: 12000, y: 8000 },
  { x: 0, y: 8000 },
];

/** Každá plocha má v těžišti stejnou výšku jako povrch a povrch je spojitý (bez schodu). */
function consistent(s: DrainSurface) {
  for (const f of s.faces)
    expect(evalLin(f.lin, centroid(f.poly))).toBeCloseTo(s.extraAt(centroid(f.poly)), 6);
  for (let x = 50; x < 12000; x += 250)
    for (let y = 50; y < 8000; y += 250) {
      const [p, q] = [
        { x, y },
        { x: x + 10, y: y + 10 },
      ];
      expect(Math.abs(s.extraAt(p) - s.extraAt(q))).toBeLessThan(0.02 * 10 * 1.5 + 1e-6 + 0.2 * 10 * 1.5);
    }
}

const near = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y) < 1;

describe('STAV-plocha-strecha P3 / 8: dělicí čáry spádu', () => {
  it('P3 / 8: úžlabí od vpusti se spádem 1 % – voda z boků k čáře a po ní k vpusti', () => {
    const d: SlabDrainage = {
      mode: 'drains',
      slope: 2,
      angle: 0,
      lines: [{ kind: 'valley', a: { x: 3000, y: 4000 }, b: { x: 3000, y: 8000 }, slope: 1 }],
    };
    const s = drainSurface(R, [{ x: 3000, y: 4000 }], d);
    expect(s.extraAt({ x: 3000, y: 6000 })).toBeCloseTo(20); // bez úžlabí 40
    expect(s.extraAt({ x: 3000, y: 8000 })).toBeCloseTo(40);
    expect(s.extraAt({ x: 3000, y: 4000 })).toBeCloseTo(0);
    const v = creases(s, R).find(
      (c) => c.kind === 'valley' && Math.abs(c.a.x - 3000) < 1 && Math.abs(c.b.x - 3000) < 1,
    );
    expect(v?.slope).toBeCloseTo(1);
    expect(s.faces.every((f) => f.drain === 0)).toBe(true);
    // Za nižším koncem (jižně od vpusti) úžlabí povrch nemění – jehlan vpusti zůstane (kontrola výkresu).
    for (const p of [vec(4000, 3500), vec(2000, 2000), vec(3500, 1000)])
      expect(s.extraAt(p)).toBeCloseTo(0.02 * Math.max(Math.abs(p.x - 3000), Math.abs(p.y - 4000)));
    consistent(s);
  });

  it('P3 / 8: kontraspád se počítá jako úžlabí, výchozí spád = hlavní / √2', () => {
    const line = { a: { x: 3000, y: 4000 }, b: { x: 3000, y: 8000 } };
    const c = drainSurface(R, [{ x: 3000, y: 4000 }], {
      mode: 'drains',
      slope: 2,
      angle: 0,
      lines: [{ kind: 'counter', ...line }],
    });
    expect(c.extraAt({ x: 3000, y: 8000 })).toBeCloseTo((4000 * 2) / 100 / Math.SQRT2);
  });

  it('P3 / 8: úžlabí na pultové rovině odvede vodu k nižšímu konci', () => {
    const d: SlabDrainage = {
      mode: 'plane',
      slope: 2,
      direction: 0,
      lines: [{ kind: 'valley', a: { x: 6000, y: 0 }, b: { x: 6000, y: 8000 }, slope: 1 }],
    };
    const s = drainSurface(R, [], d);
    // Nižší konec: oba konce mají na rovině stejnou výšku (120) – platí první; podél čáry stoupá 1 %.
    expect(s.extraAt({ x: 6000, y: 0 })).toBeCloseTo(120);
    expect(s.extraAt({ x: 6000, y: 4000 })).toBeCloseTo(120);
    consistent(s);
  });

  it('P3 / 8: hřbet (rozháněcí klín) zvedne povrch jen u čáry, vpusť zůstane nejníž', () => {
    const drain = { x: 6000, y: 2000 };
    const d: SlabDrainage = {
      mode: 'drains',
      slope: 2,
      angle: 0,
      lines: [{ kind: 'ridge', a: { x: 6000, y: 6000 }, b: { x: 6000, y: 8000 } }],
    };
    const s = drainSurface(R, [drain], d);
    expect(s.extraAt({ x: 6000, y: 6000 })).toBeCloseTo(120); // bez hřbetu 80
    expect(s.extraAt({ x: 5900, y: 6500 })).toBeCloseTo(110); // bok 10 %
    expect(s.extraAt({ x: 4000, y: 7000 })).toBeCloseTo(100); // dál beze změny
    expect(s.extraAt(drain)).toBeCloseTo(0);
    const ridge = creases(s, R).filter(
      (c) => c.kind === 'ridge' && Math.abs(c.a.x - 6000) < 1 && Math.abs(c.b.x - 6000) < 1,
    );
    expect(ridge.some((c) => near(c.b, { x: 6000, y: 8000 }) || near(c.a, { x: 6000, y: 8000 }))).toBe(true);
    consistent(s);
  });
});
