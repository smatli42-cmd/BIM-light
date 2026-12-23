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

  it('maketa-editor-typu-ostatni / 2.10: kopie materiálu přejde jen vybraným typům, i desce přes skladbu', () => {
    const f = fixture();
    const wall = Object.values(f.model.wallTypes).find((t) => t.name === 'Zdivo 300');
    const materialId = wall?.bands[0]?.layers[0]?.materialId as string;
    const others = Object.values(f.model.wallTypes).filter((t) => t.id !== wall?.id);
    const before = others.map((t) => t.bands);
    const [copy] = f.run('material.duplicate', { materialId, name: 'Zdivo nové', typeIds: [wall?.id] });
    expect(f.model.wallTypes[wall?.id as string]?.bands[0]?.layers[0]?.materialId).toBe(copy);
    expect(others.map((t) => f.model.wallTypes[t.id]?.bands)).toEqual(before);
    expect(f.model.materials[copy as string]?.name).toBe('Zdivo nové');
    const slab = Object.values(f.model.slabTypes)[0];
    const layer = () => f.model.compositions[slab?.compositionId as string]?.layers[0]?.materialId;
    const [own] = f.run('material.duplicate', { materialId: layer(), typeIds: [slab?.id] });
    expect(layer()).toBe(own);
    expect(error(f, 'material.duplicate', { materialId, typeIds: [wall?.id] })).toMatch(/nepoužívají/);
  });

  it('maketa-editor-typu-ostatni / 2.10: sdílená skladba – kopii dostane jen vybraný typ, druhý se nezmění', () => {
    const f = fixture();
    const slab = Object.values(f.model.slabTypes)[0];
    const from = f.model.compositions[slab?.compositionId ?? ''];
    if (!slab || !from) throw new Error('projekt nemá typ desky');
    const twin = f.run('slabType.duplicate', { typeId: slab.id, name: 'Dvojče' })[0] as string;
    const materialId = from.layers[0]?.materialId as string;
    const [copy] = f.run('material.duplicate', { materialId, typeIds: [slab.id] });
    const layers = (id: string) => f.model.compositions[f.model.slabTypes[id]?.compositionId ?? '']?.layers;
    expect(layers(slab.id)?.[0]?.materialId).toBe(copy);
    expect(layers(twin)).toEqual(from.layers);
    f.editor.undo();
    expect(f.model.slabTypes[slab.id]?.compositionId).toBe(from.id);
    // Když přejdou oba typy, skladba zůstane společná.
    const [both] = f.run('material.duplicate', { materialId, typeIds: [slab.id, twin] });
    expect([layers(slab.id), layers(twin)].map((l) => l?.[0]?.materialId)).toEqual([both, both]);
    expect(f.model.slabTypes[twin]?.compositionId).toBe(from.id);
  });
});
