// Scény etapy K3 (navrh-schodiste-ai-2 tabulka etap K3): nástupní stupeň z nakresleného tvaru a schodiště
// s kolizí se stěnou a s prostorem dveří – nálezy s opravami, které kolizi odstraní.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { stairChecks, stairFindings } from '../stair/checks.ts';
import { STAIR_SHAPES } from '../stair/presets.ts';
import { proposeStairs } from '../stair/propose.ts';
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

  it(`${K}b: schodiste-navrh – schodiště z návrhu bez nálezů, nosná úroveň z podlah, informace o stupních`, () => {
    const { m, s, g } = first('schodiste-navrh');
    expect(stairFindings(m, s, g)).toEqual([]);
    expect(g.floors.foot?.depth).toBe(150);
    expect(g.floors.head?.depth).toBe(120);
    const info = stairChecks(m, s, g).find((c) => c.key === 'floors');
    expect(info?.text).toMatch(/^první stupeň nosné konstrukce vyšší o 110 mm, poslední nižší o 80 mm/);
  });

  it(`${K}b: schodiste-ai-navrh – prázdná hala, návrh najde aspoň tři tvary`, () => {
    const m = buildSample(findSample('schodiste-ai-navrh')!, sequentialIds());
    expect(allStairs(m)).toEqual([]);
    const storeyId = Object.values(m.storeys).sort((a, b) => a.elevation - b.elevation)[0]!.id;
    const space = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 6000 },
      { x: 0, y: 6000 },
    ];
    const r = proposeStairs(m, {
      storeyId,
      space,
      shapes: STAIR_SHAPES.filter((x) => x !== 'three-run'),
      variants: 5,
    });
    expect(r.variants.length).toBeGreaterThanOrEqual(3);
  });
});
