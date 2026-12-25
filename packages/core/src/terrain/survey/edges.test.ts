// Terénní hrany, zídky a obrubníky (docs/navrh-teren.md, T2 1–4 a 6). Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import type { Breakline, BreakVertex } from '../breakline-types.ts';
import { terrainContours } from '../contours.ts';
import { encodeHeights } from '../grid.ts';
import { heightAtJtsk } from '../height.ts';
import type { SurveyPoint } from '../survey-types.ts';
import type { GridSource, Terrain } from '../types.ts';
import { surveyTin, terrainEdges, terrainMesh } from './surface.ts';

const [E, N] = [-700_100, -1_060_100];
type XY = readonly [x: number, y: number];
const point = (x: number, y: number, z: number, more: Partial<SurveyPoint> = {}): SurveyPoint => ({ no: '', e: E + x, n: N + y, z, from: 'text', ...more }); // prettier-ignore
const vertex = ([x, y]: XY): BreakVertex => ({ e: E + x, n: N + y });
const line = (pts: readonly XY[], more: Partial<Breakline> = {}): Breakline => ({ id: 'h', kind: 'slope', name: 'Hrana', sourceId: 's', vertices: pts.map(vertex), ...more }); // prettier-ignore
const terrain = (points: readonly SurveyPoint[], breaklines: readonly Breakline[], more: Partial<Terrain> = {}): Terrain => ({
  id: 't', status: 'existing', maxEdge: 100, breaklines,
  sources: [{ id: 's', kind: 'points', origin: 'other', fetched: '2026-12-25', file: 'v.dxf', points, reading: { format: 'dxf' } }],
  ...more,
}); // prettier-ignore
const zs = (t: Terrain, i = 0) => terrainEdges(t)[i]!.vertices.map((v) => (v.z === null ? null : Math.round(v.z * 1000) / 1000)); // prettier-ignore
const at = (t: Terrain, x: number, y: number) => heightAtJtsk(t, E + x, N + y)!;

/** Rovina 250 dole (y < 0) a 253 nahoře (y > 0), body po 5 m; na čáře y = 0 leží jen `on`. */
const flats = (on: readonly SurveyPoint[], low = 250, high = 253) => [
  ...[-20, -15, -10, -5, 5, 10, 15, 20].flatMap((y) =>
    [-20, -14, -7, 1, 8, 13, 20].map((x) => point(x, y, y < 0 ? low : high)),
  ),
  ...on,
];

/** Přejde nějaký trojúhelník sítě přes úsečku čáry? */
function crossed(t: Terrain, [ax, ay]: XY, [bx, by]: XY, eps = 1e-4) {
  const len = Math.hypot(bx - ax, by - ay);
  const side = (px: number, py: number) => (bx - ax) * (py - N - ay) - (by - ay) * (px - E - ax);
  const along = (px: number, py: number) => ((px - E - ax) * (bx - ax) + (py - N - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2); // prettier-ignore
  return terrainMesh(t)!.triangles.some((tri) =>
    tri.some((p, i) => {
      const q = tri[(i + 1) % 3]!;
      const [a, b] = [side(p[0], p[1]), side(q[0], q[1])];
      if (Math.abs(a) < eps * len || Math.abs(b) < eps * len || a > 0 === b > 0) return false;
      const k = a / (a - b);
      const s = along(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k);
      return s > 1e-4 && s < 1 - 1e-4;
    }),
  );
}

describe('navrh-teren T2: hrana svahu', () => {
  const edge: readonly XY[] = [[-20, 0], [-14, 0], [-8, 0], [10, 0], [20, 0]]; // prettier-ignore
  const on = [point(-20, 0, 253), point(-8, 0.03, 252.4), point(4, -0.02, 252.8), point(10, 0, 252)];

  it('navrh-teren T2 1: vrchol na bodě má jeho výšku, mezi body je v poměru délek a označený', () => {
    const t = terrain(flats(on), [line(edge, { end: 'cut' })]);
    const r = terrainEdges(t)[0]!;
    expect(r.points).toBe(4);
    expect(r.state).toBe('ok');
    // Bod mezi vrcholy se do hrany vložil.
    expect(r.vertices.map((v) => v.own)).toEqual([0, 1, 2, null, 3, 4]);
    expect(r.vertices.map((v) => v.from)).toEqual(['point', 'between', 'point', 'point', 'point', null]);
    expect(zs(t)).toEqual([253, 252.7, 252.4, 252.8, 252, null]);
    for (const p of on) expect(heightAtJtsk(t, p.e, p.n)).toBe(p.z);
    expect(at(t, -14, 0.015)).toBeCloseTo(252.7, 2);
  });

  it('navrh-teren 3.2: odchylka bodu od čáry je 5 cm a jde změnit', () => {
    const off = flats([point(-20, 0, 253), point(0, 0.08, 252), point(20, 0, 253)]);
    const ends: readonly XY[] = [[-20, 0], [20, 0]]; // prettier-ignore
    expect(terrainEdges(terrain(off, [line(ends)]))[0]!.points).toBe(2);
    expect(terrainEdges(terrain(off, [line(ends, { tolerance: 0.1 })]))[0]!.points).toBe(3);
  });

  it('navrh-teren T2 2: konec za posledním bodem je bez výšky, dokud se nerozhodne', () => {
    const t = terrain(flats(on), [line(edge)]);
    const r = terrainEdges(t)[0]!;
    expect(r.state).toBe('open');
    expect(r.open).toEqual({ start: false, end: true });
    expect(zs(t).at(-1)).toBeNull();
    // Uříznutý konec i čekající konec do sítě nevstoupí: přes jeho místo trojúhelníky jdou.
    expect(crossed(t, [-20, 0], [-14, 0])).toBe(false);
    expect(crossed(t, [10, 0], [20, 0])).toBe(true);
    const around = terrain(flats(on), [line(edge, { end: 'around' })]);
    const last = terrainEdges(around)[0]!.vertices.at(-1)!;
    expect(last.from).toBe('around');
    expect(last.z).toBeCloseTo(at(terrain(flats(on), []), 20, 0), 6);
    expect(crossed(around, [10, 0], [20, 0])).toBe(false);
    const written = line(edge).vertices.map((v, i) => (i === 4 ? { ...v, z: 251.5, from: 'manual' as const } : v)); // prettier-ignore
    const manual = terrain(flats(on), [line(edge, { vertices: written })]);
    expect(terrainEdges(manual)[0]).toMatchObject({ state: 'ok' });
    expect(at(manual, 20, 0)).toBeCloseTo(251.5, 6);
  });

  it('navrh-teren T2 2: hrana s jedním bodem zůstane podkladem', () => {
    const one = flats([point(0, 0, 252)]);
    const t = terrain(one, [line([[-15, 0], [0, 0], [15, 0]])]); // prettier-ignore
    expect(terrainEdges(t)[0]).toMatchObject({ state: 'few', points: 1 });
    expect(terrainMesh(t)!.triangles).toEqual(terrainMesh(terrain(one, []))!.triangles);
  });

  it('navrh-teren T2 3: trojúhelníky hranu nepřekročí a vrstevnice se na ní zlomí', () => {
    // Horní hrana svahu: nad ní rovina 253, pod ní svah k patě y = −10.
    const pts = [
      ...[2, 9, 16].flatMap((y) => [-20, -9, 3, 12, 20].map((x) => point(x, y, 253))),
      ...[-10, -17].flatMap((y) => [-20, -6, 5, 11, 20].map((x) => point(x, y, 250))),
      point(-20, 0, 253),
      point(20, 0, 253),
    ];
    const ends: readonly XY[] = [[-20, 0], [20, 0]]; // prettier-ignore
    const [without, t] = [terrain(pts, []), terrain(pts, [line(ends)])];
    expect(crossed(without, ...(ends as [XY, XY]))).toBe(true);
    expect(crossed(t, ...(ends as [XY, XY]))).toBe(false);
    expect(at(t, 0, 0)).toBeCloseTo(253, 6);
    // Svah začíná přesně na hraně: nad ní žádná vrstevnice, pod ní po celé délce.
    const lines = terrainContours(t, 0.5).filter((c) => c.z < 253);
    expect(lines.length).toBeGreaterThan(4);
    for (const c of lines) for (const [, n] of c.line) expect(n - N).toBeLessThan(1e-6);
    // Vrstevnice, která hranu křižuje, má na ní vrchol.
    const roof = pts
      .map((p) => (p.n - N > 0 ? { ...p, z: 253 + (p.e - E) * 0.05 } : p))
      .filter((p) => p.n !== N);
    const tilted = terrain([...roof, point(-20, 0, 252), point(20, 0, 254)], [line(ends)]);
    const cross = terrainContours(tilted, 0.5).filter((c) => c.line.some((p) => p[1] - N > 1) && c.line.some((p) => p[1] - N < -1)); // prettier-ignore
    expect(cross.length).toBeGreaterThan(0);
    for (const c of cross) expect(Math.min(...c.line.map((p) => Math.abs(p[1] - N)))).toBeLessThan(1e-6);
  });

  it('navrh-teren 3.2: uzavřená čára se dopočítá i přes svůj začátek', () => {
    const ring: readonly XY[] = [[-3, -3], [3, -3], [3, 3], [-3, 3], [-3, -3]]; // prettier-ignore
    const t = terrain(flats([point(3, -3, 251), point(-3, 3, 252)]), [line(ring)]);
    const r = terrainEdges(t)[0]!;
    expect(r.state).toBe('ok');
    expect(zs(t)).toEqual([251, 251.5, 252, 251.5, 251]);
  });
});

describe('navrh-teren T2 4: zídka a obrubník', () => {
  const ends: readonly XY[] = [[-20, 0], [20, 0]]; // prettier-ignore
  const head = [point(-20, 0, 250.8), point(0, 0, 250.8), point(20, 0, 250.8)];
  const pts = flats(head, 250, 250.8);

  const check = (t: Terrain) => {
    for (const x of [-15, -3, 6, 17]) {
      expect(at(t, x, 0.06)).toBeCloseTo(250.8, 2);
      expect(at(t, x, -0.03)).toBeCloseTo(250, 2);
      expect(at(t, x, 2.5)).toBeCloseTo(250.8, 2);
      expect(at(t, x, -2.5)).toBeCloseTo(250, 2);
    }
    for (const p of head) expect(heightAtJtsk(t, p.e, p.n)).toBe(p.z);
    // Vrstevnice mezi hlavou a patou běží těsně u zídky, do svahu se nerozlije.
    const lines = terrainContours(t, 0.25).filter((c) => c.z > 250.01 && c.z < 250.79);
    expect(lines.length).toBeGreaterThan(0);
    for (const c of lines)
      for (const [e, n] of c.line)
        if (Math.abs(e - E) < 19 && Math.abs(n - N) < 19) expect(Math.abs(n - N)).toBeLessThan(0.05);
  };

  it('navrh-teren T2 4: zídka 0,8 m z jedné čáry a výšky zídky, nižší strana podle okolí', () => {
    check(terrain(pts, [line(ends, { kind: 'wall', height: 0.8 })]));
    check(terrain(pts, [line([...ends].reverse(), { kind: 'wall', height: 0.8 })]));
    // Bez zídky se výška rozlije do svahu mezi body.
    expect(at(terrain(pts, [line(ends)]), -3, -2.5)).toBeGreaterThan(250.3);
  });

  it('navrh-teren T2 4: dolní strana jde určit ručně', () => {
    const t = terrain(pts, [line(ends, { kind: 'wall', height: 0.8, lowSide: 'left' })]);
    expect(at(t, 6, 0.06)).toBeCloseTo(250, 1);
  });

  it('navrh-teren 3.2: zídka ze dvou souběžných čar', () => {
    const lower = [point(-20, -0.4, 250), point(20, -0.4, 250)];
    const foot = [[-20, -0.4], [20, -0.4]].map((p) => vertex(p as unknown as XY)); // prettier-ignore
    const t = terrain([...pts, ...lower], [line(ends, { kind: 'wall', foot })]);
    expect(terrainEdges(t)[0]!.state).toBe('ok');
    expect(at(t, 6, 0)).toBeCloseTo(250.8, 6);
    expect(at(t, 6, -0.4)).toBeCloseTo(250, 6);
    expect(at(t, 6, -3)).toBeCloseTo(250, 6);
  });

  it('navrh-teren 3.2: zídka ze dvou výšek u bodu (hlava a pata)', () => {
    const both = flats(head.map((p) => ({ ...p, low: 250 })), 250, 250.8); // prettier-ignore
    check(terrain(both, [line(ends, { kind: 'wall' })]));
    // Dva body geodeta u sebe: vyšší je hlava, nižší pata.
    const pairs = flats([...head, ...head.map((p) => ({ ...p, n: p.n - 0.04, z: 250 }))], 250, 250.8);
    check(terrain(pairs, [line(ends, { kind: 'wall' })]));
  });

  it('kontrola rozdílu T2: nižší bod u zídky zůstane v síti, dokud ho pata nenahradí', () => {
    const one = flats([...head, { ...head[0]!, n: head[0]!.n - 0.04, z: 250 }], 250, 250.8);
    const t = terrain(one, [line(ends, { kind: 'wall' })]);
    expect(terrainEdges(t)[0]!.state).toBe('low');
    const low = one.at(-1)!;
    expect(heightAtJtsk(t, low.e, low.n)).toBeCloseTo(250, 6);
  });

  it('navrh-teren 3.2: zídka bez dolní výšky ji nehádá, je zatím hranou a hlásí se', () => {
    const t = terrain(pts, [line(ends, { kind: 'wall' })]);
    expect(terrainEdges(t)[0]!.state).toBe('low');
    expect(at(t, 6, -0.03)).toBeCloseTo(250.8, 1);
  });

  it('základy 10 / navrh-teren 3.3: zídka až ke kraji zaměření nechá síť s okolím bez děr', () => {
    const step = 2;
    const count = 61;
    const list = Array.from({ length: count * count }, () => 250.4);
    const grid: GridSource = { id: 'g', kind: 'grid', origin: 'other', fetched: '2026-12-25', x0: E - 60, y0: N - 60, step, cols: count, rows: count, ...encodeHeights(list)! }; // prettier-ignore
    const base = terrain(pts, [line(ends, { kind: 'wall', height: 0.8 })]);
    const t = { ...base, sources: [grid, ...base.sources] };
    const area = terrainMesh(t)!.triangles.reduce((sum, [a, b, c]) => sum + ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, 0); // prettier-ignore
    expect(area).toBeCloseTo(120 * 120, 2);
    check(t);
  });
});

describe('navrh-teren T2 6: zkřížené hrany', () => {
  it('navrh-teren T2 6: rozdělí je ve společném bodě a řekne kde a jaké mají výšky', () => {
    const a = [point(-15, -3, 251), point(16, -3, 251)];
    const b = [point(-3, -12, 252), point(-3, 12, 252)];
    const t = terrain(flats([...a, ...b]), [
      line([[-15, -3], [16, -3]], { id: 'a' }),
      line([[-3, -12], [-3, 12]], { id: 'b' }),
    ]); // prettier-ignore
    const [c, ...more] = surveyTin(t)!.crossings!;
    expect(more).toEqual([]);
    expect(c!.at[0] - E).toBeCloseTo(-3, 6);
    expect(c!.at[1] - N).toBeCloseTo(-3, 6);
    expect([c!.za, c!.zb].sort()).toEqual([251, 252]);
    expect(at(t, -3, -3)).toBeCloseTo(251.5, 6);
    for (const [p, q] of [[[-15, -3], [16, -3]], [[-3, -12], [-3, 12]]] as const) expect(crossed(t, p, q)).toBe(false); // prettier-ignore
  });

  it('navrh-teren kap. 5: souběžné, zdvojené a dotýkající se čáry síť nerozbijí', () => {
    const on = [point(-15, -3, 251), point(16, -3, 251), point(0, -3, 251.2), point(0, 11, 252)];
    const same: readonly XY[] = [[-15, -3], [16, -3]]; // prettier-ignore
    const t = terrain(flats(on), [
      line(same, { id: 'a' }),
      line([...same].reverse(), { id: 'b' }),
      line([[0, -3], [16, -3]], { id: 'c' }),
      line([[0, 11], [0, -3]], { id: 'd' }),
    ]); // prettier-ignore
    expect(surveyTin(t)!.crossings).toBeUndefined();
    expect(crossed(t, ...(same as [XY, XY]))).toBe(false);
    for (const p of on) expect(heightAtJtsk(t, p.e, p.n)).toBe(p.z);
  });

  it('navrh-teren kap. 5: 80 náhodných zkřížených hran nechá síť bez děr a překryvů', () => {
    let r = 7;
    const dice = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const some = () => [dice() * 38 - 19, dice() * 38 - 19] as const;
    const lines: Breakline[] = [];
    const pts = flats([]);
    for (let i = 0; i < 80; i++) {
      const [p, q] = [some(), some()];
      pts.push(point(...p, 250 + dice()), point(...q, 250 + dice()));
      lines.push(line([p, q], { id: `h${i}` }));
    }
    const t = terrain(pts, lines);
    const tin = surveyTin(t)!;
    expect(tin.crossings!.length).toBeGreaterThan(400);
    const area = terrainMesh(t)!.triangles.reduce((sum, [a, b, c]) => sum + ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, 0); // prettier-ignore
    expect(area).toBeCloseTo(40 * 40, 4);
    // Cizí bod do 5 cm od čáry k ní patří a ohne ji; dál přes ni nic nejde.
    const over = lines.slice(0, 40).filter((l) => crossed(t, [l.vertices[0]!.e - E, l.vertices[0]!.n - N], [l.vertices[1]!.e - E, l.vertices[1]!.n - N], 0.06)); // prettier-ignore
    expect(over).toEqual([]);
  });
});
