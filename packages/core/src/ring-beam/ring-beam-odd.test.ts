// Věnec na zdech, které nejsou obyčejné (kontrola rozdílu 1. 1. 2027): dvě nosné vrstvy, lichoběžník, překlad, chybějící
// železobeton, zeď nižší než věnec.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { foundByCore } from '../material/unused.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { RING_BEAMS_SOURCE } from '../schedule/source-ring-beams.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../schedule/types.ts';
import { wallCut } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { KEYS, materialId } from '../testing/stacked-wall.ts';

const N = 'navrh-podkrovi-detaily 5 / věnec na zdi';
const def: ScheduleDef = {
  ...{ id: 'x', name: 'x', source: 'ring-beams', fields: [], groupBy: [], itemize: true, sortBy: null },
  ...{ filter: DEFAULT_FILTER, minOpeningArea: 0 },
};
const wallOf = (f: Fixture, typeId: Id, value: number) =>
  f.line(
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { typeId, height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value } } },
  );
const row = (f: Fixture) => RING_BEAMS_SOURCE.rows(f.model, def)[0];
const concrete = (f: Fixture) =>
  Object.values(f.model.materials).find((m) => m.name === 'Železobeton')?.id as Id;

describe(N, () => {
  it('dvě nosné vrstvy: věnec přes obě, průřez × délka = objem', () => {
    const f = fixture();
    const l = (key: string, thickness: number) => ({
      ...{ materialId: materialId(f, key), thickness, function: 'core' },
    });
    const layers = [l(KEYS.masonry, 300), l(KEYS.masonry, 150)];
    const [typeId] = f.run('wallType.create', { name: 'Dvojité zdivo', layers });
    f.run('wall.setRingBeam', { wallIds: [wallOf(f, typeId as Id, 2750)] });
    expect(row(f)).toMatchObject({ section: '450 × 250' });
    expect(row(f)?.length).toBeCloseTo(4, 3);
    expect(row(f)?.volume).toBeCloseTo(0.45 * 0.25 * 4, 4);
  });

  it('lichoběžníková zeď 300–450: délka věnce je délka zdi', () => {
    const f = fixture();
    const wall = wallOf(f, f.type('Zdivo 300'), 2750);
    f.run('wall.setTaper', { wallId: wall, thicknessStart: 300, thicknessEnd: 450 });
    f.run('wall.setRingBeam', { wallIds: [wall] });
    expect(row(f)?.length).toBeCloseTo(4, 2);
    expect(row(f)).toMatchObject({ section: '375 × 250' });
  });

  it('zeď nižší než věnec: průřez ukáže skutečnou výšku', () => {
    const f = fixture();
    f.run('wall.setRingBeam', { wallIds: [wallOf(f, f.type('Zdivo 300'), 200)] });
    expect(row(f)).toMatchObject({ section: '300 × 200' });
    expect(row(f)?.volume).toBeCloseTo(0.3 * 0.2 * 4, 4);
  });

  it('překlad vyšší než místo pod věncem skončí pod ním, beton věnce je nad otvorem celý', () => {
    const f = fixture();
    const wall = wallOf(f, f.type('Zdivo 300'), 2750);
    const place = { wallId: wall, template: 'okno-1k', center: { x: 2000, y: 0 } };
    const [opening, typeId] = f.run('window.place', place);
    const o = f.model.openings[opening as Id];
    const head = (o?.sill ?? 0) + (o?.height ?? 0);
    const other = materialId(f, KEYS.xps);
    // Překlad by sahal 100 mm do věnce.
    f.run('windowType.update', { typeId, lintel: { height: 2600 - head, materialId: other } });
    f.run('wall.setRingBeam', { wallIds: [wall] });
    const across: SectionFrame = {
      ...{ origin: { x: 2000, y: -2000 }, right: { x: 0, y: 1 }, look: { x: -1, y: 0 } },
      ...{ length: 4000, depth: 0, parts: [{ u0: -1e6, u1: 1e6, d0: 0 }] },
    };
    const range = (id: Id) => {
      const cut = wallCut(f.model, f.wall(wall), across, null).filter((p) => p.materialId === id);
      const zs = cut.flatMap((p) => p.shapes.flatMap((s) => s.outer.map((q) => Math.round(q.y))));
      return [Math.min(...zs), Math.max(...zs)];
    };
    expect(range(other)).toEqual([Math.round(head), 2500]);
    expect(range(concrete(f))).toEqual([2500, 2750]);
  });

  it('železobeton věnce úklid materiálů nesmaže; bez něj příkaz řekne, co chybí', () => {
    const f = fixture();
    const wall = wallOf(f, f.type('Zdivo 300'), 2750);
    f.run('wall.setRingBeam', { wallIds: [wall] });
    expect(foundByCore(f.model).get(concrete(f))).toBe('věnce na zdech');
    f.run('wall.setRingBeam', { wallIds: [wall], on: false });
    f.run('material.delete', { materialId: concrete(f), replacementId: materialId(f, KEYS.masonry) });
    const r = f.editor.execute('wall.setRingBeam', { wallIds: [wall] });
    expect(r).toMatchObject({ ok: false, error: { code: 'not-found' } });
    f.run('wall.setRingBeam', { wallIds: [wall], materialId: materialId(f, KEYS.xps) });
    expect(wallQuantities(f.model, f.wall(wall), 0).layers.some((l) => l.part === 'ring')).toBe(true);
  });
});
