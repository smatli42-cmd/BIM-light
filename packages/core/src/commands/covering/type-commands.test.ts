import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { coveringTile } from '../../covering/look.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { tileLookOf } from '../../testing/tile-look.ts';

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
  it('rozhodnuti-prvky-stavby / 9 (Rozhodl Code 24): stěrka bez formátu, obklad s formátem, vazbou a natočením z povrchu', () => {
    const f = fixture();
    const [skim] = f.run('coveringType.create', { name: 'Stěrka', kind: 'skim' });
    expect(coveringTile(f.model, f.model.coveringTypes[skim!]!)).toBeNull();
    const look = tileLookOf(f, { width: 200, height: 100, joint: 2, bond: 'half', rotation: 45 });
    const [tile] = f.run('coveringType.create', { name: 'Obklad', kind: 'tiling', appearanceId: look });
    const of = () => coveringTile(f.model, f.model.coveringTypes[tile!]!);
    expect(of()).toMatchObject({ width: 200, bond: 'half', rotation: 45, align: 'corner' });
    f.run('appearance.update', { appearanceId: look, format: { bond: 'third' } });
    expect(of()).toMatchObject({ width: 200, bond: 'third', rotation: 45 });
    f.run('coveringType.update', { typeId: tile, align: 'center' });
    expect(of()?.align).toBe('center');
    expect(fails(f, 'coveringType.update', { typeId: tile, appearanceId: 'povrch.malba-bila' })).toMatch(
      /šrafou z dílců/,
    );
    expect(
      fails(f, 'coveringType.create', { name: 'Holý obklad', kind: 'tiling', appearanceId: null }),
    ).toMatch(/šrafou z dílců/);
  });

  it('rozhodnuti-prvky-stavby / 9 (Rozhodl Code 24): nový obklad, dlažba a sokl bez povrchu dostanou výchozí povrch druhu', () => {
    const f = fixture();
    const look = (kind: string) => {
      const [id] = f.run('coveringType.create', { name: `Nový ${kind}`, kind });
      return f.model.coveringTypes[id!]!.appearanceId;
    };
    expect(look('tiling')).toBe('povrch.obklad-300x600-bily');
    expect(look('floor-tiles')).toBe('povrch.dlazba-600-seda');
    expect(look('skirting')).toBe('povrch.sokl-600x80-sedy');
    expect(look('paint')).toBeUndefined();
    expect(f.model.display.appearances?.['povrch.obklad-300x600-bily']).toBeDefined();
  });

  it('rozhodnuti-prvky-stavby / 9 (Rozhodl Code 24): podhled je hladký, s povrchem z dílců kazetový', () => {
    const f = fixture();
    const [c] = f.run('coveringType.create', {
      name: 'SDK',
      kind: 'ceiling',
      appearanceId: 'povrch.sadrokarton',
    });
    expect(coveringTile(f.model, f.model.coveringTypes[c!]!)).toBeNull();
    f.run('coveringType.update', { typeId: c, appearanceId: 'povrch.kazety-600' });
    expect(coveringTile(f.model, f.model.coveringTypes[c!]!)?.width).toBe(600);
    f.run('coveringType.update', { typeId: c, appearanceId: 'povrch.sadrokarton' });
    expect(coveringTile(f.model, f.model.coveringTypes[c!]!)).toBeNull();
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
    const [a] = f.run('coveringType.create', {
      name: 'Obklad',
      kind: 'tiling',
      appearanceId: 'povrch.obklad-metro',
    });
    f.run('coveringType.update', { typeId: a, name: 'Obklad 2' });
    f.editor.undo();
    expect(f.model.coveringTypes[a!]?.name).toBe('Obklad');
  });
});

describe('rozhodnuti-prvky-stavby / 9: kontrola kroku – druhy podle místa a formát', () => {
  it('rozhodnuti-prvky-stavby / 9: náhrada při smazání musí patřit na stejná místa (podlaha ≠ malba)', () => {
    const f = fixture();
    const roomId = roomWith(f);
    const [a] = f.run('coveringType.create', {
      name: 'Dlažba A',
      kind: 'floor-tiles',
      appearanceId: 'povrch.dlazba-300',
    });
    f.run('covering.assign', { roomId, place: 'floor', typeId: a });
    expect(fails(f, 'coveringType.delete', { typeId: a, replacementId: 'cov-paint-white' })).toMatch(
      /nepatří/,
    );
    f.run('coveringType.delete', { typeId: a, replacementId: 'cov-skim-grey' });
    expect(f.model.rooms[roomId]!.coverings?.floor).toBe('cov-skim-grey');
  });

  it('rozhodnuti-prvky-stavby / 9 (Rozhodl Code 24): formát povrchu musí být kladný a natočení v mezích', () => {
    const f = fixture();
    const look = tileLookOf(f, { width: 300, height: 300, joint: 2 });
    expect(fails(f, 'appearance.update', { appearanceId: look, angle: 400 })).not.toBe('');
    expect(fails(f, 'appearance.update', { appearanceId: look, format: { width: 0 } })).not.toBe('');
  });
});
