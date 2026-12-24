// Víko řezu obecného tělesa (fronta připomínek PR1209-4): ořez trojúhelníků rovinou nechá otevřenou skořápku,
// tak se řezná plocha doplní – úsečky průsečíku trojúhelníků s rovinou (orientované podle líce) se spojí do
// smyček, smyčky obíhající ven jsou obrys, opačné díry; víc dílů jednoho tělesa (stupně, schodnice) se sjednotí.
// Víko míří proti normále roviny (ven z tělesa), řez je plný jako u stěn. Vše v mm.
import type { Geom, MultiPolygon, Ring } from 'polygon-clipping';
import { polygonClip } from '../covering/robust-clip.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Vec2 } from '../geometry/vec.ts';
import type { CutPlane3d } from '../view-3d/types.ts';

type P = [number, number, number];
type Seg = [string, string];
const NONE = { mesh: [], edges: [] };

/** Průsečík hrany s rovinou; stejná hrana z obou sousedních trojúhelníků dá stejný bod (síť zůstane těsná). */
export function crossPoint(a: P, b: P, da: number, db: number): P {
  const swap = a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2];
  const [p, q, dp, dq] = swap ? [b, a, db, da] : [a, b, da, db];
  const t = dp / (dp - dq);
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
}

const crossP = (x: P, y: P): P => [
  x[1] * y[2] - x[2] * y[1],
  x[2] * y[0] - x[0] * y[2],
  x[0] * y[1] - x[1] * y[0],
];
const dotP = (x: P, y: P) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];

/** Rovina jako o + u·x + v·y (u × v = normála). */
function frame(p: CutPlane3d) {
  const len = Math.hypot(p.normal.x, p.normal.y, p.normal.z) || 1;
  const n: P = [p.normal.x / len, p.normal.y / len, p.normal.z / len];
  const w = crossP(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n);
  const u = w.map((x) => x / Math.hypot(...w)) as P;
  const v = crossP(n, u);
  const o: P = [p.origin.x, p.origin.y, p.origin.z];
  const to2 = (q: P): [number, number] => {
    const d: P = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    return [dotP(d, u), dotP(d, v)];
  };
  const to3 = (x: number, y: number) => o.map((c, k) => c + (u[k] ?? 0) * x + (v[k] ?? 0) * y);
  return { to2, to3 };
}

/** Znaménko objemu sítě (+1 normály ven, −1 síť naruby). */
function orientation(pos: readonly number[]): 1 | -1 {
  let vol = 0;
  for (let i = 0; i + 8 < pos.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => pos.slice(i + k, i + k + 3) as P) as [P, P, P];
    vol += dotP(a, crossP(b, c));
  }
  return vol < 0 ? -1 : 1;
}

/** Úsečky průsečíku (vstup → výstup v pořadí líce); protichůdná dvojice (společná stěna dílů) se zruší. */
function crossSegments(pos: readonly number[], p: CutPlane3d, to2: (q: P) => [number, number]) {
  const { origin: o, normal: n } = p;
  const d = (q: P) => (q[0] - o.x) * n.x + (q[1] - o.y) * n.y + (q[2] - o.z) * n.z;
  const pts = new Map<string, [number, number]>();
  const count = new Map<string, number>();
  const keyOf = (q: P) => {
    const xy = to2(q);
    const k = `${Math.round(xy[0] * 1e3)},${Math.round(xy[1] * 1e3)}`;
    if (!pts.has(k)) pts.set(k, xy);
    return k;
  };
  for (let i = 0; i + 8 < pos.length; i += 9) {
    const tri = [0, 3, 6].map((k) => pos.slice(i + k, i + k + 3) as P);
    const ds = tri.map(d);
    let [entry, exit] = ['', ''];
    tri.forEach((a, k) => {
      const [b, da, db] = [tri[(k + 1) % 3] as P, ds[k] ?? 0, ds[(k + 1) % 3] ?? 0];
      if (da >= 0 === db >= 0) return;
      if (da >= 0) exit = keyOf(crossPoint(a, b, da, db));
      else entry = keyOf(crossPoint(a, b, da, db));
    });
    if (!entry || !exit || entry === exit) continue;
    const back = `${exit}>${entry}`;
    const c = count.get(back) ?? 0;
    if (c > 0) count.set(back, c - 1);
    else count.set(`${entry}>${exit}`, (count.get(`${entry}>${exit}`) ?? 0) + 1);
  }
  const segs = [...count].flatMap(([id, c]) => Array<Seg>(c).fill(id.split('>') as Seg));
  return { pts, segs };
}

/** Orientované úsečky spojené do jednoduchých uzavřených smyček; otevřený zbytek (nečistá síť) se zahodí. */
function loops(segs: readonly Seg[]): string[][] {
  const out = new Map<string, number[]>();
  segs.forEach(([a], i) => out.set(a, [...(out.get(a) ?? []), i]));
  const used = segs.map(() => false);
  const result: string[][] = [];
  segs.forEach((s0, i0) => {
    if (used[i0]) return;
    const path = [s0[0]];
    for (let e = i0; e >= 0;) {
      used[e] = true;
      const next = (segs[e] as Seg)[1];
      const at = path.indexOf(next);
      if (at >= 0) result.push(path.splice(at));
      path.push(next);
      e = (out.get(next) ?? []).find((j) => !used[j]) ?? -1;
    }
  });
  return result.filter((l) => l.length >= 3);
}

const ringArea = (r: Ring) =>
  r.reduce((s, [x, y], i) => {
    const [x1, y1] = r[(i + 1) % r.length] as [number, number];
    return s + x * y1 - x1 * y;
  }, 0) / 2;

/** Plocha víka: sjednocené obrysy minus díry (smyčka obrysu obíhá proti normále roviny). */
function capArea(rings: readonly Ring[], sign: 1 | -1): MultiPolygon {
  const outer = rings.filter((r) => sign * ringArea(r) < 0).map((r): Geom => [r]);
  const holes = rings.filter((r) => sign * ringArea(r) > 0).map((r): Geom => [r]);
  const [first, ...rest] = outer;
  if (!first) return [];
  const all = polygonClip.union(first, ...rest);
  return holes.length ? polygonClip.difference(all, ...holes) : all;
}

/** Víko řezu rovinou: trojúhelníky [x, y, z, …] s normálou proti normále roviny a obrys jako úsečky. */
export function capOf(pos: readonly number[], p: CutPlane3d): { mesh: number[]; edges: number[] } {
  const { to2, to3 } = frame(p);
  const { pts, segs } = crossSegments(pos, p, to2);
  const rings = loops(segs).map((l) => [...l, l[0] as string].map((k) => pts.get(k) as [number, number]));
  if (!rings.length) return NONE;
  let area: MultiPolygon;
  try {
    area = capArea(rings, orientation(pos));
  } catch {
    return NONE;
  }
  const mesh: number[] = [];
  const edges: number[] = [];
  for (const poly of area) {
    const [outer, ...holes] = poly.map((r) => r.slice(0, -1).map(([x, y]) => ({ x, y })));
    if (!outer || outer.length < 3) continue;
    const all = [outer, ...holes].flat();
    for (const tri of triangulateShape(outer, holes)) {
      const [a, b, c] = tri.map((i) => all[i] as Vec2) as [Vec2, Vec2, Vec2];
      const ccw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
      for (const q of ccw ? [a, c, b] : [a, b, c]) mesh.push(...to3(q.x, q.y));
    }
    for (const r of [outer, ...holes])
      r.forEach((q, i) => {
        const q1 = r[(i + 1) % r.length] as Vec2;
        edges.push(...to3(q.x, q.y), ...to3(q1.x, q1.y));
      });
  }
  return { mesh, edges };
}
