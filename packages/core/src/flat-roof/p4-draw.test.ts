import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { slabCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { slabLevels } from '../slab/geometry.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { slopedSlabMeshes } from './solid.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { tagLayers, tagLines } from '../composition-tag/content.ts';

const N = 'STAV-plocha-strecha P4';

function terrace(key = 'flat-terrace-pedestals', storey?: string) {
  const f = fixture();
  const [typeId] = f.run('slabType.load', { key });
  const storeyId = storey
    ? f.run('storey.create', { name: storey, elevation: 3300, height: 1000 })[0]!
    : f.storeyId;
  const [id] = f.run('slab.create', {
    storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    topOffset: storey ? 0 : 3000,
  });
  f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
  return { f, id: id!, storeyId };
}

describe(`${N} 4: řez a 3D terasy na terčích`, () => {
  it(`${N} 4: řez přes vpusť – spádový beton klín, terče opačný klín, dlažba vodorovně`, () => {
    const { f, id } = terrace();
    const slab = getSlab(f.model, id);
    const frame = sectionFrame({
      points: [vec(-1000, 4000), vec(13000, 4000)],
      direction: 'left',
      depth: null,
    });
    const pieces = slabCut(f.model, slab, frame, null);
    expect(pieces).toHaveLength(6);
    const areas = pieces.map((p) => polygonsArea(p.shapes));
    // Spádový beton 30 u vpusti, 150 na krajích → průměr 90; terče 150 → 30, průměr 90.
    expect(areas[1]).toBeCloseTo(12000 * 90, -2);
    expect(areas[4]).toBeCloseTo(12000 * 90, -2);
    expect(areas[5]).toBeCloseTo(12000 * 40, -2);
    const top = slabLevels(f.model, slab).top;
    const zs = pieces[5]!.shapes.flatMap((s) => s.outer.map((p) => p.y));
    expect(Math.max(...zs)).toBeCloseTo(top);
    expect(Math.min(...zs)).toBeCloseTo(top - 40);
  });

  it(`${N} 4: 3D – horní líc dlažby vodorovný, hřbety a úžlabí pod terči`, () => {
    const { f, id } = terrace();
    const slab = getSlab(f.model, id);
    const meshes = slopedSlabMeshes(f.model, slab)!;
    const top = slabLevels(f.model, slab).top;
    const paving = meshes.find((m) => m.layer === 5)!;
    const zs = paving.mesh.filter((_, i) => i % 3 === 2);
    expect(Math.max(...zs)).toBeCloseTo(top);
    expect(Math.min(...zs)).toBeCloseTo(top - 40);
    // Hrany hřbetů / úžlabí (vnitřní hrany ploch) nejsou na dlažbě ani na terčích.
    const inner = (m: (typeof meshes)[number]) => m.edges.length;
    expect(inner(paving)).toBeLessThan(inner(meshes.find((m) => m.layer === 3)!));
  });
});

describe(`${N} 7: kačírkový pás v půdorysu`, () => {
  it(`${N} 7: šrafa kačírku v pásu a vnitřní hranice čarou`, () => {
    const { f, id, storeyId } = terrace('flat-green-extensive', 'Střecha');
    f.run('slab.setEdgeStrip', { slabId: id, width: 500 });
    const viewId = Object.values(f.model.views).find((v) => v.storeyId === storeyId)!.id;
    const ps = drawView(f.model, viewId).primitives.filter((p) => p.source.elementId === id);
    const hatch = ps.filter((p): p is Extract<Primitive, { kind: 'hatch' }> => p.kind === 'hatch');
    const pebble = Object.values(f.model.materials).find((m) => m.name === 'Kačírek 16/32')!;
    expect(hatch.some((h) => h.hatch.id === pebble.hatchId)).toBe(true);
    expect(ps.filter((p) => p.source.role === 'kačírkový pás')).toHaveLength(1);
  });
});

describe(`${N} 6: výkaz a popis skladby s rozsahem proměnných vrstev`, () => {
  it(`${N} 6: výkaz Desky – pole Skladba „… 30–150 + … + Terče 30–150 + Dlažba 40“`, () => {
    const { f } = terrace();
    const [id] = f.run('schedule.create', { name: 'Desky', source: 'slabs', fields: ['composition'] });
    const t = computeSchedule(f.model, f.model.schedules[id as string]!);
    const cell = String(t.rows.find((r) => r.kind === 'item')!.cells['composition']);
    const parts = cell.split(' + ');
    expect(parts).toHaveLength(6);
    expect(parts[1]).toMatch(/ 30–150$/);
    expect(parts[4]).toBe('Terče rektifikační (vzduchová vrstva) 30–150');
    expect(parts[5]).toMatch(/ 40$/);
  });

  it(`${N} 6: popis skladby v řezu uvede u proměnných vrstev rozsah`, () => {
    const { f, id } = terrace();
    const c = tagLayers(f.model, id, 0, false)!;
    const lines = tagLines(c, { title: false, numbered: false, thickness: true });
    expect(lines[1]).toBe('Terče rektifikační (vzduchová vrstva) tl. 30–150 mm');
    expect(lines.filter((l) => l.includes('30–150'))).toHaveLength(2);
  });
});
