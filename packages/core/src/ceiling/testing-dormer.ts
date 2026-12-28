// Vymyšlené podkroví pro testy výšky podhledu: valbová střecha 22° nad místností, kterou otevírá pultový vikýř 3°.
// Podlaží je vysoké 3 000, ale spodní líc střechy vikýře je u čela výš.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { solvedCeiling, type CeilingSolved } from './solve.ts';

/** Vnější půdorys domu, výška vaznice nad podlahou a místnost pod vikýřem. */
const HOUSE = { width: 14000, depth: 10000, knee: 2200 };

export function underDormer(detached = false) {
  const f = fixture();
  const walls = room(f, HOUSE.width, HOUSE.depth);
  const { storeyId } = f;
  const [roofId = ''] = f.run('roof.create', {
    storeyId,
    typeId: Object.values(f.model.roofTypes)[0]?.id,
    rect: { a: vec(0, 0), b: vec(HOUSE.width, HOUSE.depth) },
    shape: 'hip',
    slope: 22,
    refOffset: HOUSE.knee,
  });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  const [dormerId = ''] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: HOUSE.width / 2, front: 'facade', eaveDistance: 0, window: false },
    ...{ width: 5000, frontHeight: 3300, frontBase: 0, roofTo: 'slope', slope: 3 },
  });
  if (detached) f.run('dormer.detach', { dormerIds: [dormerId] });
  return {
    f,
    roofId,
    add: (points: readonly Vec2[], p: Record<string, unknown> = {}): Id =>
      f.run('ceiling.create', { storeyId, points, ...p })[0] as Id,
    solved: (id: Id): CeilingSolved => {
      const s = solvedCeiling(f.model, id);
      if (!s) throw new Error(`Podhled ${id} nemá typ`);
      return s;
    },
  };
}
