// Vymyšlený byt pro testy podhledů: místnost 7,2 × 5,0 m a strop 200 mm se spodním lícem 2 800 nad podlahou.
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
