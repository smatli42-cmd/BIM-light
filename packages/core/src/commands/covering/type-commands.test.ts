import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

function roomWith(f: Fixture) {
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(4000, 3000),
  });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  return roomId!;
}

const fails = (f: Fixture, name: string, params: unknown) => {
  const r = f.editor.execute(name, params);
  return r.ok ? '' : r.error.message;
};

describe('rozhodnuti-prvky-stavby / 9: typy úprav povrchů – příkazy okna typů', () => {
  it('rozhodnuti-prvky-stavby / 9: nový typ stěrky bez formátu, obklad s vazbou na půl a natočením 45°', () => {
    const f = fixture();
    const [skim] = f.run('coveringType.create', { name: 'Stěrka', kind: 'skim' });
    expect(f.model.coveringTypes[skim!]?.tile).toBeUndefined();
    const [tile] = f.run('coveringType.create', {
      name: 'Obklad',
      kind: 'tiling',
      tile: { width: 200, height: 100, bond: 'half', rotation: 45 },
    });
    expect(f.model.coveringTypes[tile!]?.tile).toMatchObject({ width: 200, bond: 'half', rotation: 45 });
    f.run('coveringType.update', { typeId: tile, tile: { bond: 'third' } });
    expect(f.model.coveringTypes[tile!]?.tile).toMatchObject({ width: 200, bond: 'third', rotation: 45 });
    expect(fails(f, 'coveringType.update', { typeId: tile, tile: null })).toMatch(/musí mít formát/);
  });

  it('rozhodnuti-prvky-stavby / 9: podhled je hladký, s formátem kazetový; null formát zruší', () => {
    const f = fixture();
    const [c] = f.run('coveringType.create', { name: 'SDK', kind: 'ceiling' });
    expect(f.model.coveringTypes[c!]?.tile).toBeUndefined();
    f.run('coveringType.update', { typeId: c, name: 'SDK nový' });
    expect(f.model.coveringTypes[c!]?.tile).toBeUndefined();
    f.run('coveringType.update', { typeId: c, tile: { width: 600, height: 600, joint: 24 } });
    expect(f.model.coveringTypes[c!]?.tile?.width).toBe(600);
    f.run('coveringType.update', { typeId: c, tile: null });
    expect(f.model.coveringTypes[c!]?.tile).toBeUndefined();
  });

  it('rozhodnuti-prvky-stavby / 9 (základ 21): načtení z knihovny = kopie s odkazem na původ', () => {
    const f = fixture();
    const lib = Object.values(f.model.coveringTypes).find((t) => t.source?.itemId === 'cov-ceiling-grid-600');
    f.run('coveringType.delete', { typeId: lib?.id });
    const [a] = f.run('coveringType.load', { key: 'cov-ceiling-grid-600' });
    const t = f.model.coveringTypes[a!]!;
    expect(t.source?.itemId).toBe('cov-ceiling-grid-600');
    expect(t.kind).toBe('ceiling');
    expect(f.model.materials[t.materialId ?? '']?.name).toBe('Kazeta minerální bílá');
    expect(fails(f, 'coveringType.load', { key: 'cov-ceiling-grid-600' })).toMatch(/už v projektu/);
  });

  it('rozhodnuti-prvky-stavby / 9: používaný typ jde smazat jen s náhradou (jiný typ nebo bez úpravy)', () => {
    const f = fixture();
    const roomId = roomWith(f);
    const [a] = f.run('coveringType.create', { name: 'Stěrka A', kind: 'skim' });
    const [b] = f.run('coveringType.create', { name: 'Stěrka B', kind: 'skim' });
    f.run('covering.assign', { roomId, place: 'floor', typeId: a });
    f.run('covering.setZones', {
      roomId,
      zones: [
        { typeId: a, top: 1000 },
        { typeId: null, top: null },
      ],
    });
    expect(fails(f, 'coveringType.delete', { typeId: a })).toMatch(/náhradu/);
    expect(fails(f, 'coveringType.delete', { typeId: a, replacementId: a })).toMatch(/nesmí/);
    f.run('coveringType.delete', { typeId: a, replacementId: b });
    const c = f.model.rooms[roomId]!.coverings!;
    expect([c.floor, c.wallZones?.[0]?.typeId]).toEqual([b, b]);
    f.run('coveringType.delete', { typeId: b, replacementId: null });
    expect(f.model.rooms[roomId]!.coverings?.floor).toBeNull();
    const [free] = f.run('coveringType.create', { name: 'Nepoužitý', kind: 'paint' });
    f.run('coveringType.delete', { typeId: free });
    expect(f.model.coveringTypes[free!]).toBeUndefined();
  });

  it('rozhodnuti-prvky-stavby / 9: každá změna typu je jeden krok Zpět', () => {
    const f = fixture();
    const [a] = f.run('coveringType.create', { name: 'Obklad', kind: 'tiling' });
    f.run('coveringType.update', { typeId: a, name: 'Obklad 2' });
    f.editor.undo();
    expect(f.model.coveringTypes[a!]?.name).toBe('Obklad');
  });
});

describe('rozhodnuti-prvky-stavby / 9: kontrola kroku – druhy podle místa a formát', () => {
  it('rozhodnuti-prvky-stavby / 9: náhrada při smazání musí patřit na stejná místa (podlaha ≠ malba)', () => {
    const f = fixture();
    const roomId = roomWith(f);
    const [a] = f.run('coveringType.create', { name: 'Dlažba A', kind: 'floor-tiles' });
    f.run('covering.assign', { roomId, place: 'floor', typeId: a });
    expect(fails(f, 'coveringType.delete', { typeId: a, replacementId: 'cov-paint-white' })).toMatch(
      /nepatří/,
    );
    f.run('coveringType.delete', { typeId: a, replacementId: 'cov-skim-grey' });
    expect(f.model.rooms[roomId]!.coverings?.floor).toBe('cov-skim-grey');
  });

  it('rozhodnuti-prvky-stavby / 9: formát musí být kladný a natočení v mezích', () => {
    const f = fixture();
    const [a] = f.run('coveringType.create', { name: 'Obklad', kind: 'tiling' });
    expect(fails(f, 'coveringType.update', { typeId: a, tile: { rotation: 400 } })).not.toBe('');
    expect(fails(f, 'coveringType.update', { typeId: a, tile: { width: 0 } })).not.toBe('');
  });
});
