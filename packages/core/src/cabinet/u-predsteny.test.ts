// Zkušební stavby 5-8: kus nábytku vložený k předstěně stál uvnitř obvodové zdi, protože se chytil na její zadní líc.
import { expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import { vec } from '../geometry/index.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { findWall } from '../wall/queries.ts';
import { placeCabinetAt } from './place.ts';

const N = 'zkušební stavby 5-8';

function scene() {
  const c = mockupBath();
  const [made] = c.ai.call<string[]>('wallFront.create', {
    wallId: c.top,
    from: 900,
    to: 2400,
    height: 1200,
  });
  const [front, model] = [must(made), c.ai.model()];
  const ys = wallFootprint(model, must(findWall(model, front))).map((p) => p.y);
  // Místnost je pod předstěnou: líc do místnosti má menší y než líc stěny za ní.
  return { ...c, model, front, face: Math.min(...ys), behind: Math.max(...ys) };
}

it(`${N}: skříň u předstěny stojí zády na jejím líci, i když bod leží blíž k zadnímu`, () => {
  const { model, storeyId, front, face, behind } = scene();
  const pl = placeCabinetAt(model, storeyId, vec(1950, behind - 20), 600, 300);
  expect(pl.wallId).toBe(front);
  expect(pl.position.y).toBeCloseTo(face - 300, 4);
});

it(`${N}: zrcadlo se spodkem nad předstěnou visí na stěně za ní, nízké na předstěně`, () => {
  const { model, storeyId, top, face, behind } = scene();
  const high = placeCabinetAt(model, storeyId, vec(1950, face - 50), 600, 20, 1250);
  expect(high.wallId).toBe(top);
  expect(high.position.y).toBeCloseTo(behind - 20, 4);
  expect(placeCabinetAt(model, storeyId, vec(1950, face - 50), 600, 20, 1150).position.y).toBeCloseTo(
    face - 20,
    4,
  );
});
