// Zkušební stavby 2026-12-29, nález 3-7: v pohledu chyběla svislá hrana střechy vikýře nad příčkou, která je celá pod
// hlavní střechou. Příčka se brala, jako by i nahoře stála v místě svého nejbližšího konce.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

/** Délka svislých okrajů střechy vikýře v pohledu zepředu: [levý, pravý]. */
function edges(wallX: number | null): number[] {
  const f = fixture();
  const wall = wallX === null ? null : f.line(vec(wallX, 300), vec(wallX, 8700));
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 40, refOffset: 1000 },
    rect: { a: vec(0, 0), b: vec(12000, 9000) },
  });
  if (wall) f.run('wall.attachRoof', { wallIds: [wall], roofId });
  f.run('dormer.create', {
    ...{ roofId, edge: 0, along: 6000, eaveDistance: 600, width: 4000, frontHeight: 1500 },
    ...{ roofTo: 'slope', slope: 10 },
  });
  const dormer = Object.values(f.model.elements).find((e) => e.category === 'roof' && e.id !== roofId);
  const [id = ''] = f.run('section.create', {
    start: vec(-1000, -2000),
    end: vec(13000, -2000),
    direction: 'left',
  });
  const lines = drawSection(f.model, id).primitives.flatMap((p) =>
    p.kind === 'line' && p.source.elementId === dormer?.id && p.source.role === 'pohledová hrana'
      ? [p.points]
      : [],
  );
  const xs = lines.flat().map((q) => q.x);
  return [Math.min(...xs), Math.max(...xs)].map((x) =>
    lines.reduce((sum, [a, b]) => {
      const on = a && b && Math.abs(a.x - x) < 1 && Math.abs(b.x - x) < 1;
      return on ? sum + Math.abs(a.y - b.y) : sum;
    }, 0),
  );
}

it('zkušební stavby 3-7: příčka pod střechou neschová hranu vikýře, který je před ní', () => {
  const [left = 0, right = 0] = edges(null);
  expect(left).toBeGreaterThan(500);
  expect(right).toBeCloseTo(left, 0);
  // Líc stěny; její tloušťka leží vlevo, takže okraj střechy vikýře (3750, 8250) padne dovnitř.
  for (const x of [3800, 8300]) {
    const seen = edges(x);
    expect(seen[0]).toBeCloseTo(left, 0);
    expect(seen[1]).toBeCloseTo(right, 0);
  }
});
