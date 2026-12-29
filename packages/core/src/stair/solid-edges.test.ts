// Hrany schodiště ve 3D jako jedno těleso (hlášení uživatele 2026-12-09, katalog-schodiste 27): spáry mezi kusy
// stejného materiálu (stupně, klín pod podestou, deska podesty) se nekreslí, skutečné hrany tvaru ano.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { fixture } from '../testing/fixture.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { prism, stairSolids, type StairSolid } from './solids.ts';
import { solidEdges, withSoffit } from './solid-edges.ts';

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
  it('základ 4: stejný kus jinde (skříňky bytů nad sebou) se zkouší jednou, jiný tvar znovu; hrany sedí na místo', () => {
    const at = (x: number, w: number) => [box('a', x, x + 50), box('b', x + 40, x + w)];
    const tested = (list: StairSolid[]) => {
      const before = workCounts();
      return { edges: solidEdges(list), n: workSince(before).solidEdge };
    };
    const first = tested(at(0, 371));
    const copy = tested(at(8000, 371));
    expect([first.n > 0, copy.n]).toEqual([true, 0]);
    expect(copy.edges).toEqual(first.edges.map((v, i) => (i % 3 ? v : v + 8000)));
    const wider = tested(at(8000, 372));
    expect(wider.n).toBeGreaterThan(0);
    expect(Math.max(...segs(wider.edges).map((e) => e.b.x))).toBe(8372);
  });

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

const p3s = (pts: [number, number][], z: number) => pts.map(([x, y]) => ({ x, y, z }));

describe(`${P}: kontrola rozdílu – klín, nekonvexní kus, zalomení u podesty, výkon`, () => {
  it(`${P}: pravoúhlý klín (trojboký hranol, těžiště na přeponě bboxu) – 9 hran`, () => {
    const tri: [number, number][] = [
      [0, 0],
      [300, 0],
      [0, 200],
    ];
    const wedge = { faces: prism(p3s(tri, 0), p3s(tri, 1000)) };
    expect(segs(solidEdges([wedge]))).toHaveLength(9);
  });

  it(`${P}: nekonvexní kus (L) se nekreslí špatně – obvody jeho stěn zůstanou`, () => {
    const L: [number, number][] = [
      [0, 0],
      [200, 0],
      [200, 100],
      [100, 100],
      [100, 200],
      [0, 200],
    ];
    const solid = { faces: prism(p3s(L, 0), p3s(L, 100)) };
    const n = solid.faces.reduce((a, f) => a + f.length, 0);
    expect(segs(solidEdges([solid]))).toHaveLength(n);
  });

  it(`${P}: rameno s podestou – zalomení podhledu pod podestou je hrana, spára na hraně podesty ne`, () => {
    const g = stair('straight-landing', 'zb-deska');
    const l = g.layout.landings[0]!;
    const run = g.layout.runs[0]!;
    const u = (p: Seg['a']) => (p.x - run.start.x) * run.dir.x + (p.y - run.start.y) * run.dir.y;
    const edge = Math.min(...l.outline.map((p) => u({ ...p, z: 0 })));
    const e = segs(solidEdges(stairSolids(g)));
    const transverse = (x: Seg) => Math.abs(u(x.a) - u(x.b)) < 0.01 && Math.abs(x.a.z - x.b.z) < 0.01;
    const soffit = e.filter((x) => transverse(x) && Math.abs(x.a.z - (l.z - 150)) < 0.5);
    // Zalomení leží za hranou podesty (průsečík spodních líců); na hraně podesty pod kořenem poslední
    // podstupnice (stupeň pod podestou) žádná hrana – dřív tam byl zub.
    expect(soffit.some((x) => u(x.a) > edge + 50)).toBe(true);
    expect(e.some((x) => transverse(x) && Math.abs(u(x.a) - edge) < 0.5 && x.a.z < l.z - run.rise - 1)).toBe(
      false,
    );
  });

  it(`${P}: výkon – vřetenové schodiště (stovky kusů) do 2 s`, () => {
    const list = stairSolids(stair('spiral', ''));
    const t0 = Date.now();
    solidEdges(list);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});

describe('fronta R2812-3: podhled ramene je ve 3D jedna plocha', () => {
  /** Hrany společné dvěma šikmým ploškám podhledu: kolik jich je a kolik se jich kreslí. */
  const inSoffit = (s: ReturnType<typeof stairSolids>) => {
    const down = new Map<string, number>();
    const id = (x: Seg) =>
      [x.a, x.b]
        .map((p) => [p.x, p.y, p.z].map(Math.round).join())
        .sort()
        .join('|');
    for (const x of s)
      for (const f of x.faces) {
        // Newellova normála: ploška míří dolů, má-li v půdorysu zápornou plochu a není svislá.
        const area = f.reduce((sum, p, i) => {
          const q = f[(i + 1) % f.length]!;
          return sum + p.x * q.y - q.x * p.y;
        }, 0);
        // Vodorovná ploška (rameno dosedá na podlahu) tvoří se šikmým podhledem skutečnou hranu.
        if (area > -100 || f.every((p) => Math.abs(p.z - f[0]!.z) < 0.01)) continue;
        f.forEach((a, i) => {
          const k = id({ a, b: f[(i + 1) % f.length]! });
          down.set(k, (down.get(k) ?? 0) + 1);
        });
      }
    const shared = [...down.values()].filter((n) => n > 1).length;
    const e = segs(solidEdges(withSoffit(s)));
    return { shared, drawn: e.filter((x) => (down.get(id(x)) ?? 0) > 1).length, all: e.length };
  };

  for (const [shape, asm] of [
    ['curved', 'zb-deska'],
    ['L-winders', 'zb-deska'],
    ['U-winders', 'zb-deska'],
  ] as const)
    it(`fronta R2812-3: ${shape} – plošky podhledu nemají mezi sebou hrany`, () => {
      const g = stair(shape, asm);
      const r = inSoffit(stairSolids(g));
      expect(r.shared).toBeGreaterThan(3);
      expect(r.drawn).toBe(0);
      // Hrany stupňů a okraj podhledu zůstávají.
      expect(r.all).toBeGreaterThan(g.layout.treads.length * 4);
    });

  it('fronta R2812-3: rameno s podestou – zlom ramene a podesty zdola zůstává hranou', () => {
    const list = stairSolids(stair('straight-landing', 'zb-deska'));
    expect(solidEdges(withSoffit(list))).toEqual(solidEdges(list));
  });
});
