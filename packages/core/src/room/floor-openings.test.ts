// Otvor schodiště v podlaze a podhledu místnosti (ukázka domu s podkrovím, fronta-nalezu-2 DP-3).
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { roomInfo } from './queries.ts';

const HOLE = { a: vec(0, 0), b: vec(2000, 1000) };

describe('fronta-nalezu-2 / DP-3: otvor schodiště v podlaze, podhledu a výměře', () => {
  /** Dvě podlaží 4 × 3 m se stropem mezi nimi, v rohu otvor 2 × 1 m (schodiště). */
  const setup = (hole: boolean) => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    f.run('storey.update', { storeyId: f.storeyId, height: 3000 });
    for (const storeyId of [f.storeyId, up])
      f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(4000, 3000) });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
    const rect = { a: vec(-200, -200), b: vec(4200, 3200) };
    const [slabId] = f.run('slab.create', { storeyId: up, typeId, topOffset: -150, rect });
    if (hole) f.run('slabOpening.create', { storeyId: up, rect: HOLE, slabIds: [slabId] });
    const make = (storeyId: string, value: number) => {
      const [id = ''] = f.run('room.create', { storeyId, point: vec(3000, 2000), number: '1', name: 'Hala', top: { kind: 'height', value } }); // prettier-ignore
      f.run('covering.assign', { roomId: id, place: 'floor', typeId: 'cov-vinyl-oak' });
      f.run('covering.assign', { roomId: id, place: 'ceiling', typeId: 'cov-paint-white' });
      return f.model.rooms[id]!;
    };
    const rooms = [make(f.storeyId, 2590), make(up, 2600)] as const;
    const area = (i: 0 | 1, place: string) =>
      roomSurfaces(f.model, f.model.rooms[rooms[i].id]!).filter((s) => s.place === place).reduce((a, s) => a + s.area, 0) / 1e6; // prettier-ignore
    return { f, rooms, area, info: (i: 0 | 1) => roomInfo(f.model, f.model.rooms[rooms[i].id]!) };
  };

  it('horní místnost: podlaha i výměra bez otvoru, podhled celý, objem beze změny', () => {
    const [h, full] = [setup(true), setup(false)];
    expect(h.area(1, 'floor')).toBeCloseTo(10, 3);
    expect(h.info(1).area / 1e6).toBeCloseTo(10, 3);
    expect(h.info(1).floorArea / 1e6).toBeCloseTo(10, 3);
    expect(h.area(1, 'ceiling')).toBeCloseTo(12, 3);
    expect(h.info(1).volume).toBeCloseTo(full.info(1).volume, 0);
  });

  it('dolní místnost: podlaha i výměra celé (dolní průmět schodiště), podhled bez otvoru', () => {
    const h = setup(true);
    expect(h.area(0, 'floor')).toBeCloseTo(12, 3);
    expect(h.info(0).area / 1e6).toBeCloseTo(12, 3);
    expect(h.area(0, 'ceiling')).toBeCloseTo(10, 3);
  });
});
