// Lomy na hranách skupiny těles – výpočet, postup je popsaný v solid-edges.ts.
import type { Vec3 } from '../covering/frame.ts';
import { Recent } from '../memo/recent.ts';
import { countWork } from '../memo/work-counts.ts';
import { boxIndex, pointIndex } from './box-index.ts';

/** Jemnější lom než tento úhel (°) hranu nedostane – plynulá plocha z dílků (oblouk). */
export const SMOOTH_DEG = 20;
/** Ploška podhledu míří dolů aspoň o tolik (z normály; bok je svislý) – stejně v řezu (section/smooth-seams.ts). */
export const DOWN = -0.1;
/** Téměř vodorovná ploška podhledu. */
const FLAT = -Math.cos((3 * Math.PI) / 180);
const R = 0.3;
const N = 72;
const TOL = 1e-6;
/** Posun prvního paprsku – aby žádný neležel přesně v rovině stěny. */
const PHASE = 0.0137;

export type V = Vec3;
/** Konvexní těleso (stěny s vrcholy) – kus schodiště i zábradlí. */
export interface EdgeSolid {
  readonly faces: readonly (readonly Vec3[])[];
  /** Kusy se společným podhledem (jedno rameno): lom mezi jejich ploškami dolů není hrana. */
  readonly soffit?: string;
}

const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V, b: V): V => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const unit = (a: V): V => mul(a, 1 / (Math.hypot(a.x, a.y, a.z) || 1));

interface Plane {
  readonly n: V;
  readonly d: number;
}
export interface Body {
  readonly planes: readonly Plane[];
  readonly lo: V;
  readonly hi: V;
  readonly convex: boolean;
  readonly soffit: string | undefined;
}

/** Rovina stěny (Newell; normála ven podle pořadí vrcholů). */
function planeOf(f: readonly V[]): Plane | null {
  let n: V = { x: 0, y: 0, z: 0 };
  f.forEach((p, i) => {
    const q = f[(i + 1) % f.length] as V;
    n = add(n, { x: (p.y - q.y) * (p.z + q.z), y: (p.z - q.z) * (p.x + q.x), z: (p.x - q.x) * (p.y + q.y) });
  });
  if (Math.hypot(n.x, n.y, n.z) < 1e-9) return null;
  n = unit(n);
  const c = mul(f.reduce(add, { x: 0, y: 0, z: 0 }), 1 / f.length);
  return { n, d: dot(n, c) };
}

export function bodyOf(s: EdgeSolid): Body {
  const pts = s.faces.flat();
  const lo = {
    x: Math.min(...pts.map((p) => p.x)),
    y: Math.min(...pts.map((p) => p.y)),
    z: Math.min(...pts.map((p) => p.z)),
  };
  const hi = {
    x: Math.max(...pts.map((p) => p.x)),
    y: Math.max(...pts.map((p) => p.y)),
    z: Math.max(...pts.map((p) => p.z)),
  };
  const raw = s.faces.map(planeOf).filter((p): p is Plane => !!p);
  // Směr normál: těžiště vrcholů (u konvexního tělesa leží uvnitř, i u klínu) musí být pod všemi rovinami.
  const c = mul(pts.reduce(add, { x: 0, y: 0, z: 0 }), 1 / (pts.length || 1));
  const planes = raw.map((p) => (dot(p.n, c) - p.d > 0 ? { n: mul(p.n, -1), d: -p.d } : p));
  // Nekonvexní kus (vrchol nad rovinou jiné stěny) test „uvnitř“ neumí – kreslí se obvody jeho stěn.
  const convex = pts.every((q) => planes.every((pl) => dot(pl.n, q) - pl.d <= 0.01));
  return { lo, hi, planes, convex, soffit: s.soffit };
}

const near = (b: Body, p: V, e: number) =>
  p.x >= b.lo.x - e &&
  p.x <= b.hi.x + e &&
  p.y >= b.lo.y - e &&
  p.y <= b.hi.y + e &&
  p.z >= b.lo.z - e &&
  p.z <= b.hi.z + e;

function insideAt(b: Body, x: number, y: number, z: number): boolean {
  for (const { n, d } of b.planes) if (!(n.x * x + n.y * y + n.z * z - d <= TOL)) return false;
  return true;
}

/** Směry kružnice kolem hran: skříňky a stupně mají pár směrů hran a tisíce hran. */
const circles = new Recent<string, readonly V[]>(200);

const circle = (d: V): readonly V[] =>
  circles.take(`${d.x},${d.y},${d.z}`, () => {
    const helper = Math.abs(d.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    const a = unit(cross(d, helper));
    const b = cross(d, a);
    return Array.from({ length: N }, (_, i) => {
      const t = PHASE + (2 * Math.PI * i) / N;
      return add(mul(a, Math.cos(t)), mul(b, Math.sin(t)));
    });
  });

/** Těleso v každém bodě kružnice (undefined = prázdno). */
type Ring = readonly (Body | undefined)[];

/** Kružnice kolem bodu m v rovině kolmé na směr d. */
function ring(at: (p: V) => readonly Body[], m: V, d: V): Ring {
  const here = at(m).filter((x) => near(x, m, 2 * R));
  const out: (Body | undefined)[] = [];
  for (const dir of circle(d)) {
    const [x, y, z] = [m.x + dir.x * R, m.y + dir.y * R, m.z + dir.z * R];
    out.push(here.find((b) => insideAt(b, x, y, z)));
  }
  return out;
}

/** Šikmá ploška dolů; vodorovná (dosedá na podlahu, končí u podesty) se šikmou skutečnou hranu tvoří. */
const isSlope = (nz: number) => nz < DOWN && nz > FLAT;

/**
 * Lom uvnitř jednoho podhledu (šroubová plocha, kosé stupně – fronta R2812-3): dvojice trojúhelníků se láme
 * i o 30°, plocha je ale jedna. Materiál je nad oběma ploškami a obě patří témuž rameni.
 */
function isSoffit(occ: Ring, dirs: readonly V[]): boolean {
  const ends = occ.flatMap((body, i) => {
    const [prev, next] = [(i + N - 1) % N, (i + 1) % N];
    const out = !occ[prev] ? dirs[prev] : !occ[next] ? dirs[next] : undefined;
    return body && out ? [{ body, n: sub(out, dirs[i] as V) }] : [];
  });
  return (
    ends.length === 2 &&
    ends.every((e) => e.body.soffit && e.body.soffit === ends[0]?.body.soffit && isSlope(unit(e.n).z))
  );
}

/** Hrana s lomem: materiál není ani všude, ani nikde, ani v jednom půlkruhu (s tolerancí lomu). */
function isCrease(occ: Ring, d: V): boolean {
  let [k, changes] = [0, 0];
  for (let i = 0; i < N; i++) {
    if (occ[i]) k++;
    if (!occ[i] !== !occ[(i + 1) % N]) changes++;
  }
  if (k === 0 || k === N) return false;
  if (changes !== 2) return true;
  const deg = (k * 360) / N;
  return Math.abs(deg - 180) > SMOOTH_DEG && !isSoffit(occ, circle(d));
}

const key = (p: V) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)},${Math.round(p.z * 10)}`;

/** Místo na hraně: podíl délky a vrchol jiné stěny, který tam leží (konec hrany ho nemá). */
interface Stop {
  readonly t: number;
  readonly v?: V;
}

const alongOf = (a: V, d: V, v: V) => dot(sub(v, a), d) / dot(d, d);

/** Body na úsečce a–b (vrcholy jiných stěn – T-styky), seřazené od `a`. */
function splits(a: V, b: V, verts: readonly V[]): Stop[] {
  const d = sub(b, a);
  const stops: Stop[] = [{ t: 0 }, { t: 1 }];
  for (const v of verts) {
    const t = alongOf(a, d, v);
    if (t <= 1e-6 || t >= 1 - 1e-6) continue;
    const off = sub(v, add(a, mul(d, t)));
    if (dot(off, off) < 1e-4 && !stops.some((s) => s.t === t)) stops.push({ t, v });
  }
  return stops.sort((x, y) => x.t - y.t);
}

/** Úsek hrany, který se kreslí: hrana a–b a vrcholy, mezi kterými leží (null = konec hrany). */
export type Part = readonly [a: V, b: V, from: V | null, to: V | null];

/** Souřadnice úseku; počítají se z vrcholů, stejně pro první kus i pro jeho kopie. */
export function endsOf([a, b, from, to]: Part): [V, V] {
  const d = sub(b, a);
  const at = (v: V | null, end: number) => add(a, mul(d, v ? alongOf(a, d, v) : end));
  return [at(from, 0), at(to, 1)];
}

/** Lomy na hranách konvexních těles skupiny (nekonvexní se kreslí obvody). */
export function creases(
  group: readonly EdgeSolid[],
  bodies: readonly Body[],
  cover: readonly EdgeSolid[],
): Part[] {
  const own = bodies.filter((b) => b.convex);
  const all = [...own, ...cover.map(bodyOf).filter((b) => b.convex)];
  const [ownAt, allAt] = [boxIndex(own, 2 * R), boxIndex(all, 2 * R)];
  const near3 = pointIndex(
    group.flatMap((s) => s.faces.flat()),
    0.01,
  );
  const seen = new Set<string>();
  const out: Part[] = [];
  const edge = (a: V, b: V) => {
    countWork('solidEdge');
    const d = sub(b, a);
    if (dot(d, d) < 1e-6) return;
    const dir = unit(d);
    const lo = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) };
    const hi = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y), z: Math.max(a.z, b.z) };
    const stops = splits(a, b, near3(lo, hi));
    stops.slice(1).forEach((to, j) => {
      const part: Part = [a, b, stops[j]?.v ?? null, to.v ?? null];
      const [p, q] = endsOf(part);
      const id = [key(p), key(q)].sort().join('|');
      if (seen.has(id)) return;
      seen.add(id);
      const m = mul(add(p, q), 0.5);
      if (!isCrease(ring(ownAt, m, dir), dir)) return;
      if (cover.length && ring(allAt, m, dir).every((x) => !!x)) return;
      out.push(part);
    });
  };
  group.forEach((s, n) => {
    if (bodies[n]?.convex) for (const f of s.faces) f.forEach((a, i) => edge(a, f[(i + 1) % f.length] as V));
  });
  return out;
}
