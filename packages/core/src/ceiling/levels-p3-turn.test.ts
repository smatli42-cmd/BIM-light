// Úrovně podhledu při otočení a zrcadlení místnosti, posunu v řezu a pod šikminou (kontrola rozdílu P3).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { ceilingEdges } from './edges.ts';
import { boxOf } from './level-box.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P3';

function island(create: Record<string, unknown> = {}) {
  const t = flat();
  const ceilingId = t.add({ clearHeight: 2650, ...create });
  const [levelId] = t.f.run('ceiling.addLevel', {
    ceilingId,
    kind: 'island',
    center: vec(1900, 2300),
    width: 1800,
    depth: 900,
    clearHeight: 2400,
  }) as [Id];
  const shape = () => {
    const l = t.f.model.ceilings[ceilingId]?.levels?.find((x) => x.id === levelId);
    const b = boxOf(l?.shape.kind === 'own' ? l.shape.points : []);
    return [b.x0, b.y0, b.x1, b.y1].map(Math.round);
  };
  return { ...t, ceilingId, levelId, shape };
}

const wallType = (t: ReturnType<typeof flat>) => {
  const w = t.f.model.elements[t.walls[0] as Id];
  return w?.category === 'wall' ? w.typeId : '';
};

const START = [1000, 1850, 2800, 2750];
const turn = { rotate: { center: vec(0, 0), angleDeg: 90 } };

describe(`${P}: úrovně jdou s celou místností`, () => {
  it(`${P}: otočená a zrcadlená místnost vezme úrovně s sebou, i když podhled vybraný není`, () => {
    for (const ceiling of [true, false]) {
      const t = island();
      const sel = { wallIds: t.walls, roomIds: [t.roomId], ...(ceiling && { ceilingIds: [t.ceilingId] }) };
      t.f.run('selection.transform', { ...sel, ...turn });
      expect(t.shape()).toEqual([-2750, 1000, -1850, 2800]);
      t.f.run('selection.transform', { ...sel, mirror: { a: vec(0, 0), b: vec(0, 1000) } });
      expect(t.shape()).toEqual([1850, 1000, 2750, 2800]);
    }
  });

  it(`${P}: cizí nebo jen jedna stěna ve výběru úrovně neotočí`, () => {
    const t = island();
    const [other] = t.f.run('wall.create', {
      storeyId: t.f.storeyId,
      typeId: wallType(t),
      path: { kind: 'line', start: vec(20000, 0), end: vec(23000, 0) },
    });
    t.f.run('selection.transform', { wallIds: [other], ceilingIds: [t.ceilingId], ...turn });
    expect(t.shape()).toEqual(START);
  });

  it(`${P}: posun stěn i podhledu zároveň do strany a nahoru vezme úrovně do strany`, () => {
    const t = island();
    t.f.run('selection.move', {
      wallIds: t.walls,
      roomIds: [t.roomId],
      ceilingIds: [t.ceilingId],
      vector: { x: 500, y: 0, z: -50 },
    });
    expect(t.shape()).toEqual([1500, 1850, 3300, 2750]);
  });

  it(`${P}: posun cizí stěny s podhledem ohlásí, že podhled zůstal na místě`, () => {
    const t = island();
    const [other] = t.f.run('wall.create', {
      storeyId: t.f.storeyId,
      typeId: wallType(t),
      path: { kind: 'line', start: vec(20000, 0), end: vec(23000, 0) },
    });
    const v = { x: 500, y: 0 };
    const move = (wallIds: readonly unknown[]) =>
      t.f.editor.execute('selection.move', { wallIds, ceilingIds: [t.ceilingId], vector: v });
    expect(move([other])).toMatchObject({ ok: true, notes: [expect.stringContaining('zůstal na místě')] });
    expect(JSON.stringify(move(t.walls))).not.toContain('zůstal na místě');
  });

  it(`${P}: kde je konstrukce níž než podhled, volný okraj čelo nemá`, () => {
    const t = island({ points: box(0, 200, 7200, 5000) });
    const free = () => ceilingEdges(t.f.model, t.ceiling(t.ceilingId)).filter((e) => !e.upper).length;
    expect(free()).toBe(1);
    const type = Object.values(t.f.model.slabTypes).find((x) => x.loadBearing)?.id;
    const outline = box(-300, -300, 7500, 200);
    t.f.run('slab.create', { storeyId: t.f.storeyId, typeId: type, outline, topOffset: 2700 });
    expect(free()).toBe(0);
  });
});
