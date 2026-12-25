import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

/** Malé WC, razítko šikmo vedle; obsah razítka (počet řádků) podle stylu pohledu. */
function setup(fields: string[]) {
  const f = fixture();
  const typeId = f.type('Zdivo 300');
  f.run('wall.rectangle', { storeyId: f.storeyId, typeId, a: vec(0, 0), b: vec(1500, 1800) });
  const [id] = f.run('room.create', { storeyId: f.storeyId, point: vec(750, 900), name: 'WC' });
  const styleId = f.model.views[f.viewId]?.styleId as string;
  f.run('display.setItems', { styleId, items: { 'room.stamp': { options: { fields } } } });
  f.run('room.update', { roomId: id, stampAt: vec(3000, -2000) });
  return { f, id: id as string };
}
const C = vec(3000, -2000);
const leaderPts = (f: Fixture, id: string): Vec2[] => {
  const l = drawView(f.model, f.viewId).primitives.find(
    (p) => p.source.elementId === id && p.source.role === 'odkaz popisky místnosti' && p.kind === 'line',
  );
  return l?.kind === 'line' ? [...l.points] : [];
};
/** Vzdálenost bodu c od přímky a–b (mm). */
const offLine = (a: Vec2, b: Vec2, c: Vec2) =>
  Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y);

const ONE = ['name'];
const MANY = ['number', 'name', 'area', 'perimeter', 'height'];

describe('připomínka uživatele 2026-11-30 / popiska místnosti: odkazová čára míří na střed celé popisky', () => {
  it.each([
    ['1 řádek', ONE],
    ['5 řádků', MANY],
  ])('rovná čára (%s): prodloužení čáry prochází středem bloku popisky', (_n, fields) => {
    const { f, id } = setup(fields);
    const [start, end] = leaderPts(f, id) as [Vec2, Vec2];
    expect(offLine(start, end, C)).toBeLessThan(1);
    // Začátek leží mezi středem a koncem (na okraji bloku, ne přes text).
    expect(Math.hypot(start.x - C.x, start.y - C.y)).toBeGreaterThan(50);
  });

  it('více řádků = vyšší blok: rovná čára začíná dál od středu (počítá se z řádků, nic se neukládá)', () => {
    const one = setup(ONE);
    const many = setup(MANY);
    const d = (s: { f: Fixture; id: string }) => {
      const p = leaderPts(s.f, s.id)[0] as Vec2;
      return Math.hypot(p.x - C.x, p.y - C.y);
    };
    expect(d(many)).toBeGreaterThan(d(one));
    expect(one.f.model.rooms[one.id]?.tagLeader).toEqual({ elbows: [] });
  });

  it.each([
    ['1 řádek', ONE],
    ['5 řádků', MANY],
  ])('lomená čára (%s): poslední úsek přijde na bok bloku ve výšce jeho středu', (_n, fields) => {
    const { f, id } = setup(fields);
    f.run('room.addTagLeaderElbow', { roomId: id, segment: 0, point: vec(1800, -1500) });
    const [start] = leaderPts(f, id) as [Vec2];
    expect(start.y).toBeCloseTo(C.y, 6);
    expect(start.x).toBeLessThan(C.x);
  });
});
