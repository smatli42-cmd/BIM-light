// Akceptační list „3D pohled na výkrese“ 1 a 3: kamera uloženého pohledu, hotové směry, velikost na výkrese.
import { describe, expect, it } from 'vitest';
import { must, room, start } from '../../ai/scenario-helpers.ts';
import { sourceBox } from '../../sheet/source.ts';
import { cameraAxes, DIRECTIONS_3D } from '../../view-3d/camera.ts';
import type { View3d } from '../../view-3d/types.ts';

function setup() {
  const c = start();
  room(c);
  const [id] = c.ai.call<string[]>('view3d.create', { name: 'Pohled' }) as [string];
  const view = (): View3d => must(c.ai.model().views3d[id]);
  return { c, id, view };
}

describe('3D pohled na výkrese 1: kamera v uloženém pohledu', () => {
  it('hotové směry míří na střed obsahu; axonometrie z rohů shora, čelní pohledy vodorovně, shora je sever nahoře', () => {
    const { c, id, view } = setup();
    const dirs = Object.fromEntries(
      DIRECTIONS_3D.map((direction) => {
        c.ai.call('view3d.setCamera', { viewId: id, direction, projection: 'axonometric' });
        return [direction, cameraAxes(must(view().camera))];
      }),
    );
    expect(dirs['front']?.forward).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(1) });
    expect(dirs['back']?.forward.y).toBeCloseTo(-1);
    expect(dirs['right']?.forward.x).toBeCloseTo(-1);
    expect(dirs['left']?.forward.x).toBeCloseTo(1);
    expect(dirs['top']?.forward.z).toBeCloseTo(-1);
    expect(dirs['top']?.up.y).toBeCloseTo(1);
    for (const [name, sx, sy] of [
      ['south-east', -1, 1],
      ['south-west', 1, 1],
      ['north-east', -1, -1],
      ['north-west', 1, -1],
    ] as const) {
      const f = must(dirs[name]).forward;
      expect([Math.sign(f.x), Math.sign(f.y), Math.sign(f.z)]).toEqual([sx, sy, -1]);
    }
  });

  it('uloží přesně polohu, cíl i ohnisko; úprava jedné položky ostatní nechá', () => {
    const { c, id, view } = setup();
    const [position, target] = [
      { x: 9000, y: -8000, z: 5000 },
      { x: 3000, y: 2000, z: 1000 },
    ];
    c.ai.call('view3d.setCamera', {
      viewId: id,
      position,
      target,
      focalLength: 50,
      projection: 'perspective',
    });
    expect(view()).toMatchObject({
      projection: 'perspective',
      camera: { position, target, focalLength: 50 },
    });
    c.ai.call('view3d.setCamera', { viewId: id, focalLength: 28 });
    expect(view().camera).toMatchObject({ position, target, focalLength: 28 });
  });

  it('přepnutí projekce nechá směr, cíl a velikost obrazu', () => {
    const { c, id, view } = setup();
    c.ai.call('view3d.setCamera', { viewId: id, direction: 'south-west', projection: 'perspective' });
    const before = must(view().camera);
    c.ai.call('view3d.setProjection', { viewId: id, projection: 'axonometric' });
    c.ai.call('view3d.setProjection', { viewId: id, projection: 'perspective' });
    const after = must(view().camera);
    expect(after.target).toEqual(before.target);
    for (const k of ['x', 'y', 'z'] as const) expect(after.position[k]).toBeCloseTo(before.position[k], 3);
  });

  it('kamera a cíl v jednom místě a směr spolu s polohou jsou chyba s vysvětlením', () => {
    const { c, id } = setup();
    const p = { x: 0, y: 0, z: 0 };
    expect(c.ai.raw('view3d.setCamera', { viewId: id, position: p, target: p }).error?.message).toMatch(
      /jednom místě/,
    );
    expect(
      c.ai.raw('view3d.setCamera', { viewId: id, direction: 'top', position: p }).error?.message,
    ).toMatch(/buď/);
  });
});

describe('3D pohled na výkrese 3: velikost', () => {
  it('šířka perspektivy na papíře přepočítá ořez kresby, jiná projekce ho zruší', () => {
    const { c, id } = setup();
    c.ai.call('view3d.setCamera', { viewId: id, direction: 'south-east', projection: 'perspective' });
    c.ai.call('sheet.place', { source: { kind: 'view3d', id }, at: { x: 100, y: 150 } });
    const sheet = () => must(Object.values(c.ai.model().sheets)[0]);
    const drawing = () => must(sheet().drawings[0]);
    const box = must(sourceBox(c.ai.model(), { kind: 'view3d', id }) ?? undefined);
    expect(box.max.x - box.min.x).toBeCloseTo(150);
    const crop = { min: { x: -40, y: -30 }, max: { x: 40, y: 30 } };
    c.ai.call('sheet.cropDrawing', { sheetId: sheet().id, drawingId: drawing().id, crop });
    c.ai.call('view3d.setScale', { viewId: id, paperWidth: 300 });
    expect(drawing().crop).toEqual({ min: { x: -80, y: -60 }, max: { x: 80, y: 60 } });
    c.ai.call('view3d.setProjection', { viewId: id, projection: 'axonometric' });
    expect(drawing().crop).toBeUndefined();
  });
});
