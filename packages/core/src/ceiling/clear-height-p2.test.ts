import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { roomGeometry } from '../room/geometry.ts';
import { stampLines } from '../room/draw.ts';
import { stampLookIn } from '../room/stamp-look.ts';
import { stampValue } from '../room/stamp.ts';
import type { View } from '../view/types.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P2';

describe(`${P}: světlá výška místnosti`, () => {
  it(`${P}: bez podhledu má místnost výšku ke spodnímu líci desky; bez desky a s pevnou výškou se nemění`, () => {
    const a = flat();
    expect(roomGeometry(a.f.model, a.room())).toMatchObject({ height: 2800, structureHeight: 2800 });
    a.f.run('room.update', { roomId: a.roomId, top: { kind: 'height', value: 2700 } });
    expect(roomGeometry(a.f.model, a.room()).height).toBe(2700);
    const b = flat(false);
    expect(roomGeometry(b.f.model, b.room()).height).toBe(b.f.model.storeys[b.f.storeyId]?.height);
  });

  it(`${P}: s podhledem +2,650 píše razítko 2 650 a objem je 95,4 m³`, () => {
    const { f, add, room } = flat();
    add({ clearHeight: 2650 });
    const g = roomGeometry(f.model, room());
    expect([g.height, g.structureHeight]).toEqual([2650, 2800]);
    expect(g.volume / 1e9).toBeCloseTo(95.4, 6);
    expect(stampValue(f.model, room(), g, 'height')).toBe('sv. v. 2 650');
  });

  it(`${P}: výchozí razítko má u místnosti s podhledem za plochou světlou výšku, volba stylu ji vypne`, () => {
    const { f, add, room } = flat();
    const texts = () => {
      const { fields, ceilingHeight } = stampLookIn(f.model, f.model.views[f.viewId] as View, room());
      return stampLines(f.model, room(), roomGeometry(f.model, room()), { fields, ceilingHeight }).map(
        (l) => l.text,
      );
    };
    expect(texts().at(-1)).toBe('36,00 m²');
    add({ clearHeight: 2650 });
    expect(texts().at(-1)).toBe('36,00 m²  sv. v. 2 650');
    const styleId = f.model.views[f.viewId]?.styleId;
    f.run('display.setItems', { styleId, items: { 'room.stamp': { options: { ceilingHeight: false } } } });
    expect(texts().at(-1)).toBe('36,00 m²');
  });

  it(`${P}: malba stěn končí na 2 650 a strop je v ploše podhledu`, () => {
    const { f, add, room } = flat();
    const wallTop = () =>
      roomSurfaces(f.model, room())
        .filter((s) => s.place === 'wall')
        .map((s) => Math.max(...s.polygons.flatMap((p) => p.outer.map((q) => q.y))));
    expect(new Set(wallTop())).toEqual(new Set([2800]));
    add({ clearHeight: 2650 });
    expect(new Set(wallTop())).toEqual(new Set([2650]));
    const ceil = roomSurfaces(f.model, room()).filter((s) => s.place === 'ceiling');
    expect(ceil.map((s) => [s.area, s.frame.kind === 'plane' && s.frame.origin.z])).toEqual([[36e6, 2650]]);
  });

  it(`${P}: podhled nad částí místnosti – objem po částech, malba u stěny končí jen pod ním`, () => {
    const { f, add, room } = flat();
    add({ points: box(0, 0, 3000, 5000), clearHeight: 2500 });
    const g = roomGeometry(f.model, room());
    expect(g.height).toBe(2500);
    expect(stampValue(f.model, room(), g, 'height')).toBe('sv. v. 2 500–2 800');
    expect(g.volume / 1e9).toBeCloseTo(15 * 2.5 + 21 * 2.8, 6);
    const s = roomSurfaces(f.model, room());
    const walls = s.filter((x) => x.place === 'wall').reduce((a, x) => a + x.area, 0);
    // Obvod 24,4 m do 2 800 bez pásu 300 mm nad podhledem (3 + 5 + 3 m).
    expect(walls / 1e6).toBeCloseTo(24.4 * 2.8 - 11 * 0.3, 4);
    const ceil = s.filter((x) => x.place === 'ceiling').map((x) => Math.round(x.area / 1e4) / 100);
    expect(ceil).toEqual([21, 15]);
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
  });

  it(`${P}: skříň ke stropu se dolištuje k podhledu`, () => {
    const { f, add } = flat();
    add({ clearHeight: 2650 });
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(3000, 2000),
      ...{ width: 800, height: 2600, depth: 600, doors: 1 },
    });
    f.run('cabinet.fitFillers', { cabinetId: id, sides: ['top'] });
    expect(f.model.cabinets[id as string]?.boards.find((b) => b.gen === 'filler-t')?.width).toBe(50);
  });

  it(`${P}: smazaný podhled vrátí výšku ke stropu`, () => {
    const { f, add, room } = flat();
    const id = add();
    expect(roomGeometry(f.model, room()).height).toBe(2650);
    f.run('ceiling.delete', { ceilingIds: [id] });
    expect(roomGeometry(f.model, room()).height).toBe(2800);
  });
});
