import { beforeAll, describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { prism } from '../stair/prism.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { blendMeshes, type Blend } from './blend.ts';
import { meshProblem, meshVolume } from './check.ts';
import { facesMesh } from './crease.ts';
import { solidKernel, type SolidKernel } from './kernel.ts';
import type { TriMesh } from './types.ts';

const J = 'STAV-tvary-3d J';

type P2 = readonly [number, number];
const solid = (ring: readonly P2[], z: number, dz: number): TriMesh => {
  const at = (h: number): Vec3[] => ring.map(([x, y]) => ({ x, y, z: h }));
  return facesMesh(prism(at(z), at(z + dz)));
};
const box = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
  solid([[x, y], [x + dx, y], [x + dx, y + dy], [x, y + dy]], z, dz); // prettier-ignore
/** Válec se svislou osou. */
const post = (x: number, y: number, z: number, r: number, h: number, n = 48) =>
  solid(
    Array.from({ length: n }, (_, i): P2 => {
      const t = (2 * Math.PI * i) / n;
      return [x + r * Math.cos(t), y + r * Math.sin(t)];
    }),
    z,
    h,
  );
const turned = (m: TriMesh, f: (p: Vec3) => Vec3): TriMesh => ({ ...m, points: m.points.map(f) });
/** Otočení kolem osy x (kladné = z k y) se středem v `o`. */
const tilt = (m: TriMesh, deg: number, o: Vec3) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return turned(m, (p) => {
    const [y, z] = [p.y - o.y, p.z - o.z];
    return { x: p.x, y: o.y + y * c + z * s, z: o.z - y * s + z * c };
  });
};

/** Výsledek i se sítí prvního kusu. */
const whole = (b: Blend) => ({ ...b, mesh: (b.pieces[0] as Blend['pieces'][0]).mesh });

const slab = () => box(0, 0, 0, 400, 300, 50);
const wall = () => box(0, 100, 40, 400, 50, 200);

describe(`${J}: sloučení těles se zaobleným spojem`, () => {
  let k: SolidKernel;
  beforeAll(async () => {
    await loadTestKernel();
    k = solidKernel() as SolidKernel;
  });
  /** Sloučí a zkontroluje, že je z toho jeden uzavřený plášť; vrátí i objem, který zaoblení přidalo. */
  const blend = (bodies: TriMesh[], r: number, pieces = 1) => {
    const b = whole(blendMeshes(k, bodies, () => r));
    const sharp = whole(blendMeshes(k, bodies, () => 0));
    for (const p of b.pieces) expect(meshProblem(p.mesh)).toBeNull();
    expect(b.pieces).toHaveLength(pieces);
    return {
      ...b,
      added: meshVolume(b.mesh) - meshVolume(sharp.mesh),
    };
  };
  /** Hranoly spojené v jedno těleso. */
  const joined = (...list: TriMesh[]) => whole(blendMeshes(k, list, () => 0)).mesh;
  /** Vyznačené hrany výsledku, které mají střed uvnitř kvádru. */
  const linesIn = (m: TriMesh, lo: Vec3, hi: Vec3) =>
    m.edges.flatMap((l) =>
      l.slice(1).flatMap((b, i) => {
        const [p, q] = [m.points[l[i] as number] as Vec3, m.points[b] as Vec3];
        const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 };
        const inside = (['x', 'y', 'z'] as const).every((a) => mid[a] > lo[a] && mid[a] < hi[a]);
        return inside ? [mid] : [];
      }),
    );

  it(`${J} / 2: kolmý spoj je oblouk zadaného poloměru a přidá (1 − π/4)·R² na délku spoje`, () => {
    const r = 30;
    const b = blend([slab(), wall()], r);
    const exact = 2 * 400 * (1 - Math.PI / 4) * r * r;
    expect(b.added / exact).toBeGreaterThan(0.99);
    expect(b.added / exact).toBeLessThan(1.03);
    // Body oblouku leží na kouli: 30 mm od osy ve výšce 80, 30 mm před stěnou.
    const arc = b.mesh.points.filter((p) => p.z > 50.5 && p.z < 79.5 && p.y < 99.5);
    expect(arc.length).toBeGreaterThan(5);
    for (const p of arc) expect(Math.abs(Math.hypot(p.y - 70, p.z - 80) - r)).toBeLessThan(0.3);
    expect(b.tight).toEqual([]);
  });

  it(`${J} / 3: zaoblený spoj nemá čáru, ostrý ji má; oblouk na čele stěny se kreslí`, () => {
    const [lo, hi] = [{ x: 5, y: 60, z: 45 }, { x: 395, y: 190, z: 85 }]; // prettier-ignore
    expect(linesIn(blend([slab(), wall()], 30).mesh, lo, hi)).toEqual([]);
    expect(linesIn(whole(blendMeshes(k, [slab(), wall()], () => 0)).mesh, lo, hi).length).toBeGreaterThan(0);
    const front = linesIn(blend([slab(), wall()], 30).mesh, { ...lo, x: -1 }, { ...hi, x: 1 });
    expect(front.length).toBeGreaterThan(10);
  });

  it(`${J} / 4: koule obejde roh hranolu a patu válce bez čáry`, () => {
    const pillar = blend([slab(), box(100, 100, 40, 100, 100, 200)], 30);
    // Rovné úseky a kolem rohů celý prstenec: 2π · ∫ρ·h dρ = 2π · R³ · (5/6 − π/4).
    const exact = 400 * (1 - Math.PI / 4) * 900 + 2 * Math.PI * 30 ** 3 * (5 / 6 - Math.PI / 4);
    expect(pillar.added / exact).toBeGreaterThan(0.99);
    expect(pillar.added / exact).toBeLessThan(1.03);
    expect(linesIn(pillar.mesh, { x: 60, y: 60, z: 50.5 }, { x: 240, y: 240, z: 79 })).toEqual([]);

    const round = blend([slab(), post(200, 150, 40, 60, 200)], 30);
    expect(linesIn(round.mesh, { x: 100, y: 50, z: 45 }, { x: 300, y: 250, z: 85 })).toEqual([]);
    for (const p of round.mesh.points.filter((q) => q.z > 51 && q.z < 79)) {
      const d = Math.hypot(Math.hypot(p.x - 200, p.y - 150) - 90, p.z - 80);
      expect(Math.abs(d - 30)).toBeLessThan(0.6);
    }
  });

  it(`${J} / 4: tři tělesa v koutě spojí kulový kout bez čar`, () => {
    const b = blend([slab(), wall(), box(180, 0, 40, 50, 300, 200)], 30);
    expect(b.pieces[0]?.from).toEqual([0, 1, 2]);
    // Střed koule v koutě je 30 mm od všech tří ploch.
    const near = b.mesh.points.filter(
      (p) => p.x > 151 && p.x < 179 && p.y > 71 && p.y < 99 && p.z > 51 && p.z < 79,
    );
    expect(near.length).toBeGreaterThan(20);
    for (const p of near) expect(Math.abs(Math.hypot(p.x - 150, p.y - 70, p.z - 80) - 30)).toBeLessThan(0.3);
    expect(linesIn(b.mesh, { x: 120, y: 40, z: 50.5 }, { x: 290, y: 210, z: 230 })).toEqual([]);
  });

  it(`${J} / 4: šikmá stěna má na obou stranách oblouk stejného poloměru`, () => {
    const b = blend([slab(), tilt(box(50, 130, 20, 300, 40, 250), 25, { x: 0, y: 150, z: 50 })], 25);
    expect(b.tight).toEqual([]);
    expect(linesIn(b.mesh, { x: 60, y: 0, z: 50.5 }, { x: 340, y: 300, z: 75 })).toEqual([]);
    expect(b.added).toBeGreaterThan(0);
  });

  it(`${J} / 4: válec napojený do válce je plynulý`, () => {
    const lying = turned(post(0, 0, -200, 60, 400), (p) => ({ x: p.z, y: p.y, z: -p.x }));
    const b = blend([lying, post(0, 0, 0, 40, 200)], 20);
    expect(b.tight).toEqual([]);
    expect(linesIn(b.mesh, { x: -90, y: -70, z: 5 }, { x: 90, y: 70, z: 100 })).toEqual([]);
    expect(b.mesh.triangles.length / 3).toBeLessThan(6000);
  });

  it(`${J} / 4: ve vnitřním rohu se oba oblouky potkají v pokosu`, () => {
    const b = blend([slab(), joined(box(100, 60, 40, 200, 50, 200), box(100, 110, 40, 50, 130, 200))], 30);
    expect(b.tight).toEqual([]);
    const length = 200 + 50 + 150 + 130 + 50 + 180;
    expect(b.added).toBeGreaterThan(0.95 * length * (1 - Math.PI / 4) * 900);
    // Pokos: ve svislé hraně vnitřního rohu končí zaoblení ve výšce poloměru.
    const edge = b.mesh.points.filter((p) => Math.hypot(p.x - 150, p.y - 110) < 0.5 && p.z < 230);
    expect(Math.max(...edge.map((p) => p.z))).toBeCloseTo(80, 0);
  });

  it(`${J} / 5: dvě oddělené dvojice zůstanou dvěma kusy`, () => {
    const two = [
      slab(),
      box(20, 20, 40, 50, 50, 100),
      box(1000, 0, 0, 100, 100, 50),
      box(1020, 20, 40, 50, 50, 90),
    ];
    expect(blend(two, 10, 2).pieces.map((p) => p.from)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it(`${J} / 5: každý spoj může mít svůj poloměr`, () => {
    const bodies = [slab(), wall(), box(180, 0, 40, 50, 300, 200)];
    const b = blendMeshes(k, bodies, (i, j) => (i + j === 1 ? 30 : 12));
    expect(meshProblem(whole(b).mesh)).toBeNull();
    expect(b.tight).toEqual([]);
  });

  it(`${J} / 7: koule, která se do kouta nevejde, se ohlásí`, () => {
    const sides = [box(100, 110, 40, 50, 130, 200), box(250, 110, 40, 50, 130, 200)];
    const bodies = [slab(), joined(box(100, 60, 40, 200, 50, 200), ...sides)];
    expect(blendMeshes(k, bodies, () => 30).tight).toEqual([]);
    expect(blendMeshes(k, bodies, () => 70).tight).toEqual([[0, 1]]);
  });
});
