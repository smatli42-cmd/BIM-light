// Síť trojúhelníků (docs/STAV-tvary-3d.md T1): uzavřenost, řez, silueta, hloubka, vyznačené hrany, stínování.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { bowl, sphere, torus, turned, upright } from '../testing/mesh-shapes.ts';
import { flipTriangles } from './check.ts';
import { regionLoops } from './planar-boundary.ts';
import {
  cutMesh,
  edges3d,
  mapMesh,
  meshBuffers,
  meshProblem,
  meshSilhouette,
  meshVolume,
  pointsBox,
  rayDepth,
  visibleEdges,
  type MeshView,
  type TriMesh,
} from './index.ts';

const T = 'STAV-tvary-3d T1';
const O: Vec3 = { x: 0, y: 0, z: 0 };
/** Pohled zepředu: vpravo x, nahoru z, do hloubky y. */
const front: MeshView = { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y };
/** Shora: vpravo x, nahoru y, do hloubky −z. */
const top: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };
const FULL = { near: -Infinity, far: Infinity };
const ngon = (r: number, n = 48) => (n / 2) * r * r * Math.sin((2 * Math.PI) / n);
const radii = (r: readonly Vec2[], c: Vec2 = { x: 0, y: 0 }) =>
  r.map((p) => Math.hypot(p.x - c.x, p.y - c.y));

describe(`${T} / 1: kontrola sítě`, () => {
  it(`${T} / 1: koule, mísa a prstenec jsou uzavřené s kladným objemem`, () => {
    const s = sphere(100, O);
    expect(meshProblem(s)).toBeNull();
    const v = (4 / 3) * Math.PI * 1e6;
    expect(meshVolume(s)).toBeGreaterThan(v * 0.98);
    expect(meshVolume(s)).toBeLessThan(v);
    expect(meshProblem(bowl(O))).toBeNull();
    expect(meshVolume(torus(100, 20, O)) / (2 * Math.PI ** 2 * 100 * 400)).toBeCloseTo(1, 1);
  });

  it(`${T} / 1: chybějící a dvojitý trojúhelník, obrácené normály, nulový objem a příliš mnoho trojúhelníků`, () => {
    const s = sphere(100, O);
    const bad = (triangles: readonly number[]): TriMesh => ({ ...s, triangles });
    expect(meshProblem(bad(s.triangles.slice(3)))).toMatch(/není uzavřené/);
    expect(meshProblem(bad([...s.triangles, ...s.triangles.slice(0, 3)]))).toMatch(/není uzavřené/);
    expect(meshProblem(bad(flipTriangles(s.triangles)))).toMatch(/nemá objem/);
    expect(meshProblem(mapMesh(s, (p) => ({ ...p, z: 0 })))).toMatch(/nemá objem/);
    expect(meshProblem(sphere(100, O, 240))).toMatch(/trojúhelníků, nejvýš 20000/);
    expect(meshProblem(mapMesh(s, (p) => ({ ...p, z: NaN })))).toMatch(/neplatný bod/);
    expect(meshProblem({ points: [], triangles: [], edges: [] })).toMatch(/není uzavřené/);
  });
});

describe(`${T} / 2: řez rovinou`, () => {
  it(`${T} / 2: koule 60 mm od středu = kruh R 80, i přesně vrcholem sítě; mimo = nic`, () => {
    const [p, ...rest] = cutMesh(sphere(100, O), front, 60);
    expect(rest).toHaveLength(0);
    for (const r of radii(p!.outer)) expect(Math.abs(r - 80)).toBeLessThan(0.6);
    expect(cutMesh(sphere(100, O), front, 0)).toHaveLength(1);
    expect(polygonsArea(cutMesh(sphere(100, O), front, 0))).toBeCloseTo(ngon(100), 0);
    expect(cutMesh(sphere(100, O), front, 150)).toEqual([]);
  });

  it(`${T} / 2: mísa středem = tvar U bez otvoru, prstenec vodorovně = mezikruží, svisle = dva kruhy`, () => {
    const u = cutMesh(bowl(O), front, 0);
    expect(u).toHaveLength(1);
    expect(u[0]!.holes).toHaveLength(0);
    // Dno 200 × 20 a dvě stěny 20 × 80 se sraženým okrajem 20 × 20.
    expect(polygonsArea(u)).toBeCloseTo(200 * 20 + 2 * (20 * 60 + 200), 0);
    const ring = cutMesh(torus(100, 20, O), top, 0);
    expect(ring).toHaveLength(1);
    expect(ring[0]!.holes).toHaveLength(1);
    expect(polygonsArea(ring)).toBeCloseTo(ngon(120) - ngon(80), 0);
    const two = cutMesh(torus(100, 20, O), front, 0);
    expect(two).toHaveLength(2);
    expect(polygonsArea(two)).toBeCloseTo(2 * ngon(20, 24), 0);
  });

  it(`${T} / 2: neuzavřená síť se neřeže (bez pádu)`, () => {
    const s = sphere(100, O);
    expect(cutMesh({ ...s, triangles: s.triangles.slice(300) }, front, 5)).toEqual([]);
  });
});

it(`${T} / 2: rovina přesně v předním i zadním líci dá plochu líce jako u hranolů`, () => {
  const c = turned(
    [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 100 },
      { x: 0, y: 100 },
    ],
    O,
  );
  const up: MeshView = { flat: (p) => ({ x: p.x, y: -p.y }), depth: (p) => p.z };
  for (const d of [0, 50, 100]) expect(polygonsArea(cutMesh(c, up, d)), `${d}`).toBeCloseTo(ngon(50), 3);
  expect(cutMesh(c, up, 101)).toEqual([]);
});

describe(`${T} / 3: silueta`, () => {
  it(`${T} / 3: koule = kruh R 100, prstenec zepředu = kruh s otvorem, z boku bez otvoru`, () => {
    const s = meshSilhouette(sphere(100, O), front);
    expect(s).toHaveLength(1);
    expect(polygonsArea(s)).toBeCloseTo(ngon(100), -1);
    const t = meshSilhouette(upright(torus(100, 20, O)), front);
    expect(t).toHaveLength(1);
    expect(t[0]!.holes).toHaveLength(1);
    expect(polygonsArea(t)).toBeCloseTo(ngon(120) - ngon(80), -1);
    const side = meshSilhouette(torus(100, 20, O), front);
    expect(side[0]!.holes).toHaveLength(0);
    expect(polygonsArea(side)).toBeCloseTo(200 * 40 + ngon(20, 24), -1);
  });

  it(`${T} / 3: šikmý pohled na prstenec a mísu – jedna souvislá plocha, žádné zbytky`, () => {
    for (const deg of [1, 7, 20, 33, 45, 61, 80, 89]) {
      const a = (deg * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const v: MeshView = {
        flat: (p) => ({ x: p.x, y: p.z * c + p.y * s }),
        depth: (p) => p.y * c - p.z * s,
      };
      expect(meshSilhouette(bowl(O), v), `mísa ${deg}°`).toHaveLength(1);
      const t = meshSilhouette(torus(100, 20, O), v);
      expect(t, `prstenec ${deg}°`).toHaveLength(1);
      expect(t[0]!.holes, `prstenec ${deg}°`).toHaveLength(deg > 14 ? 1 : 0);
      for (const r of radii(t[0]!.outer)) expect(r).toBeLessThan(120.1);
    }
  });

  it(`${T} / 3: stojící prstenec natočený kolem svislé osy – jeden obrys, nejvýš jeden otvor (nález revize)`, () => {
    const rings = [
      { m: upright(torus(60, 16, O)), at: [60, 68, 112] },
      { m: upright(torus(100, 30, O)), at: [68, 112, 248, 292] },
      { m: upright(torus(300, 3, O)), at: [5, 40, 85, 95, 170] },
    ];
    for (const { m, at } of rings)
      for (const deg of [...at, ...Array.from({ length: 20 }, (_, i) => i * 18 + 3)]) {
        const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
        const v: MeshView = {
          flat: (p) => ({ x: p.x * c + p.y * s, y: p.z }),
          depth: (p) => p.y * c - p.x * s,
        };
        const g = meshSilhouette(m, v);
        expect(g, `${deg}°`).toHaveLength(1);
        expect(g[0]!.holes.length, `${deg}°`).toBeLessThanOrEqual(1);
      }
  });

  it(`${T} / 3: obrys se spojí i u zvlněného povrchu (křížení ze zaokrouhlení se dělí znovu)`, () => {
    let k = 1;
    const noise = () => ((k = (k * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;
    const ball = sphere(100, O, 64);
    const points = ball.points.map((p) => {
      const f = 1 + noise();
      return { x: p.x * f, y: p.y * f, z: p.z * f };
    });
    const segs = (m: TriMesh) =>
      Array.from({ length: m.triangles.length / 3 }, (_, i) =>
        [0, 1, 2].map((j) => front.flat(m.points[m.triangles[i * 3 + j]!]!)),
      )
        .filter(([a, b, c]) => (b!.x - a!.x) * (c!.y - a!.y) - (b!.y - a!.y) * (c!.x - a!.x) > 0)
        .flatMap((t) =>
          t.map((p, i) => {
            const q = t[(i + 1) % 3]!;
            const g = (x: number) => Math.round((x + 200) * 100);
            return { ax: g(p.x), ay: g(p.y), bx: g(q.x), by: g(q.y), m: 1 };
          }),
        );
    expect(regionLoops(segs({ ...ball, points }))).not.toBeNull();
    expect(meshSilhouette({ ...ball, points }, front)).toHaveLength(1);
  });

  it(`${T} / 3: polovina koule za rovinou řezu a hloubka pohledu`, () => {
    const half = (near: number, far: number) =>
      polygonsArea(meshSilhouette(sphere(100, O), front, { near, far }));
    expect(half(60, Infinity)).toBeCloseTo(polygonsArea(cutMesh(sphere(100, O), front, 60)), -1);
    expect(half(-Infinity, -60)).toBeCloseTo(polygonsArea(cutMesh(sphere(100, O), front, -60)), -1);
    expect(half(-10, 10)).toBeCloseTo(ngon(100), -1);
    expect(half(150, Infinity)).toBe(0);
  });
});

describe(`${T} / 4–5: hloubka a vyznačené hrany`, () => {
  it(`${T} / 5: hloubka v bodě = přední líc; za rovinou řezu vnitřní plocha mísy`, () => {
    const ray = rayDepth(sphere(100, O), front);
    expect(ray({ x: 0, y: 0 })).toBeCloseTo(-100, 0);
    expect(ray({ x: 60, y: 0 })).toBeCloseTo(-80, 0);
    expect(ray({ x: 0, y: 101 })).toBeNull();
    expect(rayDepth(bowl(O), front, 0)({ x: 0, y: 50 })).toBeCloseTo(80, 0);
  });

  const edgesOf = (m: TriMesh, v: MeshView, near = -Infinity) => {
    const range = { near, far: Infinity };
    return visibleEdges(m, v, rayDepth(m, v, near), range, meshSilhouette(m, v, range));
  };
  const length = (ls: readonly (readonly Vec2[])[]) =>
    ls.reduce(
      (s, l) => s + l.slice(1).reduce((x, p, i) => x + Math.hypot(p.x - l[i]!.x, p.y - l[i]!.y), 0),
      0,
    );

  it(`${T} / 4: vnitřní okraj mísy je vidět shora celý, zepředu zakrytý, v řezu za rovinou jednou`, () => {
    const m = bowl(O);
    expect(length(edgesOf(m, top))).toBeCloseTo(48 * 2 * 80 * Math.sin(Math.PI / 48), 0);
    expect(edgesOf(m, front)).toEqual([]);
    expect(length(edgesOf(m, front, 0))).toBeCloseTo(160, 0);
  });

  it(`${T} / 4: šikmo shora je vidět zadní část okraje, přední zakryje stěna; hrana na siluetě se neopakuje`, () => {
    const a = (20 * Math.PI) / 180;
    const v: MeshView = {
      flat: (p) => ({ x: p.x, y: p.z * Math.cos(a) + p.y * Math.sin(a) }),
      depth: (p) => p.y * Math.cos(a) - p.z * Math.sin(a),
    };
    const seen = length(edgesOf(bowl(O), v));
    const all = length([bowl(O).edges[0]!.map((i) => v.flat(bowl(O).points[i]!))]);
    expect(seen).toBeGreaterThan(all * 0.4);
    expect(seen).toBeLessThan(all * 0.95);
    // Hrana na největším obvodu koule = silueta shora.
    const s = sphere(100, O);
    const rim = s.points.flatMap((p, i) => (Math.abs(p.z) < 1e-6 ? [i] : []));
    expect(edgesOf({ ...s, edges: [[...rim, rim[0]!]] }, top)).toEqual([]);
  });
});

describe(`${T} / 6: síť pro 3D`, () => {
  const place = { key: 'a', point: (p: Vec3) => p, dir: (p: Vec3) => p, mirror: false };

  it(`${T} / 6: koule má plynulé normály, hrana mísy zůstane ostrá`, () => {
    const b = meshBuffers(sphere(100, O), place);
    expect(b.positions).toHaveLength(b.normals.length);
    for (let i = 0; i < b.positions.length; i += 3) {
      const d = [0, 1, 2].reduce((s, k) => s + (b.positions[i + k]! / 100) * b.normals[i + k]!, 0);
      expect(d).toBeGreaterThan(0.99);
    }
    const w = meshBuffers(bowl(O), place);
    const tops = new Set<number>();
    for (let i = 0; i < w.positions.length; i += 3)
      if (w.positions[i + 2] === 100) tops.add(Math.round(w.normals[i + 2]! * 100) / 100);
    // Okraj sražený 45°: vnější stěna 0, sražení cos 45°.
    expect([...tops].sort()).toEqual([0, 0.71]);
    const e = edges3d(bowl(O), [], []);
    expect(e.lines.length + e.rounded.length).toBeGreaterThanOrEqual(48 * 6);
  });

  it(`${T} / 6: zrcadlený kus má normály ven a stejnou síť hran`, () => {
    const m = bowl({ x: 300, y: 0, z: 0 });
    const flip = (p: Vec3) => ({ ...p, x: -p.x });
    const b = meshBuffers(m, { key: 'b', point: flip, dir: flip, mirror: true });
    const mesh = mapMesh(m, flip, true);
    expect(meshProblem(mesh)).toBeNull();
    expect(pointsBox(mesh.points).x).toBeCloseTo(-400);
    mesh.triangles.forEach((v, i) => {
      expect(b.positions[i * 3]).toBe(mesh.points[v]!.x);
      const t = Math.floor(i / 3) * 9;
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = b.positions.slice(t, t + 9) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      const n = [
        (by - ay) * (cz - az) - (bz - az) * (cy - ay),
        (bz - az) * (cx - ax) - (bx - ax) * (cz - az),
        (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
      ];
      expect(n.reduce((s, x, k) => s + x * b.normals[i * 3 + k]!, 0)).toBeGreaterThan(0);
    });
  });

  it(`${T} / 3: celá silueta má stejný obsah jako bez oříznutí hloubkou`, () => {
    const s = upright(torus(100, 20, O));
    expect(polygonsArea(meshSilhouette(s, front, { near: -500, far: 500 }))).toBeCloseTo(
      polygonsArea(meshSilhouette(s, front, FULL)),
      0,
    );
  });
});
