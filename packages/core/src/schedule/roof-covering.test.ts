// Plocha krytiny ve výkazu střech (docs/akceptace-po-kontrolach-2026-12-30.md, A11).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { area3 } from '../roof-edge/report.ts';
import { allRoofs } from '../roof/queries.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import { WIDE_DORMER_SCENE } from '../samples/scenes-vikyr-siroky.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import { ROOF_PLANES_SCHEDULE } from './source-roofs.ts';

const T = 'návrhy 12-30 / A11';
const FIELDS = ['mark', 'plane', 'area', 'covering'];

function rows(f: Fixture, fields = FIELDS) {
  return computeSchedule(f.model, { ...ROOF_PLANES_SCHEDULE, fields })
    .rows.filter((r) => r.kind === 'item')
    .map((r) => ({ area: Number(r.cells['area']), covering: Number(r.cells['covering']), ...r.cells }));
}

describe(T, () => {
  it(`${T}: široký vikýř – rovina 118,99, krytina 107,46 m²; každá krytina sedí s 3D do 0,01`, () => {
    const f = fixture();
    WIDE_DORMER_SCENE.build(f as never);
    const list = rows(f);
    expect(list.find((r) => r.area === 118.99)?.covering).toBe(107.46);
    // Střecha vikýře má vlastní řádek; součet všech řádků = součet krytiny ve 3D, takže nic není dvakrát.
    const roofs = allRoofs(f.model);
    expect(roofs).toHaveLength(2);
    const tiles = roofs.flatMap((r) => {
      const cut = roofSolidsCut(f.model, r);
      const last = Math.max(...cut.map((s) => s.layer));
      const planes = [...new Set(cut.map((s) => s.plane))];
      const own = (plane: number) => cut.filter((s) => s.plane === plane && s.layer === last);
      return planes.map((p) => own(p).reduce((sum, s) => sum + area3(s.top), 0));
    });
    expect(list).toHaveLength(tiles.length);
    const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
    const mine = sorted(list.map((r) => r.covering));
    sorted(tiles).forEach((t, i) => expect(Math.abs(t - mine[i]!)).toBeLessThan(0.01));
  });

  it(`${T}: bez vikýře a oken jsou obě čísla stejná, střešní okno odečtou obě`, () => {
    for (const shape of ['gable', 'hip']) {
      const f = fixture();
      const rect = { a: vec(0, 0), b: vec(10000, 6000) };
      const base = { storeyId: f.storeyId, typeId: 'roof-type-tiles-240', slope: 40, overhang: 500 };
      f.run('roof.create', { ...base, rect, shape, refOffset: 800 });
      const before = rows(f);
      for (const r of before) expect(r.covering).toBe(r.area);
      f.run('roofWindow.place', { point: vec(5000, 1200), template: 'stresni-kyvne-78x118' });
      const after = rows(f);
      for (const r of after) expect(r.covering).toBe(r.area);
      expect(after.filter((r, i) => r.area < before[i]!.area - 0.9)).toHaveLength(1);
    }
  });

  it(`${T}: sloupec je vypnutý v dosavadním i novém výkazu`, () => {
    const f = fixture();
    const [id = ''] = f.run('schedule.create', { source: 'roof-planes', name: 'Střechy' });
    expect(f.model.schedules[id]?.fields).not.toContain('covering');
    expect(f.model.schedules[ROOF_PLANES_SCHEDULE.id]?.fields).not.toContain('covering');
  });
});
