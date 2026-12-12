// Plochá stříška nad vstupem ukázkového domu (plocha-strecha P1): deska s funkcí Střecha, spádové klíny EPS
// a jedna vpusť – dům tak má od každého druhu prvku z registru aspoň jeden (revize 41-2).
import { vec } from '../geometry/index.ts';
import { flatRoofType } from '../flat-roof/recipe.ts';
import type { SampleContext } from './types.ts';

export function houseCanopy(c: SampleContext) {
  const typeId = flatRoofType(c);
  const [slabId] = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: vec(8000, -1700), b: vec(10500, -465) },
    topOffset: 2700,
  });
  if (slabId) c.run('drain.place', { slabId, points: [vec(9250, -1300)] });
}
