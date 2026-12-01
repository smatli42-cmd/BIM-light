import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { requiredHeadroom, stairSteps, stepsLabel } from './calc.ts';
import { stairLayout } from './layout.ts';
import { centerPath, pathError } from './path.ts';
import { presetPoints, splitTreads } from './presets.ts';

const K = 'katalog-schodiste';

describe(`${K} 12: výpočet stupňů (ČSN 73 4130, Ardit 170/290)`, () => {
  it(`${K} 12: H 3000, max. 170 → 18 × 166,7/296; h se nezaokrouhluje`, () => {
    const s = stairSteps(3000, 170, 290);
    expect(s.risers).toBe(18);
    expect(s.riser).toBeCloseTo(166.667, 3);
    expect(s.tread).toBe(296);
    expect(stepsLabel(s.risers, s.riser, s.tread)).toBe('18 × 166,7/296');
  });

  it(`${K} 12: b = 630 − 2h dolů na mm, nejméně min. hloubka typu`, () => {
    expect(stairSteps(2760, 175, 250).tread).toBe(630 - 2 * 172.5);
    expect(stairSteps(2760, 175, 300).tread).toBe(300);
    expect(stairSteps(2760, 175, 250).riser).toBe(172.5);
  });

  it(`${K} 15: podchodná výška 1500 + 750 / cos α (α 32° ≈ 2384, estav.cz)`, () => {
    expect(Math.round(requiredHeadroom(32))).toBe(2384);
  });
});

describe(`${K} 3: zadaná čára a osa ramen`, () => {
  it(`${K} 3: čára vlevo / vpravo se posune o půl šířky do osy, i v pravoúhlém lomu`, () => {
    const pts = [vec(0, 0), vec(3000, 0), vec(3000, 2000)];
    expect(centerPath(pts, 'left', 1000)).toEqual([vec(0, -500), vec(3500, -500), vec(3500, 2000)]);
    expect(centerPath(pts, 'right', 1000)).toEqual([vec(0, 500), vec(2500, 500), vec(2500, 2000)]);
  });

  it(`${K} 3: v S1 jen rovné a pravoúhlé lomy`, () => {
    expect(pathError([vec(0, 0), vec(1000, 0), vec(2000, 1000)])).toMatch(/pravém úhlu/);
    expect(pathError([vec(0, 0)])).toMatch(/2 body/);
    expect(pathError([vec(0, 0), vec(1000, 0), vec(2000, 0)])).toBeNull();
  });
});

describe(`${K} 13: rozvržení ramen a podest`, () => {
  const steps = stairSteps(3000, 170, 290);

  it(`${K} 13: rovné – 17 nášlapů, poslední podstupnice na konci čáry, výšky po h`, () => {
    const l = stairLayout([vec(0, 0), vec(17 * 296, 0)], steps, 1000, 1000, 0);
    expect(l.runs).toHaveLength(1);
    expect(l.runs[0]?.risers).toBe(18);
    expect(l.treads).toHaveLength(17);
    expect(l.treads[16]?.z).toBeCloseTo(17 * steps.riser, 6);
    expect(l.overflow).toBe(0);
  });

  it(`${K} 13: krátká čára – stupně navíc prodlouží poslední rameno (overflow)`, () => {
    const l = stairLayout([vec(0, 0), vec(10 * 296, 0)], steps, 1000, 1000, 0);
    expect(l.overflow).toBe(7);
    expect(l.treads).toHaveLength(17);
  });

  it(`${K} 13: U se zrcadlem – podesty ve výšce po 9 stupních, ramena 9 + 9`, () => {
    const r = presetPoints(
      {
        shape: 'U-landing',
        origin: vec(0, 0),
        direction: 0,
        turn: 'left',
        width: 1000,
        gap: 100,
        landingDepth: 1000,
      },
      steps,
    );
    if (typeof r === 'string') throw new Error(r);
    const l = stairLayout(r.points, steps, 1000, 1000, 0);
    expect(l.runs.map((x) => x.risers)).toEqual([9, 9]);
    expect(l.landings).toHaveLength(3);
    for (const x of l.landings) expect(x.z).toBeCloseTo(9 * steps.riser, 6);
    expect(l.overflow).toBe(0);
    expect(l.spare).toBeLessThan(1);
  });

  it(`${K} 7: dvouramenné – při lichém n má první rameno o stupeň víc`, () => {
    expect(splitTreads(18)).toEqual([8, 8]);
    expect(splitTreads(17)).toEqual([8, 7]);
  });

  it(`${K} 7: L doprava – druhé rameno jde na pravou stranu`, () => {
    const r = presetPoints(
      {
        shape: 'L-landing',
        origin: vec(0, 0),
        direction: 0,
        turn: 'right',
        width: 1000,
        gap: 0,
        landingDepth: 1000,
      },
      steps,
    );
    if (typeof r === 'string') throw new Error(r);
    expect(r.points[2]?.y).toBeLessThan(0);
    const l = stairLayout(r.points, steps, 1000, 1000, 0);
    expect(l.runs.map((x) => x.risers)).toEqual([9, 9]);
  });

  it(`${K} 7: zrcadlo U nesmí být širší než stupeň`, () => {
    const r = presetPoints(
      {
        shape: 'U-landing',
        origin: vec(0, 0),
        direction: 0,
        turn: 'left',
        width: 1000,
        gap: 400,
        landingDepth: 1000,
      },
      steps,
    );
    expect(r).toMatch(/Zrcadlo/);
  });
});
