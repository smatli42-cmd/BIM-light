// Skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08, STAV-povrchy): omítka a dlažba zadané dvakrát
// jsou upozornění (ne chyba), podlaha místnosti = deska se skladbou, nášlapná vrstva = horní vrstva povrch.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { finishWarnings } from './finish-check.ts';
import { floorTopText, roomFloor } from './room-finish.ts';

const slabType = (f: Fixture, name: string) =>
  Object.values(f.model.slabTypes).find((t) => t.name === name)!.id;
const material = (f: Fixture, name: string) =>
  Object.values(f.model.materials).find((m) => m.name === name)!.id;

function room(wallType: string) {
  const f = fixture();
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type(wallType),
    a: vec(0, 0),
    b: vec(4000, 3000),
  });
  const id = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500), name: 'Koupelna' })[0]!;
  return { f, id };
}

/** Podlaha s nášlapnou vrstvou: kopie „Podlaha anhydrit 150“ + dlažba 10 mm navrch. */
function tiledFloor(f: Fixture, roomId: string, top = 'Dlažba keramická šedá') {
  const [t] = f.run('slabType.duplicate', {
    typeId: slabType(f, 'Podlaha anhydrit 150'),
    name: 'Podlaha s dlažbou',
    ownComposition: true,
  });
  f.run('slabType.addLayer', {
    typeId: t,
    layer: { materialId: material(f, top), thickness: 10, function: 'finish' },
  });
  f.run('slab.create', { storeyId: f.storeyId, typeId: t, roomId });
}

const codes = (f: Fixture, id: string) => finishWarnings(f.model, f.model.rooms[id]!).map((w) => w.code);

describe('STAV-povrchy / skladba × úprava 2: omítka zadaná dvakrát', () => {
  it('úprava „omítka“ na stěně s omítkou ve skladbě = upozornění u každé stěny', () => {
    const { f, id } = room('Nosná zeď 330');
    f.run('covering.assign', { roomId: id, place: 'walls', typeId: 'cov-plaster' });
    const w = finishWarnings(f.model, f.model.rooms[id]!);
    expect(w).toHaveLength(4);
    expect(w[0]).toMatchObject({ code: 'plaster-twice', place: 'wall', typeId: 'cov-plaster' });
    expect(w[0]!.message).toContain('Omítka zadaná dvakrát');
  });

  it('fronta R1208-1: omítka jen v soklu se netýká zóny nad ním', () => {
    const { f, id } = room('Zdivo 300');
    const typeId = f.type('Zdivo 300');
    f.run('wallType.addBand', { typeId, height: 300 });
    const layer = { materialId: material(f, 'Omítka'), thickness: 10, function: 'finish' };
    f.run('wallType.addLayer', { typeId, bandIndex: 0, layer, index: 0 });
    f.run('covering.assign', { roomId: id, place: 'walls', typeId: 'cov-plaster' });
    expect(codes(f, id)).toEqual(Array(4).fill('plaster-twice'));
    f.run('covering.setZones', {
      roomId: id,
      zones: [
        { typeId: 'cov-paint-white', top: 300 },
        { typeId: 'cov-plaster', top: null },
      ],
    });
    expect(codes(f, id)).toEqual([]);
  });

  it.each([
    ['Omítka štuková', 4],
    ['Malba bílá', 0],
  ])('fronta R1208-2: vrstva stěny „%s“ z materiálů úprav = upozornění %i×', (name, count) => {
    const { f, id } = room('Zdivo 300');
    const layer = { materialId: material(f, name), thickness: 10, function: 'finish' };
    f.run('wallType.addLayer', { typeId: f.type('Zdivo 300'), layer, index: 0 });
    f.run('covering.assign', { roomId: id, place: 'walls', typeId: 'cov-plaster' });
    expect(codes(f, id)).toEqual(Array(count).fill('plaster-twice'));
  });

  it('malba na omítnuté stěně, nebo omítka na stěně bez omítky ve skladbě = bez upozornění', () => {
    const a = room('Nosná zeď 330');
    a.f.run('covering.assign', { roomId: a.id, place: 'walls', typeId: 'cov-paint-white' });
    expect(codes(a.f, a.id)).toEqual([]);
    const b = room('Zdivo 300');
    b.f.run('covering.assign', { roomId: b.id, place: 'walls', typeId: 'cov-plaster' });
    expect(codes(b.f, b.id)).toEqual([]);
  });

  it('dívá se na stranu líce v místnosti: omítka jen na protější straně skladby se nehlásí', () => {
    const { f, id } = room('Nosná zeď 330');
    const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!;
    const t = f.model.wallTypes[wall.typeId]!;
    const layers = t.bands[0]!.layers;
    const sides = finishWarnings(f.model, f.model.rooms[id]!).map((w) => w.side);
    expect(sides).toEqual([]);
    expect(layers[0]!.function).toBe('finish');
    f.run('covering.assign', { roomId: id, place: 'walls', typeId: 'cov-plaster' });
    const inRoom = finishWarnings(f.model, f.model.rooms[id]!).find((w) => w.wallId === wall.id)!.side!;
    // Odebrat omítku na straně do místnosti: upozornění zmizí (druhá strana omítku má dál).
    const index = inRoom === 'ref' ? 0 : layers.length - 1;
    f.run('wallType.removeLayer', { typeId: t.id, bandIndex: 0, layerIndex: index });
    expect(finishWarnings(f.model, f.model.rooms[id]!).some((w) => w.wallId === wall.id)).toBe(false);
  });
});

describe('STAV-povrchy / skladba × úprava 3: dlažba zadaná dvakrát', () => {
  it('dlažba bez desky podlahy, nebo nad skladbou bez nášlapné vrstvy = upozornění', () => {
    const { f, id } = room('Zdivo 300');
    f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-floor-tiles-600' });
    expect(codes(f, id)).toEqual(['floor-no-slab']);
    f.run('slab.create', { storeyId: f.storeyId, typeId: slabType(f, 'Podlaha anhydrit 150'), roomId: id });
    expect(codes(f, id)).toEqual(['floor-no-top']);
    expect(roomFloor(f.model, f.model.rooms[id]!)?.top).toBeNull();
  });

  it('nášlapná vrstva ze stejného materiálu = v pořádku; jiný materiál = upozornění', () => {
    const { f, id } = room('Zdivo 300');
    f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-floor-tiles-600' });
    tiledFloor(f, id);
    expect(codes(f, id)).toEqual([]);
    expect(floorTopText(f.model, roomFloor(f.model, f.model.rooms[id]!))).toBe('Dlažba keramická šedá 10 mm');
    f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-vinyl-oak' });
    const w = finishWarnings(f.model, f.model.rooms[id]!);
    expect(w.map((x) => x.code)).toEqual(['floor-material']);
    expect(w[0]!.message).toContain('Vinyl dub');
  });

  it('kontrola kroku: ručně kreslená podlaha z jiné varianty se nebere, ze stejného stavu má přednost', () => {
    const { f, id } = room('Zdivo 300');
    f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-floor-tiles-600' });
    const rect = { a: vec(-500, -500), b: vec(4500, 3500) };
    const plain = slabType(f, 'Podlaha anhydrit 150');
    const [old] = f.run('slab.create', { storeyId: f.storeyId, typeId: plain, rect, status: 'existing' });
    const [own] = f.run('slab.create', { storeyId: f.storeyId, typeId: plain, rect });
    const r = f.model.rooms[id]!;
    expect(roomFloor(f.model, r)?.slab.id).toBe(own);
    const other = { kind: 'variant' as const, setId: 's', variantId: 'v' };
    const elements = { ...f.model.elements };
    for (const s of [old!, own!]) elements[s] = { ...elements[s]!, variant: other };
    expect(roomFloor({ ...f.model, elements }, r)).toBeUndefined();
  });

  it('podlaha bez úpravy dlažba / podlahovina (stěrka, nic) se nekontroluje', () => {
    const { f, id } = room('Zdivo 300');
    expect(codes(f, id)).toEqual([]);
    f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-skim-grey' });
    expect(codes(f, id)).toEqual([]);
  });
});
