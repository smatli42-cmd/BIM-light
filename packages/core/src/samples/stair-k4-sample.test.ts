// Scény etapy K4a (navrh-schodiste-ai-2 tabulka etap K4): točité schodiště a rameno po oblouku – kostra,
// kontroly, kresba v půdorysu, 3D tělesa, zábradlí a otvor ve stropě bez chyb (žádné NaN, tělesa ve výšce).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stairChecks } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairHoles } from '../stair/opening.ts';
import { stairAllSolids } from '../stair/solids-all.ts';
import { drawView } from '../view/draw-view.ts';
import { buildSample, findSample } from './index.ts';

const K = 'navrh-schodiste-ai-2 K4';

const first = (key: string) => {
  const m = buildSample(findSample(key)!, sequentialIds());
  const s = allStairs(m)[0];
  const g = s && stairGeometry(m, s);
  if (!s || !g || typeof g === 'string') throw new Error(String(g));
  return { m, s, g };
};

const nums = (x: unknown): number[] => {
  const out: number[] = [];
  JSON.stringify(x, (_k, v: unknown) => {
    if (typeof v === 'number') out.push(v);
    return v;
  });
  return out;
};

interface V3 {
  x: number;
  y: number;
  z: number;
}
const sub3 = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot3 = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const crs = (a: V3, b: V3): V3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

const viewOf = (m: Model, storey: string) => {
  const st = Object.values(m.storeys).find((x) => x.name === storey)!;
  return Object.values(m.views).find((v) => v.storeyId === st.id)!;
};

describe(`${K}: točité a rameno po oblouku`, () => {
  it(`${K}: schodiste-tocite – jedna zóna po oblouku, b na výstupní čáře podle typu, kontrola`, () => {
    const { m, s, g } = first('schodiste-tocite');
    expect(s.footprintFrom).toBe('zones');
    const z = s.footprint[0];
    expect(z?.kind === 'flight' && z.arc?.sweep).toBeGreaterThan(200);
    const f = g.skeleton.flights[0]!;
    expect(f.arc?.inner).toBeCloseTo(400, 3);
    expect(Math.abs(f.going - g.steps.tread)).toBeLessThan(2);
    const keys = stairChecks(m, s, g).map((c) => c.key);
    expect(keys).toContain('winders');
  });

  it(`${K}: kresba v půdorysu, 3D, zábradlí a otvor ve stropě – vše spočítané, bez NaN`, () => {
    for (const key of ['schodiste-tocite', 'schodiste-oblouk-rameno']) {
      const { m, s } = first(key);
      const plan = drawView(m, viewOf(m, '1.NP').id).primitives.filter((p) => p.source.elementId === s.id);
      expect(plan.length).toBeGreaterThan(20);
      expect(nums(plan).every(Number.isFinite)).toBe(true);
      const up = drawView(m, viewOf(m, '2.NP').id).primitives.filter((p) => p.source.elementId === s.id);
      expect(up.length).toBeGreaterThan(10);
      const solids = stairAllSolids(m, s);
      expect(solids.length).toBeGreaterThan(10);
      const z = solids.flatMap((x) => x.faces.flatMap((f) => f.map((p) => p.z)));
      expect(z.every(Number.isFinite)).toBe(true);
      expect(Math.max(...z)).toBeLessThanOrEqual(3000 + 1e-6);
      expect(Object.values(m.railings).length).toBeGreaterThan(0);
      expect(stairHoles(m, s.id).length).toBeGreaterThan(0);
    }
  });

  it(`${K}, navrh 2.8 (plochy dvojí křivosti po ploškách): monolit po oblouku – rovinné plošky, podhled pod stupnicí`, () => {
    const { m, s, g } = first('schodiste-tocite');
    const solids = stairAllSolids(m, s);
    for (const x of solids)
      for (const f of x.faces) {
        // Rovinnost: všechny vrcholy v rovině prvních tří (odchylka do 0,5 mm).
        const [a, b, c] = f as [V3, V3, V3];
        const n = crs(sub3(b, a), sub3(c, a));
        const len = Math.hypot(n.x, n.y, n.z) || 1;
        for (const p of f) expect(Math.abs(dot3(n, sub3(p, a)) / len)).toBeLessThan(0.5);
      }
    // Podhled roste s úhlem: nejnižší bod tělesa stupně k leží pod stupnicí a nad podlahou.
    const tops = g.layout.treads.map((t) => t.z);
    for (const [k, z] of tops.entries()) {
      const zs = solids
        .filter((x) => x.key.endsWith(`:tread:${k + 1}`))
        .flatMap((x) => x.faces.flat().map((p) => p.z));
      expect(Math.max(...zs)).toBeCloseTo(z, 6);
      expect(Math.min(...zs)).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.min(...zs)).toBeLessThan(z - 10 + 1e-6);
    }
  });

  it(`${K}: schodiste-oblouk-rameno – dvě ramena (přímé a po oblouku), popis u obou`, () => {
    const { g } = first('schodiste-oblouk-rameno');
    expect(g.skeleton.flights).toHaveLength(2);
    expect(g.skeleton.flights[1]!.arc?.sweep).toBe(-90);
    expect(g.skeleton.landings.length).toBeGreaterThanOrEqual(1);
  });
});
