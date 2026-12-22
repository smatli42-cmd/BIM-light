import { describe, expect, it } from 'vitest';
import type { Model } from '../model/types.ts';
import { railingTypeFromLibrary } from '../railing/library.ts';
import type { RailingType } from '../railing/types.ts';
import { railingStairCut, sampleTreads } from './railing.ts';

const P = 'maketa-editor-typu-ostatni 2.5 / náhled Na schodech';

describe(P, () => {
  const base = railingTypeFromLibrary({ materials: {} } as Model, 'ocel-pruty', 'z');
  const posts = (t: RailingType) =>
    railingStairCut(t)
      .parts.bars.filter((b) => b.kind === 'post')
      .map((b) => [Math.round(b.a.x), b.a.z]);

  it(`${P}: sloupky stojí na nášlapech v místě podle typu, první a poslední vždy`, () => {
    const at = (onTread: RailingType['posts']['onTread']) =>
      posts({ ...base, posts: { ...base.posts, onTread } });
    expect(at('front')).toEqual([
      [58, 170],
      [928, 680],
      [1798, 1190],
    ]);
    expect(at('middle').map((p) => p[0])).toEqual([145, 1015, 1885]);
    expect(at('back').map((p) => p[0])).toEqual([232, 1102, 1972]);
  });

  it(`${P}: kotvení z boku jde pod nášlap, rozteč mění počet stupňů vzoru`, () => {
    const side = { ...base, posts: { ...base.posts, mount: 'side' as const, anchor: 150 } };
    expect(posts(side)[0]?.[1]).toBe(20);
    expect([300, 700, 1200, 1400, 3000].map(sampleTreads)).toEqual([5, 5, 7, 5, 7]);
  });
});
