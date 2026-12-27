// Vymyšlený byt pro testy podhledů: místnost 7,2 × 5,0 m a strop 200 mm se spodním lícem 2 800 nad podlahou.
import { ceilingSummary } from './summary.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Room } from '../room/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { solvedCeiling, type CeilingSolved } from './solve.ts';

export const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  vec(x0, y0),
  vec(x1, y0),
  vec(x1, y1),
  vec(x0, y1),
];

export function flat(slab = true) {
  const f = fixture();
  const walls = room(f, 7200, 5000);
  const { storeyId } = f;
  let slabTop = 0;
  let slabId: Id = '';
  if (slab) {
    const type = Object.values(f.model.slabTypes).find((t) => t.loadBearing)?.id;
    const [id] = f.run('slab.create', { storeyId, typeId: type, outline: box(-300, -300, 7500, 5300) });
    const { bottom, top } = slabLevels(f.model, f.model.elements[id as string] as Slab);
    slabTop = 2800 + top - bottom;
    f.run('slab.update', { slabIds: [id], topOffset: slabTop });
    slabId = id as Id;
  }
  const [roomId] = f.run('room.create', { storeyId, point: vec(3600, 2500) }) as [Id];
  return {
    f,
    /** Zvedne strop o `by` mm. */
    raiseSlab: (by: number) => void f.run('slab.update', { slabIds: [slabId], topOffset: (slabTop += by) }),
    walls,
    slabId,
    roomId,
    room: (): Room => f.model.rooms[roomId] as Room,
    ceiling: (id: string): CeilingSolved => {
      const s = solvedCeiling(f.model, id);
      if (!s) throw new Error(`Podhled ${id} nemá typ`);
      return s;
    },
    add: (p: Record<string, unknown> = {}): Id =>
      f.run('ceiling.create', { ...('points' in p ? { storeyId } : { roomId }), ...p })[0] as Id,
  };
}

/** Obývák z makety se záclonovým kaslíkem u jižní stěny s okny a LED na hranách se základní úrovní. */
export function living() {
  const t = flat();
  const ceilingId = t.add({ clearHeight: 2650 });
  const level = (p: Record<string, unknown>) => t.f.run('ceiling.addLevel', { ceilingId, ...p })[0] as Id;
  const drop = level({
    kind: 'drop',
    name: 'Nad linkou',
    points: box(0, 3500, 3600, 5000),
    clearHeight: 2400,
  });
  const island = level({
    ...{ kind: 'island', center: vec(1900, 2300), width: 1800, depth: 900, clearHeight: 2400 },
  });
  const band = level({ kind: 'band', width: 500, clearHeight: 2500 });
  t.f.run('ceiling.setWallEdge', { ceilingId, wallId: t.walls[3], edge: 'curtain' });
  t.f.run('ceiling.setEdge', { ceilingId, a: band, b: 'base', edge: 'led' });
  t.f.run('ceiling.setEdge', { ceilingId, a: island, b: 'base', edge: 'led' });
  const s = () => t.ceiling(ceilingId);
  return { ...t, ceilingId, drop, island, band, s, sum: () => ceilingSummary(t.f.model, s()) };
}

/** Ostrůvek podle náčrtu uživatele: zaoblený čtverec 1 200 s krčkem o 150 užším a LED páskem dokola. */
export function island(bare = false) {
  const t = flat();
  const square = box(3000, 1900, 4200, 3100);
  const ceilingId = bare
    ? t.add({ points: square, radius: 250, clearHeight: 2400 })
    : t.add({ clearHeight: 2700 });
  const id = bare
    ? 'base'
    : (t.f.run('ceiling.addLevel', {
        ...{ ceilingId, kind: 'island', points: square, radius: 250, clearHeight: 2400 },
      })[0] as Id);
  t.f.run('ceiling.setEdge', { ceilingId, a: id, b: bare ? 'free' : 'base', edge: 'led' });
  const type = () => Object.values(t.f.model.ceilingEdgeTypes)[0];
  t.f.run('ceilingEdgeType.update', { edgeTypeId: type()?.id, width: 150 });
  return { ...t, ceilingId, id, type, s: () => t.ceiling(ceilingId) };
}
