// Výběr rámečkem vrací výběr se stejnými klíči jako přesun a kopie (`SELECTION_KEYS`) pro všechny druhy,
// které jdou v půdorysu vybrat (revize 07-4): dřív jen 7 druhů, zbytek si muselo doplnit rozhraní.
import { describe, expect, it } from 'vitest';
import { electroTypeId } from '../electro/library.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { ELEMENT_KINDS, rulesFor } from '../rules/cross-rules.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { SELECTION_KEYS, type SelectionKey } from '../transform/types.ts';
import { ALL_CATEGORIES, BOX_PICKERS, boxSelect, type Rect } from './box.ts';

const ALL: Rect = { x0: -5000, y0: -5000, x1: 20000, y1: 20000 };
const view = (f: Fixture) => f.model.views[f.viewId]!;
const one = (
  f: Fixture,
  part: 'stairs' | 'railings' | 'electroElements' | 'drafts' | 'planLevelDims' | 'sections',
) => Object.keys(f.model[part])[0] as Id;

/** Podlaží, na kterém je od každého druhu s klíčem výběru právě jeden kus (stěny čtyři). */
function scene() {
  const f = fixture();
  const storeyId = f.storeyId;
  f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Elektro') });
  const walls = f.run('wall.rectangle', {
    storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(9000, 6000),
  });
  const wall = walls[0] as Id;
  f.run('opening.create', { wallId: wall, offset: 1500, width: 1000, height: 1250, sill: 900 });
  const slabType = Object.values(f.model.slabTypes)[0]?.id;
  const [slab] = f.run('slab.create', {
    storeyId,
    typeId: slabType,
    rect: { a: vec(0, 0), b: vec(9000, 6000) },
  });
  const hole = [vec(7000, 4000), vec(8000, 4000), vec(8000, 5000), vec(7000, 5000)];
  f.run('slabOpening.create', { storeyId, outline: hole, slabIds: [slab] });
  f.run('room.create', { storeyId, point: vec(4500, 3000) });
  const roofType = Object.values(f.model.roofTypes)[0]?.id;
  f.run('roof.create', { storeyId, typeId: roofType, rect: { a: vec(0, 0), b: vec(9000, 6000) } });
  f.run('beam.create', {
    storeyId,
    role: 'purlin',
    start: { x: 0, y: 3000, z: 2500 },
    end: { x: 9000, y: 3000, z: 2500 },
  });
  f.run('stair.createPreset', { storeyId, shape: 'straight', origin: vec(1200, 1500), width: 1000 });
  f.run('railing.create', {
    storeyId,
    segments: [{ kind: 'free', points: [vec(6000, 1000), vec(8000, 1000)] }],
  });
  f.run('electro.create', { typeId: electroTypeId('lamp'), storeyId, point: vec(4500, 3000) });
  f.run('dimension.create', { kind: 'length', ref: { wallId: wall, face: 'ref' }, viewId: f.viewId });
  f.run('planLevelDim.create', { storeyId, point: vec(2000, 4500) });
  f.run('draft.create', { storeyId, shape: { kind: 'line', a: vec(500, 5000), b: vec(2500, 5000) } });
  const [section] = f.run('section.create', { start: vec(-1000, 2000), end: vec(10000, 2000) });
  return Object.assign(f, { section: section as Id });
}

describe('revize 07-4: výběr rámečkem vrací všechny druhy pod klíči SELECTION_KEYS', () => {
  it('revize 07-4: každý klíč výběru má v registru „obrys pro výběr“ a výsledek má právě tyto klíče', () => {
    expect(Object.keys(BOX_PICKERS).sort()).toEqual([...SELECTION_KEYS].sort());
    const f = fixture();
    expect(Object.keys(boxSelect(f.model, view(f), ALL, false)).sort()).toEqual([...SELECTION_KEYS].sort());
  });

  it('revize 07-4: rámeček přes celé podlaží vybere od každého druhu, který jde vybrat, jeho prvky', () => {
    const f = scene();
    const got = boxSelect(f.model, view(f), ALL, false);
    const count = (k: SelectionKey) => got[k].length;
    // Řezy: ruční řez a čtyři automatické pohledy kolem budovy (značky 1–4).
    const expected = (key: SelectionKey) => (key === 'wallIds' ? 4 : key === 'sectionIds' ? 5 : 1);
    for (const key of SELECTION_KEYS) expect(count(key), key).toBe(expected(key));
    expect(got.sectionIds).toContain(f.section);
    // Každé id patří druhu svého klíče.
    for (const kind of ELEMENT_KINDS) {
      const key = rulesFor(kind).selectionKey;
      if (!key) continue;
      const part = f.model[rulesFor(kind).part] as Record<Id, unknown>;
      for (const id of got[key]) expect(part[id], `${key} ${id}`).toBeTruthy();
    }
  });

  it('revize 07-4: zleva doprava jen celé prvky, zprava doleva i protnuté (schodiště, zábradlí, řez, 2D kresba)', () => {
    const f = scene();
    // Úzký svislý pruh přes půlku schodiště, zábradlí, čáru řezu i 2D kresbu.
    const cases: [SelectionKey, Rect, Id][] = [
      ['stairIds', { x0: 1300, y0: 1400, x1: 1600, y1: 1900 }, one(f, 'stairs')],
      ['railingIds', { x0: 6500, y0: 900, x1: 7000, y1: 1100 }, one(f, 'railings')],
      ['sectionIds', { x0: 4000, y0: 1950, x1: 4200, y1: 2050 }, f.section],
      ['draftIds', { x0: 1000, y0: 4900, x1: 1200, y1: 5100 }, one(f, 'drafts')],
    ];
    for (const [key, r, id] of cases) {
      expect(boxSelect(f.model, view(f), r, true)[key], `${key} protnuté`).toEqual([id]);
      expect(boxSelect(f.model, view(f), r, false)[key], `${key} celé`).toEqual([]);
    }
    // Elektro značka a výšková kóta: bod uvnitř rámečku.
    const lamp = { x0: 4300, y0: 2800, x1: 4700, y1: 3200 };
    expect(boxSelect(f.model, view(f), lamp, false).electroIds).toEqual([one(f, 'electroElements')]);
    const level = { x0: 1000, y0: 3500, x1: 3500, y1: 5500 };
    expect(boxSelect(f.model, view(f), level, true).planLevelDimIds).toEqual([one(f, 'planLevelDims')]);
  });

  it('revize 07-4: skrytý prvek, zamčená vrstva a vypnutý filtr kategorie se nevyberou', () => {
    const f = scene();
    const stair = one(f, 'stairs');
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [stair, one(f, 'electroElements')] });
    const hidden = boxSelect(f.model, view(f), ALL, false);
    expect([hidden.stairIds, hidden.electroIds]).toEqual([[], []]);
    expect(hidden.railingIds).toHaveLength(1);
    f.run('view.unhideElements', { viewId: f.viewId });
    const off = { ...ALL_CATEGORIES, walls: false, dimensions: false };
    const noWalls = boxSelect(f.model, view(f), ALL, false, off);
    const filtered = [noWalls.wallIds, noWalls.openingIds, noWalls.dimensionIds, noWalls.planLevelDimIds];
    expect(filtered).toEqual([[], [], [], []]);
    expect([noWalls.stairIds.length, noWalls.railingIds.length, noWalls.roofIds.length]).toEqual([1, 1, 1]);
    // Zamčená vrstva schodišť a zábradlí: nevybere se ani jedno, střecha ano.
    const layerId = Object.values(f.model.display.layers).find((l) => l.categories.includes('stair'))!.id;
    f.run('view.setLayerState', { viewId: f.viewId, layerId, locked: true });
    const locked = boxSelect(f.model, view(f), ALL, false);
    expect([locked.stairIds, locked.roofIds.length]).toEqual([[], 1]);
  });
});
