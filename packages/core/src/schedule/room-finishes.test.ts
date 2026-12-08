// Výpis povrchových úprav místností (rozhodnutí uživatele 2026-12-08, základ 8) a kód odstínu typu úpravy:
// řádek = místnost, sloupce z obecného zdroje „místnosti“; odstín NCS / RAL je jen informace.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import { ROOM_FINISHES_SCHEDULE } from './defaults.ts';

function bathroom() {
  const f = fixture();
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(4000, 3000),
  });
  const id = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Koupelna' })[0]!;
  f.run('covering.setZones', {
    roomId: id,
    zones: [
      { typeId: 'cov-skirting-tiles', top: 80 },
      { typeId: 'cov-tiling-300x600', top: 1500 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-floor-tiles-600' });
  f.run('covering.assign', { roomId: id, place: 'ceiling', typeId: 'cov-paint-white' });
  return { f, id };
}

const row = (f: Fixture) => {
  const t = computeSchedule(f.model, f.model.schedules[ROOM_FINISHES_SCHEDULE.id]!);
  return t.rows.find((r) => r.kind === 'item')!.cells;
};

describe('STAV-povrchy / skladba × úprava 4: kód odstínu u typu úpravy', () => {
  it('NCS / RAL se uloží srovnaný, výrobce a výrobek volně; prázdný text pole odebere', () => {
    const f = fixture();
    f.run('coveringType.update', {
      typeId: 'cov-paint-white',
      shade: ' ncs  s 0502-Y ',
      manufacturer: 'Barvy Vzor',
      product: 'Interiér Plus',
    });
    expect(f.model.coveringTypes['cov-paint-white']).toMatchObject({
      shade: 'NCS s 0502-Y',
      manufacturer: 'Barvy Vzor',
      product: 'Interiér Plus',
    });
    f.run('coveringType.update', { typeId: 'cov-paint-white', shade: 'RAL9010', product: '' });
    const t = f.model.coveringTypes['cov-paint-white']!;
    expect(t.shade).toBe('RAL 9010');
    expect('product' in t).toBe(false);
    expect(t.manufacturer).toBe('Barvy Vzor');
  });

  it('jiný systém než NCS / RAL je chyba; barvu dál dává materiál', () => {
    const f = fixture();
    const r = f.editor.execute('coveringType.update', { typeId: 'cov-paint-white', shade: 'bílá' });
    expect(r.ok).toBe(false);
    const before = f.model.coveringTypes['cov-paint-white']!.materialId;
    f.run('coveringType.update', { typeId: 'cov-paint-white', shade: 'RAL 9016' });
    expect(f.model.coveringTypes['cov-paint-white']!.materialId).toBe(before);
  });

  it('kód odstínu se zachová u kopie typu', () => {
    const f = fixture();
    f.run('coveringType.update', { typeId: 'cov-paint-white', shade: 'NCS S 0500-N' });
    const [copy] = f.run('coveringType.duplicate', { typeId: 'cov-paint-white' });
    expect(f.model.coveringTypes[copy!]!.shade).toBe('NCS S 0500-N');
  });
});

describe('STAV-povrchy / skladba × úprava 5: výpis povrchových úprav místností', () => {
  it('nový projekt má výpis; řádek = místnost s podlahou, soklem, zónami stěn, obkladem a stropem', () => {
    const { f } = bathroom();
    const c = row(f);
    expect(c['number']).toBe('1.01');
    expect(c['name']).toBe('Koupelna');
    expect(c['floorFinish']).toBe('Dlažba 600×600 šedá');
    expect(c['skirting']).toBe('Sokl z dlažby v. 80 mm');
    expect(c['wallZones']).toBe('Sokl z dlažby do 0,08 m, Obklad 300×600 bílý do 1,50 m, Malba bílá');
    expect(c['tileHeight']).toBe('1,50 m');
    expect(c['ceilingFinish']).toBe('Malba bílá');
    expect(c['floorBuildup']).toBe('');
    expect(c['finishCheck']).toBe('bez desky podlahy');
  });

  it('skladba podlahy, nášlapná vrstva, odstín a výrobek; výjimka stěny se ukáže jako „jen některé stěny“', () => {
    const { f, id } = bathroom();
    const floor = Object.values(f.model.slabTypes).find((t) => t.name === 'Podlaha anhydrit 150')!;
    f.run('slab.create', { storeyId: f.storeyId, typeId: floor.id, roomId: id });
    f.run('coveringType.update', { typeId: 'cov-paint-white', shade: 'NCS S 0502-Y', manufacturer: 'Vzor' });
    const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!;
    f.run('covering.setZones', {
      roomId: id,
      wallId: wall.id,
      side: 'ref',
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-skim-grey', top: null },
      ],
    });
    const c = row(f);
    expect(c['floorBuildup']).toBe(`${floor.mark} Podlaha anhydrit 150`);
    expect(c['floorTop']).toBe('');
    expect(c['finishCheck']).toBe('skladba bez nášlapné vrstvy');
    expect(c['shade']).toBe('Malba bílá: NCS S 0502-Y');
    expect(c['product']).toBe('Malba bílá: Vzor');
    expect(c['tileHeight']).toBe('1,50–2,10 m');
    expect(c['wallZones']).toContain('jen některé stěny: Stěrka cementová šedá');
  });

  it('výpis místností bez polí povrchů je nepočítá (žádné upozornění v řádku)', () => {
    const { f } = bathroom();
    const t = computeSchedule(f.model, f.model.schedules['schedule-rooms']!);
    const cells = t.rows.find((r) => r.kind === 'item')!.cells;
    expect('finishCheck' in cells).toBe(false);
  });
});
