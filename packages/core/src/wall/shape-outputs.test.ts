import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

const width = (ps: readonly Primitive[], id: string) => {
  const xs = ps
    .filter((p) => p.kind === 'hatch' && p.source.elementId === id)
    .flatMap((p) => (p.kind === 'hatch' ? p.polygon.map((q) => q.x) : []));
  return Math.max(...xs) - Math.min(...xs);
};

describe('STAV-steny-tvar: řez a výkaz počítají se skutečným tvarem', () => {
  it('lichoběžník 450 → 300: řez napříč v polovině má 375, objem = plocha lichoběžníku × výška', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0), { thicknessStart: 450, thicknessEnd: 300 });
    const [id] = f.run('section.create', {
      start: vec(3000, -2000),
      end: vec(3000, 2000),
      styleId: f.style('Projekt'),
    });
    expect(width(drawSection(f.model, id as string).primitives, a)).toBeCloseTo(375, 3);
    const q = wallQuantities(f.model, f.wall(a), 0);
    expect(q.layers[0]?.volume).toBeCloseTo((6000 * 375 * q.height * 1000) / 1e9, 3);
  });

  it('stěna z obrysu: řez napříč obrysem, výkaz objemu z plochy obrysu', () => {
    const f = fixture();
    const outline = { points: [vec(0, 0), vec(2000, 0), vec(2000, 800), vec(0, 800)], bulges: [0, 0, 0, 0] };
    const [w] = f.run('wall.fromOutline', { storeyId: f.storeyId, typeId: f.type('ŽB stěna 200'), outline });
    const [id] = f.run('section.create', {
      start: vec(1000, -2000),
      end: vec(1000, 2000),
      styleId: f.style('Projekt'),
    });
    expect(width(drawSection(f.model, id as string).primitives, w as string)).toBeCloseTo(800, 3);
    const q = wallQuantities(f.model, f.wall(w as string), 0);
    expect(q.layers[0]?.volume).toBeCloseTo((2000 * 800 * q.height * 1000) / 1e9, 3);
  });
});
