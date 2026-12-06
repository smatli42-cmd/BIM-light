// Scény etapy K1a (navrh-schodiste-ai-2-rozhodnuti C2, C5; U6 bod 2): Z1 po zónách, špendlík podesty
// s nálezy a opravami, zaměřené stávající schodiště s tichou sadou pravidel.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { stairChecks } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import type { Model } from '../model/types.ts';
import type { Stair } from '../stair/types.ts';
import { buildSample, findSample } from './index.ts';

const P = 'navrh-schodiste-2';

function scene(key: string) {
  const m = buildSample(findSample(key)!, sequentialIds());
  return { m, stairs: allStairs(m) };
}

function geo(m: Model, s: Stair | undefined) {
  const g = s && stairGeometry(m, s);
  if (!s || !g || typeof g === 'string') throw new Error(String(g));
  return { s, g, bad: stairChecks(m, s, g).filter((c) => !c.ok) };
}

describe(`${P}: scény stopy a kostry (K1a)`, () => {
  it(`${P} / rozhodnutí C5: scéna schodiste-z1 – 9 + 9 výšek, 18 × 172,2 × 275, kontroly projdou, otvor ve stropě`, () => {
    const { m, stairs } = scene('schodiste-z1');
    const { s, g, bad } = geo(m, stairs[0]);
    expect(s.footprintFrom).toBe('zones');
    expect(g.skeleton.flights.map((f) => [f.risers, f.treads, f.going])).toEqual([
      [9, 8, 275],
      [9, 8, 275],
    ]);
    expect(g.skeleton.rise).toBeCloseTo(172.22, 2);
    expect(bad).toEqual([]);
    expect(Object.values(m.slabOpenings).some((o) => o.generator?.generatorId === s.id)).toBe(true);
    expect(stairSolids(g).filter((x) => x.key.includes('tread'))).toHaveLength(16);
    expect(Object.values(m.railings)).toHaveLength(1);
  });

  it(`${P} / 2.3 špendlíky: scéna schodiste-spendlik – podesta přesně na 1400, nálezy nesou opravy`, () => {
    const { m, stairs } = scene('schodiste-spendlik');
    const { g, bad } = geo(m, stairs[0]);
    expect(g.skeleton.flights.map((f) => f.risers)).toEqual([8, 10]);
    expect(g.skeleton.landings[0]).toMatchObject({ level: 1400, pinned: true });
    expect(bad.map((c) => c.key)).toEqual(['step', 'tread', 'going', 'rise']);
    for (const c of bad.filter((x) => x.key !== 'tread')) expect(c.fixes?.length).toBeGreaterThan(0);
  });

  it(`${P} / rozhodnutí C2: scéna schodiste-stavajici – vlastní výšky stupňů; tichá sada nehlásí nic, běžná upozorní`, () => {
    const { m, stairs } = scene('schodiste-stavajici');
    expect(stairs).toHaveLength(2);
    const quiet = geo(m, stairs[0]);
    const normal = geo(m, stairs[1]);
    expect(quiet.g.skeleton.steps.map((x) => Math.round(x.rise))).toEqual([
      200, 210, 205, 205, 210, 205, 205, 210, 200, 200,
    ]);
    expect(quiet.s.status).toBe('existing');
    expect(stairChecks(m, quiet.s, quiet.g)).toEqual([]);
    expect(normal.bad.map((c) => c.key)).toEqual(expect.arrayContaining(['riser', 'rise']));
  });
});
