// Zabíhavé stupně v kresbě, 3D, řezu a zábradlí (S4a): katalog-schodiste 22–27, 30–31; ČSN 01 3420.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRailings, railingGeometry } from '../railing/geometry.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { stairSolids } from './solids.ts';

const K = 'katalog-schodiste';
const model = (): Model => buildSample(findSample('schodiste-zabihave')!, sequentialIds());
const geo = (m: Model, i: number) => {
  const s = allStairs(m)[i]!;
  return { s, g: stairGeometry(m, s) as StairGeometry };
};

/** Těleso je konvexní: všechny vrcholy leží za rovinou každé stěny (normála ven). */
function convex(faces: readonly (readonly Vec3[])[]): boolean {
  const all = faces.flat();
  return faces.every((f) => {
    const [a, b, c] = f as [Vec3, Vec3, Vec3];
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    const l = Math.hypot(n.x, n.y, n.z);
    if (l < 1e-6) return true;
    return all.every((p) => ((p.x - a.x) * n.x + (p.y - a.y) * n.y + (p.z - a.z) * n.z) / l < 1);
  });
}

describe(`${K} 22–25: zabíhavé stupně v půdorysu`, () => {
  it(`${K} 22, navrh-schodiste-2 / 5.1: kosé hrany, výstupní čára s obloukem, zlom, kroužek a šipka, čísla krajních stupňů`, () => {
    const m = model();
    const { s } = geo(m, 0);
    const view = Object.values(m.views).find((v) => v.storeyId === s.storeyId)!;
    const ps = drawView(m, view.id).primitives.filter((p) => p.source.elementId === s.id);
    const roles = ps.map((p) => p.source.role);
    expect(roles.filter((r) => r === 'hrana stupně').length).toBeGreaterThanOrEqual(18);
    expect(roles.filter((r) => r === 'čára řezu')).toHaveLength(1);
    expect(roles.filter((r) => r === 'kroužek výstupní čáry')).toHaveLength(1);
    expect(roles.filter((r) => r === 'šipka výstupní čáry')).toHaveLength(1);
    const nums = ps.flatMap((p) => (p.kind === 'text' && p.source.role === 'číslo stupně' ? [p.text] : []));
    expect(nums).toEqual(['1', '17']);
    const walk = ps.filter((p) => p.source.role === 'výstupní čára' && p.kind === 'line');
    expect(walk.some((p) => p.kind === 'line' && p.points.length > 3)).toBe(true);
  });
});

describe(`${K} 27: zabíhavé stupně ve 3D a v řezu`, () => {
  it(`${K} 27: monolit i boční schodnice – tělesa jsou konvexní (kosý stupeň u rohu se rozloží)`, () => {
    const m = model();
    for (const i of [0, 1, 2, 3]) {
      const { g } = geo(m, i);
      const solids = stairSolids(g);
      expect(solids.length).toBeGreaterThan(g.layout.treads.length - 1);
      for (const x of solids) expect(convex(x.faces)).toBe(true);
    }
  });

  it(`${K} 27: boční schodnice zabíhavého ramene jdou po obou okrajích celého ramene`, () => {
    const m = model();
    const { g } = geo(m, 3);
    const keys = stairSolids(g).map((x) => x.key);
    expect(keys.filter((k) => k.includes(':stringer:1:')).length).toBeGreaterThanOrEqual(17);
    expect(keys.filter((k) => k.includes(':stringer:2:')).length).toBeGreaterThanOrEqual(17);
  });
});

describe(`${K} 30–31: zábradlí po zabíhavém rameni`, () => {
  it(`${K} 31: trasa stoupá po okraji souvisle od nástupu k výstupu, sloupky stojí na nášlapech`, () => {
    const m = model();
    const { s, g } = geo(m, 0);
    const rails = allRailings(m).filter((r) =>
      r.segments.some((x) => x.kind === 'stair' && x.stairId === s.id),
    );
    expect(rails).toHaveLength(2);
    for (const r of rails) {
      const rg = railingGeometry(m, r);
      if (typeof rg === 'string') throw new Error(rg);
      const zs = rg.path.map((p) => p.z);
      zs.slice(1).forEach((z, i) => expect(z).toBeGreaterThanOrEqual((zs[i] as number) - 0.01));
      expect(zs[0]).toBeCloseTo(g.bottom + g.steps.riser, 3); // přední hrana prvního stupně
      expect(zs[zs.length - 1]).toBeCloseTo(g.top, 1);
      // Kosé stupně: okraj stoupá nerovnoměrně → trasa má zalomení i mimo lom osy.
      expect(rg.path.length).toBeGreaterThan(4);
    }
  });
});
