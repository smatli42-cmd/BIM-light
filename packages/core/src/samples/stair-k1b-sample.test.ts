// Scény etapy K1b (navrh-schodiste-ai-2-rozhodnuti U6 body 1, 3, 4): kreslení čárou, úchopy, značka.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { stairChecks } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { buildSample, findSample } from './index.ts';

const P = 'navrh-schodiste-2';

function scene(key: string) {
  const m = buildSample(findSample(key)!, sequentialIds());
  const s = allStairs(m)[0];
  const g = s && stairGeometry(m, s);
  if (!s || !g || typeof g === 'string') throw new Error(String(g));
  return { m, s, g, bad: stairChecks(m, s, g).filter((c) => !c.ok && c.key !== 'railing') };
}

describe(`${P}: scény K1b`, () => {
  it(`${P} / 2.3 scéna schodiste-kresleni – U z kliků 9 + 9, podesta obrysem, kontroly projdou`, () => {
    const { s, g, bad } = scene('schodiste-kresleni');
    expect(s.footprintFrom).toBe('zones');
    expect(s.footprint.map((z) => z.kind)).toEqual(['flight', 'landing', 'flight']);
    expect(g.skeleton.flights.map((f) => [f.risers, f.going])).toEqual([
      [9, 296],
      [9, 296],
    ]);
    expect(bad.map((c) => c.key)).toEqual([]);
  });
});

describe(`${P}: scéna úchopů (K1b)`, () => {
  it(`${P} / 2.3 scéna schodiste-uchopy – stopa po zónách s úchopy ramen i podesty`, async () => {
    const { footprintGrips } = await import('../stair/footprint-grips.ts');
    const { s } = scene('schodiste-uchopy');
    const kinds = footprintGrips(s.footprint).map((g) => g.kind);
    expect(kinds.filter((k) => k === 'end')).toHaveLength(2);
    expect(kinds.filter((k) => k === 'outline')).toHaveLength(4);
  });
});

describe(`${P}: scéna zábradlí po okrajích (K1b, nálezy K1a-1, K1a-2)`, () => {
  it(`${P} / K1a-1 scéna schodiste-zabradli-okraje – zábradlí na obou stranách po okrajích ramen`, async () => {
    const { allRailings, railingGeometry } = await import('../railing/geometry.ts');
    const { m } = scene('schodiste-zabradli-okraje');
    const rails = allRailings(m);
    expect(rails).toHaveLength(2);
    const xs = rails.flatMap((r) => {
      const g = railingGeometry(m, r);
      if (typeof g === 'string') throw new Error(g);
      return g.path.map((p) => p.x);
    });
    // Vnější okraj širšího druhého ramene je na x = 750; zábradlí leží na něm nebo kousek uvnitř.
    expect(Math.min(...xs)).toBeGreaterThan(740);
    expect(Math.min(...xs)).toBeLessThan(950);
  });
});
