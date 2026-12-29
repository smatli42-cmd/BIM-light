// Vymyšlené podkroví z makety (docs/navrh-podhledy, stav #podkrovi): pokoj 5 200 pod sedlovou střechou 40° bez sádrokartonu
// ve skladbě. Podhled po krokvích má u stěny viditelné kolínko přesně 900.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { roomGeometry } from '../room/geometry.ts';
import type { Room } from '../room/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { roofUndersideOf, zAt } from '../wall-roof/underside.ts';
import { atticSizes } from './attic-sizes.ts';
import { solvedCeiling, type CeilingSolved } from './solve.ts';

export const ATTIC = { width: 5200, length: 6000, slope: 40, knee: 900 } as const;
/** Rošt CD a deska 12,5 mm pod krokvemi. */
const GAP = 39.5;

export function atticRoom(slope: number = ATTIC.slope, knee: number = ATTIC.knee) {
  const f = fixture();
  // Okapové stěny jsou delší strany podél y, šířka pokoje je po spádu.
  const walls = room(f, ATTIC.width, ATTIC.length);
  const { storeyId } = f;
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-cold-160', shape: 'gable', slope },
    rect: { a: vec(-300, -300), b: vec(ATTIC.width + 300, ATTIC.length + 300) },
    refOffset: 1000,
  });
  const low = () =>
    Math.min(...roofUndersideOf(f.model, roofId).map((p) => zAt(p, vec(0, ATTIC.length / 2))));
  const want = knee + GAP / Math.cos((slope * Math.PI) / 180);
  f.run('roof.update', { roofIds: [roofId], refOffset: 1000 + want - low() });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  const [roomId] = f.run('room.create', { storeyId, point: vec(2600, 2000) }) as [Id];
  const geo = () => roomGeometry(f.model, f.model.rooms[roomId] as Room);
  const solved = (id: Id): CeilingSolved => {
    const s = solvedCeiling(f.model, id);
    if (!s) throw new Error(`Podhled ${id} nemá typ`);
    return s;
  };
  return {
    ...{ f, walls, roofId, roomId, geo, low, solved },
    sizes: (id: Id) => atticSizes(f.model, solved(id)),
  };
}
