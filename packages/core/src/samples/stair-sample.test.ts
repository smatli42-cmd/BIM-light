import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { stairChecks } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { stairSolids } from '../stair/solids.ts';
import { buildSample, findSample } from './index.ts';
import { projectV67toV68, projectV68toV69 } from '../stair/project.ts';

const K = 'katalog-schodiste S1';

describe(`${K}: scény schodiště`, () => {
  it(`${K} S2: ukázkový dům – schodiště U z 1.NP do 2.NP, otvor ve stropě vyřízlý schodištěm, kontroly projdou`, () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    const [s] = allStairs(m);
    const g = s && stairGeometry(m, s);
    if (!s || !g || typeof g === 'string') throw new Error(String(g));
    expect(stairChecks(m, s, g).filter((c) => !c.ok)).toEqual([]);
    expect(Object.values(m.slabOpenings).some((o) => o.generator?.generatorId === s.id)).toBe(true);
  });

  it.each(['schodiste-rovne', 'schodiste-u'])(
    `${K} 15: scéna %s – kontroly ČSN projdou, 3D má stupně i podesty`,
    (key) => {
      const m = buildSample(findSample(key)!, sequentialIds());
      const [s] = allStairs(m);
      const g = s && stairGeometry(m, s);
      if (!s || !g || typeof g === 'string') throw new Error(String(g));
      expect(stairChecks(m, s, g).filter((c) => !c.ok)).toEqual([]);
      const solids = stairSolids(g);
      expect(solids.filter((x) => x.key.includes('tread'))).toHaveLength(key === 'schodiste-u' ? 16 : 17);
      // Klín pod podestou (trojboký hranol, hlášení 2026-12-09) má 5 stěn, ostatní kusy aspoň 6.
      for (const x of solids)
        expect(x.faces.length).toBeGreaterThanOrEqual(x.key.endsWith(':landing') ? 5 : 6);
    },
  );

  it(`${K} 1: migrace 67 → 68 doplní prázdná schodiště, typy a pravidla`, () => {
    expect(projectV67toV68({ a: 1 })).toEqual({ a: 1, stairs: {}, stairTypes: {}, stairRules: {} });
  });

  it(`${K} 17: migrace 68 → 69 – typ dostane monolitické nášlapy, schodiště žádné podpory a patku`, () => {
    const out = projectV68toV69({ stairTypes: { t: { id: 't' } }, stairs: { s: { id: 's' } } });
    expect(out['stairTypes']).toMatchObject({
      t: { id: 't', landing: 'slab', treads: { open: false, thickness: 0 } },
    });
    expect(out['stairs']).toEqual({ s: { id: 's', supports: [], startFooting: null } });
  });
});
