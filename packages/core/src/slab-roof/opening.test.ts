// Otvor v napojeném stropu, který sahá do části prodloužené ke střeše nebo až za ni (nálezy ze skutečného projektu
// 30. 12. 2026): řez, pohled, 3D i výkaz ho počítají stejně a 3D kreslí hrany jen na skutečném tělese.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { SLABS_SCHEDULE } from '../schedule/defaults.ts';
import { effectiveFrame } from '../section/frame.ts';
import { slabCut } from '../section/cut.ts';
import type { Slab } from '../slab/types.ts';
import { slabSolids } from '../solids-3d/slab-solids.ts';
import { fixture } from '../testing/fixture.ts';
import { ceilingProjection } from './section.ts';
import { ceilingMeasures } from './solids.ts';

/** Sedlová střecha 45° nad 10 × 8 m, strop se spodním lícem 2 000 nakreslený y 3–5 m, otvor x 4–6 m od okapu po y1. */
function scene(y1: number) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 0 },
    ...{ rect: { a: vec(0, 0), b: vec(10000, 8000) }, overhang: 0 },
  });
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: 'slab-type-ceiling-attic', topOffset: 2214, slabFunction: 'ceiling' },
    rect: { a: vec(0, 3000), b: vec(10000, 5000) },
  });
  f.run('slab.joinRoof', { slabId: id, roofId });
  const whole = ceilingMeasures(f.model, f.model.elements[id] as Slab)!;
  const outline = [vec(4000, -500), vec(6000, -500), vec(6000, y1), vec(4000, y1)];
  const [openingId = ''] = f.run('slabOpening.create', { storeyId: f.storeyId, outline, slabIds: [id] });
  return { f, slab: f.model.elements[id] as Slab, outline, openingId, whole };
}
/** Spodní líc začíná v y = 2 000 + 14·√2. */
const LOW = 2000 + 14 * Math.SQRT2;

function volume(mesh: readonly number[]): number {
  let v = 0;
  for (let i = 0; i + 8 < mesh.length; i += 9) {
    const [ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, cx = 0, cy = 0, cz = 0] = mesh.slice(i, i + 9);
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v / 1e9;
}

describe('nálezy z praxe 30. 12. 2026 / slab.joinRoof: otvor v prodloužené části stropu', () => {
  it('3D, výkaz i řez uberou prodlouženou část v otvoru', () => {
    const { f, slab, outline, openingId, whole } = scene(3500);
    const solids = slabSolids(f.model, slab, [outline]);
    const got = ceilingMeasures(f.model, slab, [outline])!;
    expect((whole.area - got.area) / 1e6).toBeCloseTo((2 * (3500 - LOW)) / 1000, 2);
    expect(solids.reduce((s, x) => s + volume(x.mesh ?? []), 0)).toBeCloseTo(got.volume / 1e9, 2);
    const [sectionId = ''] = f.run('section.create', { start: vec(5000, -1000), end: vec(5000, 9000) });
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sectionId]!);
    const us = slabCut(f.model, slab, frame, null).flatMap((p) =>
      p.shapes.flatMap((s) => s.outer.map((q) => q.x)),
    );
    expect(Math.min(...us) - 1000).toBeCloseTo(3500, 1);
    expect(openingId).not.toBe('');
  });

  it('výkaz desek: plocha i objem bez prodloužené části v otvoru', () => {
    const { f, slab, outline } = scene(3500);
    const def = f.model.schedules[SLABS_SCHEDULE.id]!;
    const row = computeSchedule(f.model, def).rows.find((r) => r.kind === 'item')!.cells;
    const got = ceilingMeasures(f.model, slab, [outline])!;
    expect(row['netArea']).toBeCloseTo(got.area / 1e6, 1);
    expect(row['volume']).toBeCloseTo(got.volume / 1e9, 1);
  });

  it('pohled: v místě otvoru od okapu až k okapu strop není', () => {
    const { f, slab } = scene(8500);
    const [sectionId = ''] = f.run('section.create', { start: vec(-1000, -1000), end: vec(11000, -1000) });
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sectionId]!);
    const shapes = ceilingProjection(f.model, slab, frame, null)!.shapes;
    const spans = shapes.map((s) => s.outer.map((q) => q.x)).map((xs) => [Math.min(...xs), Math.max(...xs)]);
    expect(spans.every(([a = 0, b = 0]) => b - a < 4100)).toBe(true);
    expect(spans.length).toBeGreaterThan(1);
  });

  it('3D nekreslí hrany otvoru ani stropu mimo skutečné těleso', () => {
    for (const y1 of [3500, 8500]) {
      const { f, slab, outline } = scene(y1);
      const edges = slabSolids(f.model, slab, [outline]).flatMap((s) => s.edges ?? []);
      const ys = edges.filter((_, i) => i % 3 === 1);
      expect(edges.length).toBeGreaterThan(0);
      expect(Math.min(...ys)).toBeGreaterThan(1900);
      expect(Math.max(...ys)).toBeLessThan(6100);
    }
  });
});
