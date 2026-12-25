// Spojení zaměření s okolím (navrh-teren 3.3): uvnitř hranice platí jen body geodeta, venku síť výšek. Rozdíl na
// hranici se v pásu `blend` rozpustí do nuly, mezera mezi hranicí a poli sítě se vyplní trojúhelníky. Body geodeta
// se nikdy nemění.
import Constrainautor from '@kninnug/constrainautor';
import Delaunator from 'delaunator';
import { gridBox, gridHeightAt, gridHeights } from '../grid.ts';
import type { GridSource, JtskBox, Terrain } from '../types.ts';
import { TerrainMesh, type MeshTriangle } from './mesh.ts';
import { edgePoints, EdgeReader, shiftOf, type ResolvedEdge } from './edges.ts';
import { isSurvey } from './points.ts';
import { buildTin, type Point3, type Tin } from './tin.ts';

export const BLEND = 10;
export const MAX_EDGE = 15;

/** Blíž k hranici (násobek rozteče) už bod sítě neplatí: vznikly by tenké trojúhelníky. */
const NEAR = 0.3;

const within = (b: JtskBox, e: number, n: number) => e > b.x0 && e < b.x1 && n > b.y0 && n < b.y1;

/** Síť bodů všech zaměření; bez tří použitelných bodů null. */
export function surveyTin(t: Terrain): Tin | null {
  const known = tins.get(t);
  if (known !== undefined) return known;
  const tin = makeTin(t);
  tins.set(t, tin);
  return tin;
}
/** Terén se nemění na místě, síť téhož terénu se počítá jednou (okno ji bere při každém překreslení). */
const tins = new WeakMap<Terrain, Tin | null>();

function makeTin(t: Terrain): Tin | null {
  const { reader, edges } = readEdges(t);
  // Čáry první: řeknou, které body nahradila pata zídky.
  const strands = edges.flatMap((r) => reader.strands(r));
  const points = reader.points.filter((p) => !reader.absorbed.has(p)).map((p): Point3 => [p.e, p.n, p.z]);
  return buildTin(points, t.maxEdge ?? MAX_EDGE, t.surveyBoundary, strands);
}

interface Edges {
  readonly reader: EdgeReader;
  readonly edges: readonly ResolvedEdge[];
}
const edgesOf = new WeakMap<Terrain, Edges>();

function readEdges(t: Terrain): Edges {
  const known = edgesOf.get(t);
  if (known) return known;
  const points = edgePoints(t);
  const lines = t.breaklines ?? [];
  // Konec „z okolí“ čte výšku ze sítě samotných bodů, aby na hranách nezávisel.
  const around = lines.some((l) => l.start === 'around' || l.end === 'around');
  const plain = around ? buildTin(points.map((p) => [p.e, p.n, p.z]), t.maxEdge ?? MAX_EDGE, t.surveyBoundary) : null; // prettier-ignore
  const mesh = plain && new TerrainMesh(trianglesOf(plain), 0, 1);
  const reader = new EdgeReader(points, mesh && ((e, n) => mesh.heightAt(e, n)));
  const out = { reader, edges: lines.map((l) => reader.resolve(l, shiftOf(t, l))) };
  edgesOf.set(t, out);
  return out;
}

/** Terénní hrany s dopočtenými výškami, v pořadí `terrain.breaklines`. */
export const terrainEdges = (t: Terrain): readonly ResolvedEdge[] => readEdges(t).edges;

const trianglesOf = (tin: Tin) =>
  tin.triangles.map((k) => k.map((i) => tin.points[i] as Point3) as unknown as MeshTriangle);

/** Vzdálenost bodů sítě od hranice zaměření a výškový rozdíl v nejbližším bodě hranice. */
interface Reach {
  readonly dist: Float64Array;
  readonly delta: Float64Array;
}

function reachOf(g: GridSource, tin: Tin, base: (e: number, n: number) => number | null, blend: number): Reach {
  const count = g.cols * g.rows;
  const [dist, delta] = [new Float64Array(count).fill(Infinity), new Float64Array(count)];
  const room = Math.max(blend, NEAR * g.step);
  const at = (v: number, o: number, n: number) => Math.min(n, Math.max(-1, (v - o) / g.step));
  for (const [i, j] of tin.border) {
    const [a, b] = [tin.points[i] as Point3, tin.points[j] as Point3];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len2 = dx * dx + dy * dy;
    const [c0, c1] = [Math.ceil(at(Math.min(a[0], b[0]) - room, g.x0, g.cols)), Math.floor(at(Math.max(a[0], b[0]) + room, g.x0, g.cols))]; // prettier-ignore
    const [r0, r1] = [Math.ceil(at(Math.min(a[1], b[1]) - room, g.y0, g.rows)), Math.floor(at(Math.max(a[1], b[1]) + room, g.y0, g.rows))]; // prettier-ignore
    for (let r = Math.max(0, r0); r <= Math.min(g.rows - 1, r1); r++)
      for (let c = Math.max(0, c0); c <= Math.min(g.cols - 1, c1); c++) {
        const [e, n] = [g.x0 + c * g.step, g.y0 + r * g.step];
        const k = len2 ? Math.min(1, Math.max(0, ((e - a[0]) * dx + (n - a[1]) * dy) / len2)) : 0;
        const [qe, qn] = [a[0] + dx * k, a[1] + dy * k];
        const d = Math.hypot(e - qe, n - qn);
        const node = r * g.cols + c;
        if (d >= (dist[node] as number)) continue;
        dist[node] = d;
        const z = base(qe, qn);
        delta[node] = z === null ? 0 : a[2] + (b[2] - a[2]) * k - z;
      }
  }
  return { dist, delta };
} // prettier-ignore

/** Pole sítě, která zaměření zasahuje: vynechají se a mezera se vyplní znovu. */
function cutCells(g: GridSource, tin: Tin, near: (node: number) => boolean): Uint8Array {
  const cut = new Uint8Array((g.cols - 1) * (g.rows - 1));
  const mark = (c: number, r: number) => {
    if (c >= 0 && r >= 0 && c < g.cols - 1 && r < g.rows - 1) cut[r * (g.cols - 1) + c] = 1;
  };
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.cols; c++)
      if (near(r * g.cols + c)) for (const [i, j] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) mark(c + i, r + j); // prettier-ignore
  for (const [i, j] of tin.border) {
    const [a, b] = [tin.points[i] as Point3, tin.points[j] as Point3];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (g.step * 0.2)));
    for (let s = 0; s <= steps; s++)
      mark(
        Math.floor((a[0] + ((b[0] - a[0]) * s) / steps - g.x0) / g.step),
        Math.floor((a[1] + ((b[1] - a[1]) * s) / steps - g.y0) / g.step),
      );
  }
  return cut;
}

const crosses = (a: Point3, b: Point3, p: Point3, q: Point3) => {
  const side = (s: Point3, t: Point3, u: Point3) =>
    (t[0] - s[0]) * (u[1] - s[1]) - (t[1] - s[1]) * (u[0] - s[0]);
  return side(a, b, p) > 0 !== side(a, b, q) > 0 && side(p, q, a) > 0 !== side(p, q, b) > 0;
};

/** Výplň mezi hranicí zaměření a zbylými poli sítě. */
class Gap {
  private readonly points: Point3[] = [];
  private readonly index = new Map<string, number>();
  private readonly forced: [number, number][] = [];

  private add(p: Point3): number {
    const key = `${Math.round(p[0] * 1e4)} ${Math.round(p[1] * 1e4)}`;
    const known = this.index.get(key);
    if (known !== undefined) return known;
    this.index.set(key, this.points.length);
    return this.points.push(p) - 1;
  }

  node(p: Point3) {
    this.add(p);
  }

  force(a: Point3, b: Point3) {
    this.forced.push([this.add(a), this.add(b)]);
  }

  fill(keep: (e: number, n: number) => boolean): MeshTriangle[] {
    if (this.points.length < 3) return [];
    const [e0, n0] = this.points[0] as Point3;
    const d = new Delaunator(Float64Array.from(this.points.flatMap((p) => [p[0] - e0, p[1] - n0])));
    if (!d.triangles.length) return [];
    const bound = new Constrainautor(d);
    for (const [a, b] of this.forced) bound.constrainOne(a, b);
    const out: MeshTriangle[] = [];
    for (let k = 0; k < d.triangles.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((i) => this.points[d.triangles[k + i] as number] as Point3) as [Point3, Point3, Point3]; // prettier-ignore
      if (!keep((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3)) continue;
      const left = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      out.push(left ? [a, b, c] : [a, c, b]);
    }
    return out;
  }
}

/** Trojúhelníky jedné sítě výšek kolem zaměření. */
function around(g: GridSource, later: readonly GridSource[], tin: Tin, survey: TerrainMesh, blend: number, base: (e: number, n: number) => number | null): MeshTriangle[] {
  const raw = gridHeights(g);
  const { dist, delta } = reachOf(g, tin, base, blend);
  const inside = (e: number, n: number) => survey.heightAt(e, n) !== null;
  const node = (c: number, r: number) => r * g.cols + c;
  const [px, py] = [(c: number) => g.x0 + c * g.step, (r: number) => g.y0 + r * g.step];
  const off = new Uint8Array(raw.length);
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.cols; c++)
      if ((dist[node(c, r)] as number) < NEAR * g.step || inside(px(c), py(r))) off[node(c, r)] = 1;
  const cut = cutCells(g, tin, (k) => !!off[k]);
  // O úhlopříčku pole dřív, aby ve vzdálenosti `blend` platila síť i mezi svými body.
  const width = Math.max(blend - g.step * Math.SQRT2, blend / 2);
  const point = (c: number, r: number): Point3 => {
    const k = node(c, r);
    const w = blend > 0 ? Math.max(0, 1 - (dist[k] as number) / width) : 0;
    return [px(c), py(r), (raw[k] as number) + (w ? (delta[k] as number) * w : 0)];
  };
  const over = later.map(gridBox);
  const out: MeshTriangle[] = [];
  const gap = new Gap();
  const isCut = (c: number, r: number) => c >= 0 && r >= 0 && c < g.cols - 1 && r < g.rows - 1 && !!cut[r * (g.cols - 1) + c]; // prettier-ignore
  const outer = (a: Point3, b: Point3) => tin.border.some(([i, j]) => crosses(a, b, tin.points[i] as Point3, tin.points[j] as Point3)); // prettier-ignore
  const good = (c: number, r: number) => !off[node(c, r)] && !Number.isNaN(raw[node(c, r)] as number);
  let any = false;
  for (let r = 0; r < g.rows - 1; r++)
    for (let c = 0; c < g.cols - 1; c++) {
      if (!isCut(c, r)) {
        if (over.some((b) => within(b, px(c + 0.5), py(r + 0.5)))) continue;
        const [p, q, s, t] = [point(c, r), point(c + 1, r), point(c + 1, r + 1), point(c, r + 1)];
        for (const tri of [[p, q, s], [p, s, t]] as MeshTriangle[]) if (tri.every((v) => !Number.isNaN(v[2]))) out.push(tri); // prettier-ignore
        continue;
      }
      any = true;
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) if (good(c + i, r + j)) gap.node(point(c + i, r + j)); // prettier-ignore
      for (const [dc, dr, i, j, k, l] of [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]] as const) { // prettier-ignore
        if (isCut(c + dc, r + dr) || !good(c + i, r + j) || !good(c + k, r + l)) continue;
        const [a, b] = [point(c + i, r + j), point(c + k, r + l)];
        const edge = c + dc < 0 || r + dr < 0 || c + dc >= g.cols - 1 || r + dr >= g.rows - 1;
        if (!edge || !outer(a, b)) gap.force(a, b);
      }
    }
  if (!any) return out;
  for (const [i, j] of tin.border) gap.force(tin.points[i] as Point3, tin.points[j] as Point3);
  const filled = gap.fill((e, n) => isCut(Math.floor((e - g.x0) / g.step), Math.floor((n - g.y0) / g.step)) && !inside(e, n) && !over.some((b) => within(b, e, n))); // prettier-ignore
  return [...out, ...filled];
} // prettier-ignore

function compute(t: Terrain): TerrainMesh {
  const grids = t.sources.filter((s): s is GridSource => !isSurvey(s));
  const step = grids.length ? Math.min(...grids.map((g) => g.step)) : 2;
  const tin = surveyTin(t);
  if (!tin) return plain(grids, step);
  const own = trianglesOf(tin);
  const survey = new TerrainMesh(own, own.length, step);
  const base = (e: number, n: number) => {
    for (let i = grids.length - 1; i >= 0; i--) {
      const z = gridHeightAt(grids[i] as GridSource, e, n);
      if (z !== null) return z;
    }
    return null;
  };
  const blend = t.blend ?? BLEND;
  const rest = grids.flatMap((g, k) => around(g, grids.slice(k + 1), tin, survey, blend, base));
  return rest.length ? new TerrainMesh([...own, ...rest], own.length, step) : survey;
}

/** Zaměření bez použitelných bodů: zůstane jen okolí. */
function plain(grids: readonly GridSource[], step: number): TerrainMesh {
  const none: Tin = { points: [], triangles: [], border: [] };
  const empty = new TerrainMesh([], 0, step);
  return new TerrainMesh(grids.flatMap((g, k) => around(g, grids.slice(k + 1), none, empty, 0, () => null)), 0, step); // prettier-ignore
}

const memo = new WeakMap<Terrain, TerrainMesh>();

/** Povrch terénu se zaměřením; terén jen ze sítí výšek = null (kreslí se přímo ze sítě). */
export function terrainMesh(t: Terrain): TerrainMesh | null {
  if (!t.sources.some(isSurvey)) return null;
  let mesh = memo.get(t);
  if (!mesh) memo.set(t, (mesh = compute(t)));
  return mesh;
}
