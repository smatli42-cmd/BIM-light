import { describe, expect, it } from 'vitest';
import { drawView } from '../view/draw-view.ts';
import { fixture, room } from '../testing/fixture.ts';
import { roofUndersideOf, zAt } from '../wall-roof/underside.ts';
import { roomGeometry } from './geometry.ts';
import type { Room } from './types.ts';

const TAN40 = Math.tan((40 * Math.PI) / 180);

/** Podkroví 10 × 6 m (vnitřní líc), sedlová střecha 40°, ref. čára 1000 mm nad podlahou (nadezdívka). */
function attic() {
  const f = fixture();
  room(f, 10000, 6000);
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: -300, y: -300 }, b: { x: 10300, y: 6300 } },
    shape: 'gable',
    slope: 40,
    refOffset: 1000,
  });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: { x: 5000, y: 3000 } });
  const geo = () => roomGeometry(f.model, f.model.rooms[roomId as string] as Room);
  // Spodní líc nad vnitřním lícem okapové stěny (y = 0) a vzdálenost, kde dosáhne výšky z.
  const u0 = Math.min(...roofUndersideOf(f.model, roofId as string).map((p) => zAt(p, { x: 5000, y: 0 })));
  const at = (z: number) => (z - u0) / TAN40;
  return { f, geo, at, roomId: roomId as string };
}

describe('prvky stavby 9 / ČSN 73 4301: podkroví – část se světlou výškou pod 1,30 m se nezapočítá', () => {
  it('ČSN 73 4301: plocha = půdorys bez pruhů pod 1,30 m u obou okapů, objem pod střechou', () => {
    const { geo, at } = attic();
    const g = geo();
    const y1 = at(1300);
    expect(g.floorArea).toBeCloseTo(60e6, -2);
    expect(g.area).toBeCloseTo(10000 * (6000 - 2 * y1), -3);
    expect(g.attic?.lowArea).toBeCloseTo(10000 * 2 * y1, -3);
    expect(g.volume).toBeLessThan(60e6 * 3000);
    expect(g.attic?.minHeight).toBeLessThan(1300);
  });

  it('ČSN 73 4301: čára hranice 1,30 m v půdorysu – dva úseky po délce místnosti, popis h = 1,30', () => {
    const { f, geo, at } = attic();
    const lines = geo().attic?.limitLines ?? [];
    expect(lines).toHaveLength(2);
    const ys = lines.map(([a]) => a.y).sort((a, b) => a - b);
    expect(ys[0]).toBeCloseTo(at(1300), 0);
    expect(ys[1]).toBeCloseTo(6000 - at(1300), 0);
    const prims = drawView(f.model, f.viewId).primitives.filter((p) => p.source?.role === 'čára 1,30 m');
    expect(prims.filter((p) => p.kind === 'line')).toHaveLength(2);
    expect(prims.some((p) => p.kind === 'text' && p.text === 'h = 1,30')).toBe(true);
  });

  it('prvky stavby 9: hranice nastavitelná v projektu (1,20 m) – plocha se přepočítá', () => {
    const { f, geo, at } = attic();
    const before = geo().area;
    f.run('project.setRoomAreaRules', { atticLimit: 1200 });
    expect(geo().area).toBeGreaterThan(before);
    expect(geo().area).toBeCloseTo(10000 * (6000 - 2 * Math.max(0, at(1200))), -3);
    expect(f.editor.execute('project.setRoomAreaRules', { atticLimit: 100 }).ok).toBe(false);
  });

  it('ČSN 73 4301: kontrola – nad aspoň polovinou započítané plochy světlá výška ≥ 2,30 m', () => {
    const { f, geo, at, roomId } = attic();
    const share = (6000 - 2 * at(2300)) / (6000 - 2 * at(1300));
    expect(geo().attic?.highShare).toBeCloseTo(share, 3);
    expect(geo().attic?.lowHeadroom).toBe(share < 0.5);
    // Nízký strop místnosti (2,20 m): nikde ≥ 2,30 m → upozornění.
    f.run('room.update', { roomId, top: { kind: 'height', value: 2200 } });
    expect(geo().attic?.lowHeadroom).toBe(true);
  });

  it('prvky stavby 9: místnost bez střechy nad sebou má plochu beze změny (attic = null)', () => {
    const f = fixture();
    room(f, 4000, 3000);
    const [id] = f.run('room.create', { storeyId: f.storeyId, point: { x: 2000, y: 1500 } });
    const g = roomGeometry(f.model, f.model.rooms[id as string] as Room);
    expect(g.attic).toBeNull();
    expect(g.area).toBe(g.floorArea);
  });
});
