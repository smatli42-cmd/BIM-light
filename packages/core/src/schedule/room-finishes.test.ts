// Výpis povrchových úprav místností (rozhodnutí uživatele 2026-12-08, základ 8) a kód odstínu typu úpravy:
// řádek = místnost, sloupce z obecného zdroje „místnosti“; odstín NCS / RAL je jen informace.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import { ROOM_FINISHES_SCHEDULE } from './defaults.ts';
import { coveringColor, coveringShade } from '../covering/look.ts';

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

describe('STAV-povrchy / skladba × úprava 4 (Rozhodl Code 24): kód odstínu je u povrchu typu úpravy', () => {
  const paint = (f: ReturnType<typeof fixture>) => f.model.coveringTypes['cov-paint-white']!;
  it('NCS / RAL se u povrchu uloží srovnaný, výrobce a výrobek u typu volně; prázdný text pole odebere', () => {
    const f = fixture();
    f.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: ' ncs  s 0502-Y ' });
    f.run('coveringType.update', {
      typeId: 'cov-paint-white',
      manufacturer: 'Barvy Vzor',
      product: 'Interiér Plus',
    });
    expect(coveringShade(f.model, paint(f))).toBe('NCS s 0502-Y');
    expect(paint(f)).toMatchObject({ manufacturer: 'Barvy Vzor', product: 'Interiér Plus' });
    f.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'RAL9010' });
    f.run('coveringType.update', { typeId: 'cov-paint-white', product: '' });
    expect(coveringShade(f.model, paint(f))).toBe('RAL 9010');
    expect('product' in paint(f)).toBe(false);
    expect(paint(f).manufacturer).toBe('Barvy Vzor');
  });

  it('jiný systém než NCS / RAL je chyba; kód odstínu nemění barvu povrchu', () => {
    const f = fixture();
    const r = f.editor.execute('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'bílá' });
    expect(r.ok).toBe(false);
    const before = coveringColor(f.model, paint(f));
    f.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'RAL 9016' });
    expect(coveringColor(f.model, paint(f))).toBe(before);
  });

  it('kopie typu sdílí povrch, takže má stejný kód odstínu', () => {
    const f = fixture();
    f.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'NCS S 0500-N' });
    const [copy] = f.run('coveringType.duplicate', { typeId: 'cov-paint-white' });
    expect(coveringShade(f.model, f.model.coveringTypes[copy!]!)).toBe('NCS S 0500-N');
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
    f.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'NCS S 0502-Y' });
    f.run('coveringType.update', { typeId: 'cov-paint-white', manufacturer: 'Vzor' });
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
