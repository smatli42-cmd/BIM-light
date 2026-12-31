// Výplň otvoru ve střeše samostatnou střechou ve stejné rovině a se stejnou krytinou (nálezy ze skutečného projektu
// 30. 12. 2026): na fasádě kolem ní není obrys. Jiná krytina nebo posunutá rovina obrys má.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Roof } from './types.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

/** Pultová střecha 22° s otvorem 3 × 1,2 m, ve kterém leží druhá střecha stejné roviny posunutá o `lift` mm. */
function scene(lift: number, patch: Partial<Roof> = {}) {
  const f = fixture();
  const base = { storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'shed', slope: 22, overhang: 0 };
  const [mainId = ''] = f.run('roof.create', {
    ...base,
    rect: { a: vec(0, 0), b: vec(9000, 5000) },
    refOffset: 2500,
  });
  const rise = 2000 * Math.tan((22 * Math.PI) / 180);
  const [fillId = ''] = f.run('roof.create', {
    ...base,
    rect: { a: vec(3000, 2000), b: vec(6000, 3200) },
    refOffset: 2500 + rise + lift,
  });
  const [id = ''] = f.run('section.create', {
    start: vec(-1000, -3000),
    end: vec(10000, -3000),
    kind: 'elevation',
  });
  const [flat = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: 'slab-type-ceiling-attic', topOffset: -3000 },
    rect: { a: vec(0, 0), b: vec(9000, 5000) },
  });
  const [hole = ''] = f.run('slabOpening.create', {
    ...{ storeyId: f.storeyId, slabIds: [flat] },
    rect: { a: vec(3000, 2000), b: vec(6000, 3200) },
  });
  const m = {
    ...f.model,
    elements: { ...f.model.elements, [fillId]: { ...(f.model.elements[fillId] as Roof), ...patch } },
    slabOpenings: { [hole]: { ...f.model.slabOpenings[hole]!, hostIds: [mainId] } },
  };
  // Hrany uvnitř plochy hlavní střechy (u 4 000–7 000 = poloha výplně).
  return drawSection(m, id).primitives.filter(
    (p) =>
      p.kind === 'line' &&
      p.source?.role === 'pohledová hrana' &&
      [mainId, fillId].includes(p.source.elementId ?? '') &&
      p.points.every((q) => q.x > 3900 && q.x < 7100),
  );
}

describe('nálezy z praxe 30. 12. 2026 / fasáda: výplň otvoru ve střeše', () => {
  it('stejná rovina a krytina: kolem výplně není obrys', () => {
    expect(scene(0)).toHaveLength(0);
  });
  it('posunutá rovina nebo jiný stav střechy: obrys zůstane', () => {
    expect(scene(60).length).toBeGreaterThan(0);
    expect(scene(0, { status: 'existing' }).length).toBeGreaterThan(0);
  });
});
