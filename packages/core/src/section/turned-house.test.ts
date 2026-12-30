// Pohled na pootočený dům (zkušební stavby 9-1, 9-2): roh mezi fasádami a okno viděné šikmo.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { bends, wallCorner } from './corners.ts';
import { drawSection } from './draw.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
const [W, H, WIN] = [10000, 8000, 1500];
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Dům 10 × 8 m otočený o `deg` kolem levého dolního rohu, s deskou a oknem 1 500 v jižní zdi. */
function house(deg: number) {
  const f = fixture();
  const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const r = (x: number, y: number) => vec(x * c - y * s, x * s + y * c);
  const p = [r(0, 0), r(W, 0), r(W, H), r(0, H)] as const;
  const walls = p.map((q, i) => f.line(q, p[(i + 1) % 4] as (typeof p)[number]));
  const typeId = Object.values(f.model.slabTypes)[0]?.id;
  const [slab = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, outline: p });
  const [window = ''] = f.run('window.place', { wallId: walls[0], template: 'okno-2k', offset: 4000 });
  const lines = (name: string, ids: readonly string[]) => {
    const id = Object.values(f.model.sections).find((x) => x.name === name)?.id ?? '';
    return drawSection(f.model, id).primitives.filter(
      (q): q is Line => q.kind === 'line' && ids.includes(q.source.elementId ?? ''),
    );
  };
  return { walls, slab, window, lines };
}

/** Svislé hrany delší než `min` jako u od levého kraje domu (každá jednou). */
function uprights(lines: readonly Line[], min: number): number[] {
  const left = Math.min(...lines.flatMap((l) => l.points.map((p) => p.x)));
  const us = lines.flatMap((l) =>
    l.points.slice(1).flatMap((q, i) => {
      const p = l.points[i] as typeof q;
      return Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) > min ? [Math.round(q.x - left)] : [];
    }),
  );
  return [...new Set(us)].sort((a, b) => a - b);
}

describe('zkušební stavby 9-1: roh pootočeného domu v pohledu', () => {
  for (const deg of [15, 30, 45])
    it(`dům otočený o ${deg}°: svislá hrana, kde se potkají dvě fasády`, () => {
      const h = house(deg);
      const right = W * Math.cos(rad(deg)) + H * Math.sin(rad(deg));
      expect(uprights(h.lines('Jižní', h.walls), 2000)).toEqual(
        [0, H * Math.sin(rad(deg)), right].map(Math.round),
      );
      expect(uprights(h.lines('Jižní', [h.slab]), 100)).toEqual(
        [0, H * Math.sin(rad(deg)), right].map(Math.round),
      );
    });

  it('dům rovnoběžný s pohledem má jen dva kraje', () => {
    const h = house(0);
    expect(uprights(h.lines('Jižní', h.walls), 2000)).toEqual([0, W]);
    expect(uprights(h.lines('Jižní', [h.slab]), 100)).toEqual([0, W]);
  });

  it('pokos ve spoji stěn není roh: řez rovným domem nemá u příčné zdi hranu navíc', () => {
    const front = (u: number) => (u < 200 ? 5000 + (200 - u) : 5000);
    expect(bends(front, 200)).toBe(true);
    expect(wallCorner(front, 200)).toBe(false);
  });
});

describe('zkušební stavby 9-2: okno v šikmo viděné zdi', () => {
  const hole = (name: string) => {
    const h = house(15);
    const us = h
      .lines(name, h.walls)
      .filter((l) => l.points.every((p) => p.y > 1 && p.y < 2500))
      .flatMap((l) => l.points.map((p) => p.x));
    return Math.max(...us) - Math.min(...us);
  };
  it('díra je široká jako okno v líci zdi, bez tloušťky zdi', () => {
    expect(hole('Jižní')).toBeCloseTo(WIN * Math.cos(rad(15)), 0);
    expect(hole('Východní')).toBeCloseTo(WIN * Math.sin(rad(15)), 0);
  });

  it('okno viděné pod 15° má v díře rám, díra není prázdná', () => {
    const h = house(15);
    expect(h.lines('Východní', [h.window]).length).toBeGreaterThan(0);
  });

  it('okno v zapuštěném ostění zůstane celé, zakryje ho jen ostění na bližší straně', () => {
    const h = house(15);
    const xs = h
      .lines('Jižní', [h.window])
      .filter((l) => l.source.role === 'pohledová hrana')
      .flatMap((l) => l.points.map((p) => p.x));
    const width = Math.max(...xs) - Math.min(...xs);
    expect(width).toBeLessThanOrEqual(WIN * Math.cos(rad(15)) + 1);
    expect(width).toBeGreaterThan(WIN * Math.cos(rad(15)) - 300 * Math.sin(rad(15)));
  });
});
