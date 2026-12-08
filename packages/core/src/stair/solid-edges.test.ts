// Hrany schodiště ve 3D jako jedno těleso (hlášení uživatele 2026-12-09, katalog-schodiste 27): spáry mezi kusy
// stejného materiálu (stupně, klín pod podestou, deska podesty) se nekreslí, skutečné hrany tvaru ano.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { prism, stairSolids, type StairSolid } from './solids.ts';
import { solidEdges } from './solid-edges.ts';

const P = 'katalog-schodiste 27 (hlášení 2026-12-09)';

const box = (key: string, x0: number, x1: number): StairSolid => ({
  key,
  faces: prism(
    [vec(x0, 0), vec(x1, 0), vec(x1, 100), vec(x0, 100)].map((p) => ({ ...p, z: 0 })),
    [vec(x0, 0), vec(x1, 0), vec(x1, 100), vec(x0, 100)].map((p) => ({ ...p, z: 100 })),
  ),
});

type Seg = { a: { x: number; y: number; z: number }; b: { x: number; y: number; z: number } };
const segs = (flat: number[]): Seg[] =>
  Array.from({ length: flat.length / 6 }, (_, i) => {
    const [x0, y0, z0, x1, y1, z1] = flat.slice(i * 6, i * 6 + 6) as number[] as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    return { a: { x: x0, y: y0, z: z0 }, b: { x: x1, y: y1, z: z1 } };
  });
const length = (s: Seg) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y, s.b.z - s.a.z);

function stair(shape: string, assembly: string): StairGeometry {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = f.run('stair.createPreset', { storeyId: f.storeyId, shape, origin: vec(0, 0) });
  if (assembly) f.run('stair.setAssembly', { stairId: id, from: assembly });
  const g = stairGeometry(
    f.model,
    allStairs(f.model).find((s) => s.id === id)!,
  );
  if (typeof g === 'string') throw new Error(g);
  return g;
}

describe(`${P}: hrany sjednocení kusů`, () => {
  it(`${P}: dva kvádry vedle sebe = jeden kvádr – 12 hran, žádná spára uprostřed`, () => {
    const e = segs(solidEdges([box('a', 0, 100), box('b', 100, 300)]));
    expect(e.reduce((s, x) => s + length(x), 0)).toBeCloseTo(4 * 300 + 8 * 100, 3);
    expect(e.some((x) => Math.abs(x.a.x - 100) < 0.01 && Math.abs(x.b.x - 100) < 0.01)).toBe(false);
  });

  it(`${P}: hrana zcela uvnitř jiného materiálu (cover) se nekreslí, na povrchu ano`, () => {
    const inner = box('a', 0, 100);
    const all = segs(solidEdges([inner]));
    expect(all).toHaveLength(12);
    // Kvádr přilepený zprava: hrany na styčné stěně leží na povrchu (rovina y = 0 a 100) – zůstanou.
    expect(segs(solidEdges([inner], [box('b', 100, 300)]))).toHaveLength(12);
  });

  it(`${P}: monolitické rameno – žádná příčná spára na podhledu ani svislá na boku mezi stupni`, () => {
    const g = stair('straight', 'zb-deska');
    const run = g.layout.runs[0]!;
    const body = stairSolids(g);
    const e = segs(solidEdges(body));
    const u = (p: Seg['a']) => (p.x - run.start.x) * run.dir.x + (p.y - run.start.y) * run.dir.y;
    for (let k = 2; k < run.treads; k++) {
      const piece = body.find((s) => s.key === `run:1:body:${k}`)!;
      const pts = piece.faces.flat();
      const seam = Math.max(...pts.map(u));
      const top = Math.min(...pts.filter((p) => Math.abs(u(p) - seam) < 0.01).map((p) => p.z));
      // Pod horním lícem stupně k na rozhraní kusů k a k + 1 žádná hrana.
      const at = e.filter((x) => Math.abs(u(x.a) - seam) < 0.01 && Math.abs(u(x.b) - seam) < 0.01);
      expect(at.filter((x) => Math.max(x.a.z, x.b.z) < top + 1 && Math.min(x.a.z, x.b.z) < top - 1)).toEqual(
        [],
      );
    }
  });

  for (const [shape, asm] of [
    ['straight-landing', 'zb-deska'],
    ['U-landing', 'zb-deska-obklad'],
    ['L-winders', 'zb-deska'],
    ['straight', 'bocnice'],
    ['straight', 'stredove-pasy'],
    ['curved', ''],
    ['spiral', ''],
  ] as const)
    it(`${P}: ${shape} ${asm || 'typ'} – méně hran než obvody všech stěn kusů (spáry zmizí)`, () => {
      const list = stairSolids(stair(shape, asm));
      const perimeters = list.flatMap((s) => s.faces.flatMap((f) => f)).length / 2;
      const byMat = new Map<string, StairSolid[]>();
      for (const s of list) byMat.set(s.materialId ?? '', [...(byMat.get(s.materialId ?? '') ?? []), s]);
      const n = [...byMat.values()].reduce(
        (a, grp) =>
          a +
          solidEdges(
            grp,
            list.filter((x) => !grp.includes(x)),
          ).length /
            6,
        0,
      );
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(perimeters);
    });
});
