// Tah úchytky a rovina dílce v editoru skříně (standard-rucni-kresleni RK2, E4e – připomínka 2026-12-13).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { cutoutSnap } from '../cutout/snap.ts';
import { fixture } from '../testing/fixture.ts';
import { boardPlaneMap } from './editor-board-plane.ts';
import { boardBox } from './frame.ts';
import { cabinetHandles } from './handles.ts';
import { handleAt, handleDrag } from './handle-drag.ts';
import type { Cabinet } from './types.ts';

const P = 'standard-rucni-kresleni RK2 (editor skříně, E4e)';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

function sink() {
  const f = fixture();
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...BASE });
  f.run('cabinet.fromTemplate', { cabinetId: id, template: 'kitchen-sink' });
  return { f, id: id!, c: () => f.model.cabinets[id!] as Cabinet };
}

describe(`${P}: tah úchytky`, () => {
  it(`${P}: úchytka pod bodem; tah nahoru = nahoře s odsazením po 10 mm, u středu čela „uprostřed“`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...BASE });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', handle: { template: 'handleBar' } });
    const c = f.model.cabinets[id!] as Cabinet;
    const h = cabinetHandles(c, f.model).find((x) => x.box)!;
    const box = h.box!;
    const centre = vec(box.x + box.dx / 2, box.z + box.dz / 2);
    expect(handleAt(f.model, c, centre, 2)).toBe(h.frontId);
    const front = boardBox(c.boards.find((b) => b.id === h.frontId)!);
    const top = front.z + front.dz;
    const up = handleDrag(f.model, c, h.frontId, vec(centre.x, top - 93 - box.dz / 2), false, 5)!;
    expect(up.params).toMatchObject({ place: 'top', edge: 90 });
    const mid = handleDrag(f.model, c, h.frontId, vec(centre.x, front.z + front.dz / 2 + 3), false, 5)!;
    expect(mid.params.place).toBe('middle');
    expect(mid.label).toContain('střed čela');
    f.run('cabinet.setHandle', up.params);
    const moved = cabinetHandles(f.model.cabinets[id!] as Cabinet, f.model).find(
      (x) => x.frontId === h.frontId,
    )!.box!;
    expect(top - (moved.z + moved.dz)).toBeCloseTo(90, 6);
  });
});

describe(`${P}: výřez v dílci`, () => {
  it(`${P}: záda leží v rovině čela; bod roviny dílce tam a zpět; přichycení k ose dílce`, () => {
    const { f, id, c } = sink();
    const back = c().boards.find((b) => b.role === 'back')!;
    const map = boardPlaneMap(f.model, c(), back);
    expect(map.view).toBe('front');
    const q = map.to(vec(120, 340));
    expect(map.from(q).x).toBeCloseTo(120, 6);
    expect(map.from(q).y).toBeCloseTo(340, 6);
    const cut = back.cutouts![0]!;
    const host = { cabinetId: id, boardId: back.id };
    const want = back.length / 2 - cut.x;
    const s = cutoutSnap(f.model, host, cut, { x: want + 3, y: 0 }, 5);
    expect(s.delta.x).toBeCloseTo(want, 6);
    expect(s.label).toContain('osa dílce');
  });
});
