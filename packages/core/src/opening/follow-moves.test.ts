// Otvor při změně stěny (základ 25, follow.ts): kde zůstane, a že poloha předepsaná generátorem (vikýř) po přepočtu sedí.
import { describe, expect, it } from 'vitest';
import { vec, type Path } from '../geometry/index.ts';
import { putElements } from '../model/update.ts';
import { fixture } from '../testing/fixture.ts';
import { followOpenings, preFollowOffset } from './follow.ts';

const line = (x0: number, x1: number, y = 0): Path => ({
  kind: 'line',
  start: vec(x0, y),
  end: vec(x1, y),
});
const arc = (r: number): Path => ({ kind: 'arc', start: vec(r, 0), end: vec(-r, 0), bulge: 1 });

/** Poloha otvoru šířky 800 po změně cesty stěny. */
function moved(before: Path, after: Path, offset: number): number {
  const f = fixture();
  const [w] = f.run('wall.create', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), path: before });
  const [o] = f.run('opening.create', { wallId: w, offset, width: 800 });
  const wall = f.wall(w!);
  const next = followOpenings(f.model, putElements(f.model, [{ ...wall, path: after }]));
  return next.openings[o!]!.offset;
}

describe('plan-steny / Z4, základ 25: otvor při změně stěny', () => {
  it.each([
    ['posunutá celá', line(0, 6000), line(500, 6500), 1000],
    ['prodloužený konec', line(0, 6000), line(0, 8000), 1000],
    ['prodloužený začátek – otvor stojí na místě', line(0, 6000), line(-500, 6000), 1500],
    ['posunuté oba konce různě – otvor stojí na místě', line(0, 6000), line(-500, 6700), 1500],
  ])('%s', (_, before, after, expected) => {
    expect(moved(before, after, 1000)).toBeCloseTo(expected, 6);
  });

  it.each([
    ['posunutá celá', line(0, 6000), line(500, 6500)],
    ['prodloužený konec', line(0, 6000), line(0, 8000)],
    ['prodloužený začátek', line(0, 6000), line(-500, 6000)],
    ['posunuté oba konce různě', line(0, 6000), line(-500, 6700)],
    ['oblouk s jiným poloměrem', arc(3000), arc(3300)],
  ])('poloha od generátoru vyjde po přepočtu přesně: %s', (_, before, after) => {
    const target = 2000;
    expect(moved(before, after, preFollowOffset(target, before, after, 800))).toBeCloseTo(target, 3);
  });
});
