// Scény etapy K3 (navrh-schodiste-ai-2 tabulka etap K3): nástupní stupeň z nakresleného tvaru a schodiště
// s kolizí se stěnou a s prostorem dveří – nálezy s opravami, které kolizi odstraní.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { stairFindings } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { buildSample, findSample } from './index.ts';

const K = 'navrh-schodiste-ai-2 K3';

const first = (key: string) => {
  const m = buildSample(findSample(key)!, sequentialIds());
  const s = allStairs(m)[0];
  const g = s && stairGeometry(m, s);
  if (!s || !g || typeof g === 'string') throw new Error(String(g));
  return { m, s, g };
};

describe(`${K}: scény`, () => {
  it(`${K}: schodiste-atyp – stupeň 1 má obrys z 2D kresby (širší než rameno, zaoblený), bez kolize`, () => {
    const { m, s, g } = first('schodiste-atyp');
    const st = g.skeleton.steps[0];
    expect(st?.custom).toBe(true);
    expect(Math.max(...(st?.outline ?? []).map((p) => p.x))).toBeCloseTo(1350, 3);
    expect((st?.outline ?? []).length).toBeGreaterThan(6);
    expect(s.steps['1']?.shapeId).toBeTruthy();
    expect(stairFindings(m, s, g).filter((f) => f.key === 'clash' || f.key === 'door')).toEqual([]);
  });

  it(`${K}: schodiste-kolize – stěna 100 mm a prostor dveří, každý nález má opravu`, () => {
    const { m, s, g } = first('schodiste-kolize');
    const f = stairFindings(m, s, g);
    const wall = f.find((x) => x.key === 'clash');
    expect(wall?.text).toMatch(/o 100 mm/);
    expect(wall?.fixes?.[0]?.args).toEqual({ stairId: s.id, move: { x: -101, y: 0 } });
    expect(f.find((x) => x.key === 'door')?.fixes?.length).toBeGreaterThan(0);
  });
});
