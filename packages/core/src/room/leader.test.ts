import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cleanElbows, leaderStart } from './leader.ts';
import { projectV59toV60 } from './migrate-v59.ts';

const ROLE = 'odkaz popisky místnosti';

/** Malá místnost (WC 1200 × 1500 mezi líci) a razítko posunuté vedle. */
const setup = () => {
  const f = fixture();
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(1500, 1800),
  });
  const [id] = f.run('room.create', { storeyId: f.storeyId, point: vec(750, 900), name: 'WC' });
  return { f, id: id as string };
};
const leader = (f: Fixture, id: string) =>
  drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id && p.source.role === ROLE);
const line = (ps: Primitive[]) => {
  const l = ps.find((p) => p.kind === 'line' && !p.closed);
  return l?.kind === 'line' ? l.points : [];
};
const room = (f: Fixture, id: string) => f.model.rooms[id];

describe('pokyn uživatele 2026-11-30 / popiska místnosti: odkazová čára', () => {
  it('začátek na okraji razítka na spojnici se středem bloku, ne přes text', () => {
    const box = { c: vec(0, 0), halfW: 100, halfH: 50 };
    expect(leaderStart(box, vec(1000, 0), 0)).toEqual(vec(100, 0));
    expect(leaderStart(box, vec(1000, -1000), 0)).toEqual(vec(50, -50));
    expect(leaderStart(box, vec(0, 800), 10)).toEqual(vec(0, 60));
    expect(leaderStart(box, vec(1000, -900), 0, true)).toEqual(vec(100, 0));
  });

  it('lom v přímce se sousedy se zruší (Revit: srovnaný lom zmizí)', () => {
    expect(cleanElbows(vec(0, 0), [vec(500, 0.3)], vec(1000, 0))).toEqual([]);
    expect(cleanElbows(vec(0, 0), [vec(500, 0), vec(500, 0.4)], vec(500, 500))).toHaveLength(1);
    expect(cleanElbows(vec(0, 0), [vec(500, 0)], vec(500, 500))).toEqual([vec(500, 0)]);
  });

  it('výchozí stav bez čáry; zapnutí = rovná čára od razítka do bodu uvnitř s tečkou (ISO 128-22)', () => {
    const { f, id } = setup();
    expect(leader(f, id)).toEqual([]);
    f.run('room.update', { roomId: id, stampAt: vec(750, 900) });
    f.run('room.setTagLeader', { roomIds: [id], on: true });
    f.run('room.update', { roomId: id, stampAt: vec(3000, 900) });
    const ps = leader(f, id);
    const pts = line(ps);
    expect(pts).toHaveLength(2);
    expect(pts[1]).toEqual(vec(750, 900));
    expect((pts[0]?.x ?? 0) < 3000 && (pts[0]?.y ?? 0) === 900).toBe(true);
    expect(ps.some((p) => p.kind === 'fill')).toBe(true);
  });

  it('posun razítka mimo obrys čáru zapne sám; uvnitř ne; vypnutá zůstane vypnutá při jiné úpravě', () => {
    const { f, id } = setup();
    f.run('room.update', { roomId: id, stampAt: vec(800, 1000) });
    expect(room(f, id)?.tagLeader).toBeUndefined();
    f.run('room.update', { roomId: id, stampAt: vec(3000, 2500) });
    expect(room(f, id)?.tagLeader).toEqual({ elbows: [] });
    f.run('room.setTagLeader', { roomIds: [id], on: false });
    f.run('room.update', { roomId: id, name: 'Komora' });
    expect(room(f, id)?.tagLeader).toBeUndefined();
  });

  it('lomená čára: přidat lom, táhnout lom a konec, odebrat lom; šipka a bez zakončení', () => {
    const { f, id } = setup();
    f.run('room.update', { roomId: id, stampAt: vec(3000, 2500) });
    f.run('room.addTagLeaderElbow', { roomId: id, segment: 0, point: vec(2000, 2500) });
    expect(line(leader(f, id))).toHaveLength(3);
    f.run('room.moveTagLeaderPoint', { roomId: id, index: 0, point: vec(1800, 2400) });
    f.run('room.moveTagLeaderPoint', { roomId: id, index: 1, point: vec(600, 700) });
    expect(room(f, id)?.tagLeader).toEqual({ elbows: [vec(1800, 2400)], end: vec(600, 700) });
    f.run('room.removeTagLeaderElbow', { roomId: id, index: 0 });
    expect(line(leader(f, id))).toHaveLength(2);
    f.run('room.setTagLeader', { roomIds: [id], endMark: 'none', end: null });
    expect(leader(f, id).filter((p) => p.kind === 'fill')).toEqual([]);
    expect(line(leader(f, id))[1]).toEqual(vec(750, 900));
    expect(() => f.run('room.removeTagLeaderElbow', { roomId: id, index: 0 })).toThrow();
  });

  it('položka stylu „Odkaz popisky místnosti“ čáru hromadně skryje', () => {
    const { f, id } = setup();
    f.run('room.update', { roomId: id, stampAt: vec(3000, 2500) });
    expect(leader(f, id).length).toBeGreaterThan(0);
    f.run('view.setParts', { viewId: f.viewId, parts: { 'room.tagLeader': false } });
    expect(leader(f, id)).toEqual([]);
  });

  it('přesun místnosti posune i body lomu a volný konec', () => {
    const { f, id } = setup();
    f.run('room.setTagLeader', { roomIds: [id], on: true, elbows: [vec(2000, 2000)], end: vec(700, 800) });
    f.run('selection.move', { roomIds: [id], vector: { x: 100, y: 0 } });
    expect(room(f, id)?.tagLeader).toEqual({ elbows: [vec(2100, 2000)], end: vec(800, 800) });
  });

  it('migrace 59 → 60: platná čára zůstane, poškozená se smaže', () => {
    const out = projectV59toV60({
      rooms: { a: { id: 'a', tagLeader: { elbows: [] } }, b: { id: 'b', tagLeader: { x: 1 } } },
    }) as { rooms: Record<string, { tagLeader?: unknown }> };
    expect(out.rooms['a']?.tagLeader).toEqual({ elbows: [] });
    expect(out.rooms['b']?.tagLeader).toBeUndefined();
  });
});
