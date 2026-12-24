// Hranice a obrys roviny střechy s přesahy: rohy = průsečíky čar sousedních hranic v půdorysu (posunutý okap,
// posunutý štít, průsečnice rovin), takže okraj jde podél štítu v celé délce i u mezištítu stupňovitého domu.
// Stěna štítu má dvě strany: vyšší rovina (na vnitřní straně) přes ni přesahuje, nižší o ni jen končí.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import { cornerOf, meet } from './corners.ts';
import type { EdgeLine } from './edge-lines.ts';

/** Hranice roviny: okap, štít (svislá stěna nad hranou obrysu nebo štítek odskoku) nebo sousední rovina. */
export type RoofBound =
  | { readonly kind: 'eave' }
  /** `abut` = nižší rovina končí o stěnu štítu, přesah nad ní má jen vyšší rovina. */
  | { readonly kind: 'gable'; readonly edge: number; readonly abut?: true }
  /** `overlap` = přesah štítu dosedne na rovinu souběžného okapu; té tam hranice není. */
  | { readonly kind: 'plane'; readonly plane: number; readonly overlap?: true };

/** Svislé stěny: hrany obrysu a za nimi štítky odskoků (`steps`). */
export interface RoofWalls {
  readonly edges: readonly EdgeLine[];
  readonly steps: readonly EdgeLine[];
}

/** Čára štítu podle indexu v hranici `gable`. */
export const gableLine = (g: RoofWalls, edge: number): EdgeLine =>
  (g.edges[edge] ?? g.steps[edge - g.edges.length]) as EdgeLine;

/** Svislá rovina štítu u hranice (n · x = k): s přesahem, u nižší roviny přímo stěna. */
export function gableAt(g: RoofWalls, b: { readonly edge: number; readonly abut?: true }) {
  const e = gableLine(g, b.edge);
  return { n: e.n, k: e.c - (b.abut ? 0 : e.overhang) };
}

type Loops = readonly (readonly Vec3[] | null)[];

const between = (p: Vec3, m: Vec3, q: Vec3) => {
  const d = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  return d(p, q) > 1e-6 && d(p, m) + d(m, q) - d(p, q) < 0.5;
};

/** Kdo sdílí úsečku a→b: jiná rovina nebo stěna kostry, která má na své hranici její střed. */
function boundOf(g: RoofWalls, loops: Loops, i: number, a: Vec3, b: Vec3): RoofBound {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
  const j = loops.findIndex(
    (l, k) => k !== i && !!l && l.some((p, x) => between(p, m, l[(x + 1) % l.length] as Vec3)),
  );
  if (j < 0) return { kind: 'eave' };
  const e = gableLine(g, j);
  // Štít je hranice svislá; u polovalby jen část pod zlomem.
  if (!e.gable || (e.halfhip && Math.max(a.z, b.z) > e.lift + 1)) return { kind: 'plane', plane: j };
  // Rovina leží vlevo od a→b; na vnitřní straně stěny je výš a přesahuje ji.
  const inner = (b.x - a.x) * e.n.y - (b.y - a.y) * e.n.x > 0;
  return inner ? { kind: 'gable', edge: j } : { kind: 'gable', edge: j, abut: true };
}

/** Hranice smyčky roviny i; body na jedné přímce se vynechají, dokud se v nich nemění štít. */
export function planeBounds(g: RoofWalls, loops: Loops, i: number, face: readonly Vec3[]) {
  const n = face.length;
  const all = face.map((p, k): RoofBound =>
    k === 0 ? { kind: 'eave' } : boundOf(g, loops, i, p, face[(k + 1) % n] as Vec3),
  );
  const key = (b: RoofBound | undefined) => (b?.kind === 'gable' ? `${b.edge}` : b?.kind);
  const keep = face.flatMap((p, k) =>
    k > 1 && key(all[k - 1]) === key(all[k]) && collinear(face[k - 1] as Vec3, p, face[(k + 1) % n] as Vec3)
      ? []
      : [k],
  );
  const face2 = keep.map((k) => face[k] as Vec3);
  return {
    face: face2,
    bounds: keep.map((k, x): RoofBound => {
      if (all[k]?.kind !== 'plane') return all[k] as RoofBound;
      return boundOf(g, loops, i, face2[x] as Vec3, face2[(x + 1) % face2.length] as Vec3);
    }),
  };
}

function collinear(a: Vec3, p: Vec3, b: Vec3): boolean {
  const d = (u: Vec3, v: Vec3) => Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z);
  return d(a, p) + d(p, b) - d(a, b) <= 0.01;
}

interface Line {
  readonly n: Vec2;
  readonly k: number;
}

/** Čára hranice v půdorysu; null = sousední rovina ve stejné ploše. */
function lineOf(g: RoofWalls, i: number, b: RoofBound): Line | null {
  const e = g.edges[i] as EdgeLine;
  if (b.kind === 'eave') return { n: e.n, k: e.c - e.overhang };
  if (b.kind === 'gable') return gableAt(g, b);
  const o = g.edges[b.plane] as EdgeLine;
  const m = { x: e.tan * e.n.x - o.tan * o.n.x, y: e.tan * e.n.y - o.tan * o.n.y };
  const len = Math.hypot(m.x, m.y);
  if (len < 1e-6) return null;
  return { n: { x: m.x / len, y: m.y / len }, k: (e.tan * e.c - e.lift - (o.tan * o.c - o.lift)) / len };
}

/** Je hranice posunutá o přesah? */
const moved = (g: RoofWalls, i: number, b: RoofBound) =>
  b.kind === 'eave'
    ? g.edges[i]?.overhang !== 0
    : b.kind === 'gable' && !b.abut && gableLine(g, b.edge).overhang !== 0;

const onto = (q: Vec2, l: Line): Vec2 => {
  const s = dot(l.n, q) - l.k;
  return { x: q.x - l.n.x * s, y: q.y - l.n.y * s };
};

/** Roh obrysu okapu bere každá rovina u něj ze stejných dvou hran, takže se čísla shodují na poslední místo. */
function sharedCorner(g: RoofWalls, q: Vec2, p: Vec2): Vec2 {
  const c = cornerOf(g.edges, q);
  return Math.hypot(c.x - p.x, c.y - p.y) < 0.01 ? c : p;
}

/** Souběžná rovina, na kterou v bodě q dosedne přesah štítu (štít se tu mění na nižší stranu štítku). */
function overlapPlane(g: RoofWalls, loops: Loops, i: number, q: Vec3): number {
  const n = (g.edges[i] as EdgeLine).n;
  return g.edges.findIndex(
    (e, j) =>
      j !== i &&
      !e.gable &&
      dot(e.n, n) > 1 - 1e-9 &&
      !!loops[j]?.some((p) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.5),
  );
}

/** Obrys roviny i s přesahy a hranice jeho úseček (v půdorysu; `loops` = smyčky kostry). */
export function planeOutline(
  g: RoofWalls,
  loops: Loops,
  i: number,
  face: readonly Vec3[],
  bounds: readonly RoofBound[],
): { pts: Vec2[]; bounds: RoofBound[] } {
  const pts: Vec2[] = [];
  const out: RoofBound[] = [];
  face.forEach((q, k) => {
    const [bin, bout] = [bounds[(k + face.length - 1) % face.length], bounds[k]] as [RoofBound, RoofBound];
    const [l1, l2] = [lineOf(g, i, bin), lineOf(g, i, bout)];
    const put = (p: Vec2, b: RoofBound) => (pts.push(p), out.push(b));
    if (!moved(g, i, bin) && !moved(g, i, bout)) return put(q, bout);
    if (!l1 || !l2) return put(cornerOf(g.edges, q), bout);
    if (Math.abs(l1.n.x * l2.n.y - l1.n.y * l2.n.x) > 0.02)
      return put(sharedCorner(g, q, meet(l1.n, l1.k, l2.n, l2.k) ?? q), bout);
    const [p1, p2] = [onto(q, l1), onto(q, l2)];
    const under = Math.hypot(p1.x - p2.x, p1.y - p2.y) > 0.5 ? overlapPlane(g, loops, i, q) : -1;
    if (under >= 0) put(p1, { kind: 'plane', plane: under, overlap: true });
    put(under >= 0 ? p2 : cornerOf(g.edges, q), bout);
  });
  return { pts, bounds: out };
}
