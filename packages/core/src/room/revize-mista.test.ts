// Co místnost ohraničuje na patře (revize 2026-12-29: vložená chyba tu prošla).
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boundingWalls } from './bounding.ts';

const R = 'revize 2026-12-29 / místnosti: hranice na patře';

/** Přízemí s obvodem přes dvě podlaží a příčkou jen v přízemí, nad ním 2.NP. */
function house() {
  const f = fixture();
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const tall = {
    height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'storey', storeys: 2, offset: 0 } },
  };
  const corners = [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)];
  const outer = corners.map((p, i) => f.line(p, corners[(i + 1) % 4] ?? p, tall));
  const partition = f.line(vec(3000, 0), vec(3000, 4000));
  const bounds = (storeyId: Id) =>
    boundingWalls(f.model, storeyId, 'new', { kind: 'main' }).map((w) => w.id);
  return { f, up, outer, partition, bounds };
}

it(`${R}: stěna přes dvě podlaží ano, příčka z přízemí ne`, () => {
  const { f, up, outer, partition, bounds } = house();
  expect(bounds(f.storeyId)).toEqual([...outer, partition]);
  expect(bounds(up)).toEqual(outer);
});
