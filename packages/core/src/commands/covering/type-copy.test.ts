import { describe, expect, it } from 'vitest';
import { coveringTypeAreas } from '../../covering/area.ts';
import { vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

/** Dvě místnosti vedle sebe, obě se stěrkou na podlaze a první i na stěnách. */
function twoRooms(f: Fixture) {
  const room = (x: number) => {
    const wall = { storeyId: f.storeyId, typeId: f.type('Zdivo 300') };
    f.run('wall.rectangle', { ...wall, a: vec(x, 0), b: vec(x + 4000, 3000) });
    return f.run('room.create', { storeyId: f.storeyId, point: vec(x + 2000, 1500) })[0] as string;
  };
  const [a, b] = [room(0), room(6000)];
  const typeId = f.run('coveringType.create', { name: 'Stěrka', kind: 'skim' })[0] as string;
  for (const roomId of [a, b]) f.run('covering.assign', { roomId, place: 'floor', typeId });
  f.run('covering.setZones', { roomId: a, zones: [{ typeId, top: null }] });
  return { a, b, typeId };
}

const error = (f: Fixture, name: string, params: unknown) => {
  const r = f.editor.execute(name, params);
  return r.ok ? '' : r.error.message;
};

describe('maketa-editor-typu-ostatni / 1: kopie a úklid typů úprav, povrchů a materiálů', () => {
  it('maketa-editor-typu-ostatni / 1: kopie úpravy přejde jen vybraným místnostem na všech plochách, jedno Zpět', () => {
    const f = fixture();
    const { a, b, typeId } = twoRooms(f);
    const [copy] = f.run('coveringType.duplicate', { typeId, name: 'Stěrka koupelna', roomIds: [a] });
    const of = (id: string) => f.model.rooms[id]?.coverings;
    expect([of(a)?.floor, of(a)?.wallZones?.[0]?.typeId, of(b)?.floor]).toEqual([copy, copy, typeId]);
    expect(f.model.coveringTypes[copy as string]?.name).toBe('Stěrka koupelna');
    f.editor.undo();
    expect([of(a)?.floor, f.model.coveringTypes[copy as string]]).toEqual([typeId, undefined]);
    f.run('covering.assign', { roomId: b, place: 'floor', typeId: null });
    expect(error(f, 'coveringType.duplicate', { typeId, roomIds: [b] })).toMatch(/nepoužívá/);
  });

  it('maketa-editor-typu-ostatni / 1: vyčistit nepoužité úpravy nechá použité', () => {
    const f = fixture();
    const { typeId } = twoRooms(f);
    f.run('coveringType.purgeUnused', {});
    expect(Object.keys(f.model.coveringTypes)).toEqual([typeId]);
    expect(error(f, 'coveringType.purgeUnused', {})).toMatch(/Žádný nepoužitý/);
  });

  it('maketa-editor-typu-ostatni / 2.8: plocha typu je součet ploch místností jako ve výkazu', () => {
    const f = fixture();
    const { a, typeId } = twoRooms(f);
    const both = coveringTypeAreas(f.model).get(typeId) ?? 0;
    f.run('covering.setZones', { roomId: a, zones: [{ typeId: null, top: null }] });
    const floors = coveringTypeAreas(f.model).get(typeId) ?? 0;
    // Dvě podlahy 4 × 3 m zmenšené o tloušťku stěn podle referenční čáry.
    expect(floors).toBeGreaterThan(2 * 3000 * 2000);
    expect(both).toBeGreaterThan(floors * 1.5);
  });

  it('maketa-editor-typu-ostatni / 2.9: kopie povrchu z knihovny je vlastní, úklid smaže jen nepoužité vlastní', () => {
    const f = fixture();
    const from = 'povrch.obklad-metro';
    const [copy] = f.run('appearance.duplicate', { appearanceId: from, name: 'Metro zelené' });
    const own = () => f.model.display.appearances ?? {};
    expect(own()[copy as string]).toMatchObject({ name: 'Metro zelené' });
    expect(own()[copy as string]?.source).toBeUndefined();
    const [used] = f.run('appearance.duplicate', { appearanceId: from });
    f.run('coveringType.create', { name: 'Obklad', kind: 'tiling', appearanceId: used });
    const library = Object.keys(own()).filter((id) => id !== copy && id !== used);
    f.run('appearance.purgeUnused', {});
    expect(Object.keys(own()).sort()).toEqual([...library, used as string].sort());
    expect(error(f, 'appearance.duplicate', { appearanceId: 'povrch.neni' })).toMatch(/neexistuje/);
  });

  it('maketa-editor-typu-ostatni / 2.10: úklid materiálů nechá materiály skladeb, typů i prvků', () => {
    const f = fixture();
    const wall = f.type('Zdivo 300');
    const keep = f.model.wallTypes[wall]?.bands[0]?.layers[0]?.materialId as string;
    const [free] = f.run('material.duplicate', { materialId: keep });
    f.run('material.purgeUnused', {});
    expect([!!f.model.materials[keep], !!f.model.materials[free as string]]).toEqual([true, false]);
    expect(error(f, 'material.purgeUnused', {})).toMatch(/Žádný nepoužitý/);
  });
});
