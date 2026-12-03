// Označení oken a dveří při kopii (revize 16-1): označení je jedinečné, kopie proto dostane vlastní
// (nejmenší volné) – převzaté O01 by bylo ve výkrese i ve Výpisu oken a dveří dvakrát.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { allTags } from './tags.ts';

/** Stěna 12 m s oknem O01 a dveřmi D01. */
function setup() {
  const f = fixture();
  const wall = f.line(vec(0, 0), vec(12000, 0));
  const [win] = f.run('window.place', { wallId: wall, template: 'okno-1k', offset: 1000 });
  const [door] = f.run('window.place', { wallId: wall, template: 'dvere-1k', offset: 3000 });
  return { f, wall, win: win as Id, door: door as Id };
}

const tags = (f: Fixture) => [...allTags(f.model).values()].sort();
const stored = (f: Fixture) =>
  Object.values(f.model.openings)
    .map((o) => o.fill?.tag)
    .sort();

/** Každé označení jen jednou, uložené u instance, a kontrola celistvosti čistá. */
function unique(f: Fixture, expected: string[]) {
  expect(tags(f)).toEqual(expected);
  expect(stored(f)).toEqual(expected);
  expect(checkIntegrity(f.model).map((i) => i.message)).toEqual([]);
}

describe('revize 16-1: kopie okna nebo dveří nepřevezme označení', () => {
  it('revize 16-1: kopie stěny s oknem nedá duplicitní označení', () => {
    const { f, wall } = setup();
    unique(f, ['D01', 'O01']);
    f.run('selection.copy', { wallIds: [wall], vector: { x: 0, y: 5000 } });
    unique(f, ['D01', 'D02', 'O01', 'O02']);
  });

  it('revize 16-1: kopie otvoru (opening.copy, selection.copy, zrcadlení s kopií) dostane další číslo', () => {
    const { f, win } = setup();
    f.run('opening.copy', { openingIds: [win], vectors: [{ x: 4000, y: 0 }] });
    unique(f, ['D01', 'O01', 'O02']);
    f.run('selection.copy', { openingIds: [win], vector: { x: 5500, y: 0 } });
    unique(f, ['D01', 'O01', 'O02', 'O03']);
    f.run('opening.mirror', { openingIds: [win], a: vec(5500, -1000), b: vec(5500, 1000), copy: true });
    unique(f, ['D01', 'O01', 'O02', 'O03', 'O04']);
  });

  it('revize 16-1: otočená kopie stěny a duplikace podlaží dají oknům vlastní označení', () => {
    const { f, wall } = setup();
    f.run('selection.transform', {
      wallIds: [wall],
      rotate: { center: vec(6000, 6000), angleDeg: 180 },
      copy: true,
    });
    unique(f, ['D01', 'D02', 'O01', 'O02']);
    f.run('storey.duplicate', { storeyId: f.storeyId });
    unique(f, ['D01', 'D02', 'D03', 'D04', 'O01', 'O02', 'O03', 'O04']);
  });

  it('revize 16-1: propojené skupiny – okno v každé instanci má vlastní označení i po přenosu změny', () => {
    const { f, wall, win } = setup();
    const [g] = f.run('group.create', { memberIds: [wall] });
    f.run('group.copy', { groupId: g, vector: { x: 0, y: 5000 } });
    unique(f, ['D01', 'D02', 'O01', 'O02']);
    f.run('opening.move', { openingIds: [win], distance: 500 });
    unique(f, ['D01', 'D02', 'O01', 'O02']);
    // Původní okno a dveře si označení nechaly.
    expect(f.model.openings[win]?.fill?.tag).toBe('O01');
  });
});
