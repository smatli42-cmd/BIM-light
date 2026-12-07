import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { view3dCutSectionId } from './cut-section.ts';

type View3dRow = { id: string; cutPlane: unknown; cutSectionId: string | null };

function setup() {
  const f = fixture();
  room(f, 6000, 4000);
  const viewId = Object.keys(f.model.views3d)[0]!;
  const [a] = f.run('section.create', { start: vec(-1000, 2000), end: vec(7000, 2000), direction: 'left' });
  const [b] = f.run('section.create', { start: vec(3000, -1000), end: vec(3000, 5000), direction: 'right' });
  const list = () => (f.editor.query('view3d.list', {}) as unknown as { data: View3dRow[] }).data[0]!;
  return { f, viewId, a: a as string, b: b as string, list };
}

describe('STAV Další krok / řezy: Řez A / Řez B v rozbalovači 3D okna (section.list → cutPlane3d)', () => {
  it('Revit Orient to View / 3D řez: view3d.cutBySection dá rovinu řezu A, dotaz pozná, který řez to je', () => {
    const { f, viewId, a, b, list } = setup();
    f.run('view3d.cutBySection', { viewId, sectionId: a });
    expect(f.model.views3d[viewId]!.cutPlane).toEqual({
      origin: { x: -1000, y: 2000, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
    });
    expect(list().cutSectionId).toBe(a);
    f.run('view3d.cutBySection', { viewId, sectionId: b });
    // Řez B: čára jde k +y, pohled doprava = k +x.
    expect(f.model.views3d[viewId]!.cutPlane?.normal).toEqual({ x: 1, y: 0, z: 0 });
    expect(list().cutSectionId).toBe(b);
    // Stejný výsledek jako ruční rovina z section.list (cutPlane3d) – co jde myší, jde i příkazem.
    const row = (
      f.editor.query('section.list', {}) as unknown as { data: { id: string; cutPlane3d: unknown }[] }
    ).data.find((s) => s.id === a)!;
    f.run('view3d.setCutPlane', { viewId, plane: row.cutPlane3d });
    expect(list().cutSectionId).toBe(a);
  });

  it('3D řez: posunutý řez nebo jiná rovina už není „Řez A“; pohled (fasáda) rovinou neřeže', () => {
    const { f, viewId, a, list } = setup();
    f.run('view3d.cutBySection', { viewId, sectionId: a });
    f.run('section.move', { sectionId: a, delta: vec(0, 500) });
    expect(list().cutSectionId).toBeNull();
    f.run('view3d.setCutPlane', { viewId, plane: null });
    expect(view3dCutSectionId(f.model, f.model.views3d[viewId]!)).toBeNull();
    const south = Object.values(f.model.sections).find((s) => s.kind === 'elevation')!;
    expect(f.editor.execute('view3d.cutBySection', { viewId, sectionId: south.id }).ok).toBe(false);
  });
});
