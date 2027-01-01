// Nález ze skutečného projektu (vydání 5, bod 6a): nosná vrstva odpojeného vikýře ze stejného materiálu jako vata
// hlavní střechy. Strop nechal z té vrstvy klín se spodní plochou staženou do čáry, její rovina vyšla NaN a místnost
// u boku vikýře ztratila plochu, řez se nevykreslil. Dům je vymyšlený.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Roof } from '../roof/types.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, room } from '../testing/fixture.ts';
import { roofUnderside } from '../wall-roof/underside.ts';
import type { Wall } from '../wall/types.ts';
import { roomGeometry } from './geometry.ts';
import type { Room } from './types.ts';

const P = 'nálezy z praxe 1. 1. 2027 / 6a';
const WOOL = 'Krokve s tepelnou izolací';

/** Valba 22° s vatou 224 + 160, na ní odpojený vikýř 7,7° (SDK 13, vata 253, nosná 180), strop vlevo od jeho boku. */
function house(core: string, longCheeks = false) {
  const f = fixture();
  const { storeyId } = f;
  const layer = (name: string, thickness: number, fn: string) => {
    const materialId = Object.values(f.model.materials).find((m) => m.name === name)!.id;
    return { materialId, thickness, function: fn };
  };
  const cover = [layer('Dřevo', 24, 'finish'), layer('Krytina pálená', 30, 'finish')];
  const inner = [
    layer('Sádrokarton', 13, 'finish'),
    layer(WOOL, 224, 'insulation'),
    layer(WOOL, 160, 'core'),
  ];
  const [mainType] = f.run('roofType.create', { layers: [...inner, ...cover] });
  const [dormerType] = f.run('roofType.create', {
    layers: [
      layer('Sádrokarton', 13, 'finish'),
      layer(WOOL, 253, 'insulation'),
      layer(core, 180, 'core'),
      ...cover,
    ],
  });
  const [ceilingType] = f.run('slabType.create', { slabFunction: 'ceiling', layers: inner });
  room(f, 12000, 9000);
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: mainType, shape: 'hip', slope: 22, refOffset: 1500, overhang: 500 },
    rect: { a: vec(-300, -300), b: vec(12300, 9300) },
  });
  const [dormerId] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: 6000, eaveDistance: 300, width: 4000, frontHeight: 600 },
    ...{ roofTo: 'slope', slope: 7.7, window: false },
  });
  const find = <T>(test: (e: Wall | Roof) => boolean) =>
    Object.values(f.model.elements).filter((e) => test(e as Wall | Roof)) as unknown as T[];
  const [dormerRoof] = find<Roof>((e) => e.category === 'roof' && e.id !== roofId);
  f.run('roof.update', { roofIds: [dormerRoof!.id], typeId: dormerType });
  f.run('dormer.detach', { dormerIds: [dormerId] });
  if (longCheeks) {
    const back = Math.max(...dormerRoof!.outline.map((p) => p.y));
    for (const w of find<Wall>((e) => e.category === 'wall' && !!e.roofBase)) {
      if (w.path.kind !== 'line' || Math.abs(w.path.start.x - w.path.end.x) > 1) continue;
      const end = w.path.start.y > w.path.end.y ? 'start' : 'end';
      const path = { ...w.path, [end]: vec(w.path[end].x, back) };
      f.run('wall.moveEndpoint', { wallId: w.id, end, point: path[end] });
    }
  }
  f.line(vec(7700, 0), vec(7700, 9000));
  const [slabId] = f.run('slab.create', {
    ...{ storeyId, typeId: ceilingType, topOffset: 2997, slabFunction: 'ceiling' },
    rect: { a: vec(0, 0), b: vec(7400, 9000) },
  });
  f.run('slab.joinRoof', { slabId, roofId });
  const roomOf = (x: number) => {
    const [id] = f.run('room.create', {
      storeyId,
      point: vec(x, 5000),
      top: { kind: 'height', value: 4000 },
    });
    return f.model.rooms[id!] as Room;
  };
  return { f, roofs: find<Roof>((e) => e.category === 'roof'), rooms: [roomOf(2000), roomOf(10000)] };
}

describe(`${P}: vikýř se stejným materiálem jako zateplení hlavní střechy`, () => {
  it(`${P}: líce střech mají konečné roviny`, () => {
    const { f, roofs } = house(WOOL);
    const faces = roofs.flatMap((r) => roofUnderside(f.model, r));
    expect(faces.length).toBeGreaterThan(4);
    for (const x of faces) expect(Number.isFinite(x.a + x.b + x.c)).toBe(true);
  });

  it(`${P}: plocha, výška i objem místností jsou stejné jako s jiným materiálem`, () => {
    const [same, other] = [house(WOOL), house('Dřevo')];
    same.rooms.forEach((r, i) => {
      const [g, h] = [roomGeometry(same.f.model, r), roomGeometry(other.f.model, other.rooms[i] as Room)];
      expect(g.state).toBe('ok');
      expect(g.area).toBeGreaterThan(1e7);
      expect(g.area).toBeCloseTo(h.area, -3);
      expect(g.attic?.minHeight).toBeCloseTo(h.attic?.minHeight ?? 0, 0);
    });
  });

  it.each([7000, 7850, 6000])(
    `${P}: řez podél boku vikýře x = %i se vykreslí i s prodlouženými boky`,
    (x) => {
      const { f } = house(WOOL, true);
      const [id] = f.run('section.create', { start: vec(x, -2000), end: vec(x, 11000) });
      const d = drawSection(f.model, id!);
      expect(d.skipped ?? []).toEqual([]);
      expect(d.primitives.length).toBeGreaterThan(50);
    },
  );
});
