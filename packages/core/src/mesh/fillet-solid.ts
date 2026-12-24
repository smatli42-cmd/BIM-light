// Klín zaoblení jako uzavřená síť (STAV-tvary-3d J): průřezy podél spoje se spojí plochou. Oblouk koule je vidět, zbytek
// průřezu leží těsně pod povrchem těles, takže po sjednocení zmizí. V koutě tří těles pruhy spojí kus koule.
import type { Vec3 } from '../covering/frame.ts';
import type { ClosestQuery } from './closest.ts';
import { chainEdges, edgeKey, isCrease, meshEdges, triangleNormals } from './crease.ts';
import { touchAt } from './fillet-ball.ts';
import type { CornerBall, Section, Strip } from './fillet-stations.ts';
import { outwardMesh } from './check.ts';
import { at, type TriMesh } from './types.ts';
import { add, cross, dist, dot, mix, sub, unit } from './vec.ts';

/** Hloubka pod povrchem (mm): víc, než se plošky oblého tělesa liší od skutečného povrchu. */
const SINK = 0.25;
const MIDS = 3;

/** Směr otočený z `u` k `w` o podíl `k`, s délkou mezi nimi. */
function swing(u: Vec3, w: Vec3, k: number): Vec3 {
  const [lu, lw] = [Math.hypot(u.x, u.y, u.z), Math.hypot(w.x, w.y, w.z)];
  const t = Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (lu * lw || 1))));
  if (t < 1e-5) return mix(u, w, k);
  const l = lu + (lw - lu) * k;
  const o: Vec3 = { x: 0, y: 0, z: 0 };
  return add(
    add(o, u, (l * Math.sin((1 - k) * t)) / (lu * Math.sin(t))),
    w,
    (l * Math.sin(k * t)) / (lw * Math.sin(t)),
  );
}
const onArc = (c: Vec3, a: Vec3, b: Vec3, k: number): Vec3 =>
  k === 0 ? a : k === 1 ? b : add(c, swing(sub(a, c), sub(b, c), k));

/** Bod zapuštěný do tělesa; když by vyčníval, zůstane pod bodem dotyku. */
function sunk(x: Section, a: Vec3, b: Vec3, n: number, body: ClosestQuery): Vec3 {
  const down = unit(sub(a, x.c));
  const deep = add(a, down, SINK);
  if (x.corner !== undefined) return deep;
  const on = add(deep, sub(a, onArc(x.c, a, b, 1 / n)), 0.7);
  const q = touchAt(on, body);
  return q && q.d < -SINK / 4 ? on : deep;
}

/** Body těsně pod povrchem tělesa od dotyku ke spoji. */
function under(from: Vec3, s: Vec3, body: ClosestQuery): Vec3[] {
  return Array.from({ length: MIDS }, (_, i) => {
    const p = mix(from, s, (i + 1) / (MIDS + 1));
    const q = body(p);
    return q ? add(q.p, q.n, -SINK) : p;
  });
}

/** Hotový klín a tělesa, kterých se dotýká. */
export interface Fillet {
  readonly mesh: TriMesh;
  readonly on: ReadonlySet<number>;
}

/** Průřez jako obrys: oblouk od prvního tělesa k druhému (n + 1 bodů) a zpátky pod povrchem přes spoj. */
interface Ring {
  readonly pts: Vec3[];
  /** Pořadí bodu ve spoji. */
  readonly root: number;
}

function ringOf(
  x: Section,
  pair: readonly [number, number],
  n: number,
  bodies: readonly ClosestQuery[],
): Ring {
  const [bi, bj] = [at(bodies, pair[0]), at(bodies, pair[1])];
  const arc = Array.from({ length: n + 1 }, (_, k) => onArc(x.c, x.a, x.b, k / n));
  const [pa, pb] = [sunk(x, x.a, x.b, n, bi), sunk(x, x.b, x.a, n, bj)];
  const inward = unit(sub(x.s, x.c));
  const back = [pb, ...under(pb, x.s, bj)];
  return {
    pts: [...arc, ...back, add(x.s, inward, SINK), ...under(pa, x.s, bi).reverse(), pa],
    root: arc.length + back.length,
  };
}

/** Skládá trojúhelníky; bod se pozná podle objektu, takže sousední díly klínu sdílejí body. */
class Net {
  readonly points: Vec3[] = [];
  readonly triangles: number[] = [];
  /** Úsečky, které se nakreslí, když se v nich povrch láme. */
  readonly lines: (readonly [number, number])[] = [];
  /** Tělesa, kterých se klín v bodě dotýká. */
  readonly on: (readonly [number, readonly number[]])[] = [];
  readonly #ids = new Map<Vec3, number>();
  #id(p: Vec3): number {
    const old = this.#ids.get(p);
    if (old !== undefined) return old;
    const id = this.points.push(p) - 1;
    this.#ids.set(p, id);
    return id;
  }
  tri(a: Vec3, b: Vec3, c: Vec3): void {
    const [i, j, k] = [this.#id(a), this.#id(b), this.#id(c)];
    if (i !== j && j !== k && k !== i) this.triangles.push(i, j, k);
  }
  touches(p: Vec3, bodies: readonly number[]): void {
    this.on.push([this.#id(p), bodies]);
  }
  line(a: Vec3, b: Vec3): void {
    this.lines.push([this.#id(a), this.#id(b)]);
  }
}

type Put = (a: Vec3, b: Vec3, c: Vec3) => void;

/** Trojúhelníky pruhu s normálou oblouku ke středu koule, ať spoj vede kterýmkoli směrem. */
function facing(net: Net, x: Section): Put {
  const right = dot(x.t, cross(sub(x.a, x.c), sub(x.b, x.c))) < 0;
  return (a, b, c) => (right ? net.tri(a, b, c) : net.tri(a, c, b));
}

function cap(put: Put, r: Ring, first: boolean): void {
  const m = r.pts.length;
  const o = at(r.pts, r.root);
  for (let k = 1; k + 1 < m; k++) {
    const [p, q] = [at(r.pts, (r.root + k) % m), at(r.pts, (r.root + k + 1) % m)];
    if (first) put(o, q, p);
    else put(o, p, q);
  }
}

/** Kus koule mezi třemi dotyky; okraje jsou oblouky průřezů, které sem dojdou. */
function patch(net: Net, ball: CornerBall, n: number, rings: ReadonlyMap<string, Ring>): void {
  const [i, j, k] = ball.trio as [number, number, number];
  const edge = (a: number, b: number) => {
    const r = rings.get([Math.min(a, b), Math.max(a, b)].join());
    const arc = (r?.pts ?? []).slice(0, n + 1);
    return a < b ? arc : arc.reverse();
  };
  const [left, right, last] = [edge(i, j), edge(i, k), edge(j, k)];
  const rows = Array.from({ length: n + 1 }, (_, m) =>
    Array.from({ length: m + 1 }, (_, q) => {
      if (q === 0) return at(left, m);
      if (q === m) return at(right, m);
      return m === n ? at(last, q) : onArc(ball.c, at(left, m), at(right, m), q / m);
    }),
  );
  const [ci, cj, ck] = [0, 1, 2].map((m) => sub(at(ball.on, m), ball.c)) as [Vec3, Vec3, Vec3];
  // Povrch koule je v koutě dutý: normály míří ke středu.
  const inward = dot(ci, cross(cj, ck)) < 0;
  const put = (a: Vec3, b: Vec3, c: Vec3) => (inward ? net.tri(a, b, c) : net.tri(a, c, b));
  for (let m = 0; m < n; m++)
    for (let q = 0; q <= m; q++) {
      put(at(at(rows, m), q), at(at(rows, m + 1), q), at(at(rows, m + 1), q + 1));
      if (q < m) put(at(at(rows, m), q), at(at(rows, m + 1), q + 1), at(at(rows, m), q + 1));
    }
}

/** Klíny zaoblení; každý souvislý kus je jedna uzavřená síť s vyznačenými zlomy. */
export function filletSolids(
  strips: readonly { readonly strip: Strip; readonly ends?: readonly [number, number] }[],
  corners: ReadonlyMap<number, CornerBall>,
  n: number,
  bodies: readonly ClosestQuery[],
): Fillet[] {
  const net = new Net();
  const atCorner = new Map<number, Map<string, Ring>>();
  const deep = new Map<number, Map<number, Vec3[]>>();
  for (const { strip, ends } of strips) {
    const rings: Ring[] = [];
    for (const x of strip.sections) {
      let ring = ringOf(x, strip.pair, n, bodies);
      const v = x.corner === undefined ? undefined : ends?.[x.corner];
      if (v !== undefined) ring = sharedRing(ring, x, strip.pair, n, v, atCorner, deep);
      const prev = rings.at(-1);
      if (prev && v === undefined)
        ring.pts.forEach((p, k) => dist(p, at(prev.pts, k)) < 2e-3 && (ring.pts[k] = at(prev.pts, k)));
      rings.push(ring);
      if (x.line) for (let k = 0; k < n; k++) net.line(at(ring.pts, k), at(ring.pts, k + 1));
    }
    const m = rings[0]?.pts.length ?? 0;
    if (rings.length < 2) continue;
    net.touches(at(at(rings, 0).pts, 0), strip.pair);
    const put = facing(net, at(strip.sections, 0));
    const pairs = rings
      .map((r, k) => [r, rings[k + 1] ?? at(rings, 0)] as const)
      .slice(0, strip.closed ? undefined : -1);
    for (const [p, q] of pairs)
      for (let k = 0; k < m; k++) {
        const [a, b, c, d] = [at(p.pts, k), at(p.pts, (k + 1) % m), at(q.pts, (k + 1) % m), at(q.pts, k)];
        put(a, b, c);
        put(a, c, d);
      }
    if (strip.closed) continue;
    if (strip.sections[0]?.corner === undefined) cap(put, at(rings, 0), true);
    if (strip.sections.at(-1)?.corner === undefined) cap(put, at(rings, rings.length - 1), false);
  }
  for (const [v, rings] of atCorner) patch(net, corners.get(v) as CornerBall, n, rings);
  return split(net);
}

/** Průřez v koutě sdílí s ostatními dvěma body u dotyků i bod ve spoji. */
function sharedRing(
  ring: Ring,
  x: Section,
  pair: readonly [number, number],
  n: number,
  vertex: number,
  atCorner: Map<number, Map<string, Ring>>,
  deep: Map<number, Map<number, Vec3[]>>,
): Ring {
  const known = deep.get(vertex) ?? new Map<number, Vec3[]>();
  deep.set(vertex, known);
  const take = (key: number, own: Vec3[]) => {
    const old = known.get(key);
    if (!old) known.set(key, own);
    return old ?? own;
  };
  const root = take(-1, [at(ring.pts, ring.root)]);
  const back = take(pair[1], [x.b, ...ring.pts.slice(n + 1, ring.root)]);
  const front = take(pair[0], [x.a, ...ring.pts.slice(ring.root + 1).reverse()]);
  const pts = [at(front, 0), ...ring.pts.slice(1, n), ...back, at(root, 0), ...front.slice(1).reverse()];
  const own = { pts, root: ring.root };
  const rings = atCorner.get(vertex) ?? new Map<string, Ring>();
  atCorner.set(vertex, rings.set(pair.join(), own));
  return own;
}

/** Rozdělí síť na souvislé kusy a vyznačí jejich čáry. */
function split({ points, triangles, lines, on }: Net): Fillet[] {
  const root = Int32Array.from(points, (_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (at(root, r) !== r) r = root[r] = at(root, at(root, r));
    return r;
  };
  triangles.forEach((v, i) => (root[find(v)] = find(at(triangles, i - (i % 3)))));
  const pieces = new Map<number, { ids: Map<number, number>; points: Vec3[]; triangles: number[] }>();
  for (const v of triangles) {
    const g = find(v);
    const own = pieces.get(g) ?? { ids: new Map<number, number>(), points: [], triangles: [] };
    pieces.set(g, own);
    if (!own.ids.has(v)) own.ids.set(v, own.points.push(at(points, v)) - 1);
    own.triangles.push(own.ids.get(v) as number);
  }
  const touched = (g: number) => new Set(on.flatMap(([p, bodies]) => (find(p) === g ? bodies : [])));
  return [...pieces].map(([g, { points: pts, triangles: tris, ids }]) => {
    const m = outwardMesh({ points: pts, triangles: tris, edges: [] });
    const normals = triangleNormals(m.points, m.triangles);
    const wanted = new Set(lines.map(([a, b]) => edgeKey(ids.get(a) ?? 0, ids.get(b) ?? 0, pts.length)));
    const sharp = meshEdges(m.triangles, pts.length).filter(
      (e) => wanted.has(edgeKey(e.a, e.b, pts.length)) && isCrease(normals, e),
    );
    return { mesh: { ...m, edges: chainEdges(sharp.map((e) => [e.a, e.b] as const)) }, on: touched(g) };
  });
}
