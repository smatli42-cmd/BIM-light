// Tělesa nábytku v soustavě kusu (navrh-3d-tvary T6): z těles jádra v modelu udělá kvádry, vytažené obrysy
// a sítě – jen data, do souboru je zapíše furniture-shape.ts. Souřadnice se zaokrouhlí na 0,001 mm, takže dva
// stejné kusy kdekoli v domě dají přesně stejná data a v souboru sdílejí jednu geometrii.
import {
  cabinetTriangles,
  isClosedMesh,
  unionRings,
  type CabinetSolid,
  type PlanePolygon,
  type Vec2,
  type Vec3,
} from '@bim-light/core';

type P3 = readonly [number, number, number];
type P2 = readonly [number, number];
/** Osa vytažení: 0 = x, 1 = y, 2 = z kusu. */
export type Axis = 0 | 1 | 2;

/** Vytažený obrys kolmo na osu od `lo` do `hi`; `rect` = kvádr (střed a rozměry v rovině obrysu). */
export interface Extrusion {
  readonly axis: Axis;
  readonly lo: number;
  readonly hi: number;
  readonly rect?: { readonly at: P2; readonly size: P2 };
  readonly outer?: readonly P2[];
  readonly holes?: readonly (readonly P2[])[];
}
export interface Mesh {
  readonly points: readonly P3[];
  /** Trojice indexů bodů od 0. */
  readonly triangles: readonly P3[];
  readonly closed: boolean;
}
export type Part = Extrusion | Mesh;

/** Pravotočivá soustava kusu: počátek, osa x a výška ±0 kusu v modelu. */
export interface Frame {
  readonly origin: Vec2;
  readonly ex: Vec2;
  readonly z0: number;
}

/** Malý posun drží hodnoty přesně uprostřed (12,0625) při šumu natočení vždy na stejné straně. */
const r3 = (v: number): number => {
  if (!Number.isFinite(v)) throw new Error('tvar má neplatné číslo');
  return Math.round(v * 1000 + 1e-5) / 1000 + 0;
};

const local =
  (f: Frame) =>
  (p: Vec3): P3 => {
    const [x, y] = [p.x - f.origin.x, p.y - f.origin.y];
    return [r3(x * f.ex.x + y * f.ex.y), r3(y * f.ex.x - x * f.ex.y), r3(p.z - f.z0)];
  };

/** Osy obrysu (u, v) tak, aby u × v mířilo po ose vytažení. */
const PLANE: Readonly<Record<Axis, readonly [Axis, Axis]>> = { 0: [1, 2], 1: [2, 0], 2: [0, 1] };

interface Slice {
  readonly lo: number;
  readonly hi: number;
  readonly ring: readonly P2[];
}

/** Konvexní kus jako hranol podle osy: všechny vrcholy v podstavě nebo ve víku; null = není. */
function sliceOf(faces: readonly (readonly P3[])[], axis: Axis): Slice | null {
  const vs = faces.flat().map((p) => p[axis]);
  const [lo, hi] = [Math.min(...vs), Math.max(...vs)];
  if (hi - lo < 1e-3 || vs.some((v) => v !== lo && v !== hi)) return null;
  const bases = faces.filter((f) => f.every((p) => p[axis] === lo));
  const tops = faces.filter((f) => f.every((p) => p[axis] === hi));
  const [base, top] = [bases[0], tops[0]];
  if (bases.length !== 1 || tops.length !== 1 || !base || !top) return null;
  const [u, v] = PLANE[axis];
  const key = (p: P3) => `${p[u]},${p[v]}`;
  const under = new Set(base.map(key));
  // Seříznutý kus může mít dvě rovnoběžné podstavy různé velikosti – to hranol není.
  if (base.length !== top.length || !top.every((p) => under.has(key(p)))) return null;
  return { lo, hi, ring: base.map((p) => [p[u], p[v]] as const) };
}

const xy = ([x, y]: P2): Vec2 => ({ x, y });

/** Obrys bez bodů na přímce (švy kusů desky). */
function corners(ring: readonly Vec2[]): P2[] {
  const n = ring.length;
  return ring.flatMap((b, i) => {
    const [a, c] = [ring[(i + n - 1) % n] as Vec2, ring[(i + 1) % n] as Vec2];
    const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y];
    const off = Math.abs(ux * vy - uy * vx) / (Math.hypot(ux + vx, uy + vy) || 1);
    return off < 1e-3 && ux * vx + uy * vy > 0 ? [] : [[r3(b.x), r3(b.y)] as const];
  });
}

/** Obrys proti směru hodin (podstava kusu bývá otočená dolů). */
const ccw = (ring: P2[]): P2[] =>
  ring.reduce((s, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length] as P2;
    return s + x * ny - nx * y;
  }, 0) < 0
    ? [...ring].reverse()
    : ring;

function extrusion(axis: Axis, s: Slice, p: PlanePolygon): Extrusion {
  const outer = ccw(corners(p.outer));
  const base = { axis, lo: s.lo, hi: s.hi };
  const [us, vs] = [outer.map((q) => q[0]), outer.map((q) => q[1])];
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  const square = outer.every(([u, v]) => (u === u0 || u === u1) && (v === v0 || v === v1));
  if (outer.length === 4 && square && !p.holes.length)
    return { ...base, rect: { at: [(u0 + u1) / 2, (v0 + v1) / 2], size: [r3(u1 - u0), r3(v1 - v0)] } };
  return { ...base, outer, holes: p.holes.map(corners) };
}

/** Kusy dílce jako vytažené obrysy (kusy stejné výšky se spojí); null = některý kus není hranol v žádné ose. */
function extrusions(pieces: readonly (readonly (readonly P3[])[])[]): Extrusion[] | null {
  let best: Extrusion[] | null = null;
  for (const axis of [2, 1, 0] as const) {
    const slices = pieces.map((f) => sliceOf(f, axis));
    if (!slices.every((s): s is Slice => !!s)) continue;
    const levels = new Map<string, Slice[]>();
    for (const s of slices) levels.set(`${s.lo}:${s.hi}`, [...(levels.get(`${s.lo}:${s.hi}`) ?? []), s]);
    const out = [...levels.values()].flatMap((list) => {
      const first = list[0] as Slice;
      const polys: PlanePolygon[] =
        list.length > 1
          ? unionRings(list.map((s) => s.ring.map(xy)))
          : [{ outer: first.ring.map(xy), holes: [] }];
      return polys.map((p) => extrusion(axis, first, p));
    });
    if (out.length && (!best || out.length < best.length)) best = out;
  }
  return best;
}

/** Trojúhelníky se společnými body; trojúhelník, který se zaokrouhlením srazí do čáry, vypadne. */
function meshOf(tris: readonly (readonly P3[])[]): Mesh | null {
  const index = new Map<string, number>();
  const points: P3[] = [];
  const at = (p: P3): number => {
    const k = p.join();
    const have = index.get(k);
    if (have !== undefined) return have;
    index.set(k, points.length);
    points.push(p);
    return points.length - 1;
  };
  const triangles = tris
    .map((t) => t.map(at) as unknown as P3)
    .filter(([a, b, c]) => a !== b && b !== c && c !== a);
  if (!triangles.length) return null;
  const mesh = { points: points.map(([x, y, z]) => ({ x, y, z })), triangles: triangles.flat(), edges: [] };
  return { points, triangles, closed: isClosedMesh(mesh) };
}

/** Trojúhelníky všech stěn jednoho konvexního kusu. */
const fans = (s: CabinetSolid): Vec3[][] =>
  s.faces.flatMap((f) => f.slice(1, -1).map((q, k) => [f[0] as Vec3, q, f[k + 2] as Vec3]));

/**
 * Tělesa jednoho dílce (stejný dílec i materiál) v soustavě kusu: kvádr a vytažený obrys, když to tvar
 * dovolí (deska s výřezem je jeden obrys s dírou), jinak síť bez stěn mezi kusy.
 */
export function localParts(solids: readonly CabinetSolid[], frame: Frame): Part[] {
  const to = local(frame);
  const round = solids.filter((s) => 'mesh' in s && s.mesh);
  const flat = solids.filter((s) => !('mesh' in s && s.mesh));
  const meshes = round.flatMap((s) => meshOf(s.faces.map((f) => f.map(to))) ?? []);
  if (!flat.length) return meshes;
  const boxes = extrusions(flat.map((s) => s.faces.map((f) => f.map(to))));
  if (boxes) return [...boxes, ...meshes];
  const rest = meshOf(cabinetTriangles(flat).map((t) => t.map(to)));
  if (rest?.closed) return [rest, ...meshes];
  // Kusy, které na sebe nelícují celou stěnou (opěrák a křídla křesla, zaoblené čelo recepce), nedají jednu
  // uzavřenou síť – každý kus je pak vlastní uzavřené těleso.
  return [...flat.flatMap((s) => meshOf(fans(s).map((t) => t.map(to))) ?? []), ...meshes];
}
