// Hrany schodiště a zábradlí pro 3D (hlášení uživatele 2026-12-09, katalog-schodiste 27): těleso je složené z kusů
// (stupně, klíny, desky podest), ale kreslí se jako jedno – hrana jen tam, kde se povrch sjednocení skutečně
// láme (Archicad / Revit: obrysové hrany tělesa). Spára dvou kusů stejného materiálu ve stejné rovině, hrana
// uvnitř tělesa a jemný lom (dílky oblouku točitého ramene) se nekreslí.
// Postup: každá hrana stěny se rozdělí ve vrcholech, které na ní leží (T-styky); u středu každého úseku se
// v rovině kolmé na hranu obejde kružnice malého poloměru a zjistí, kde je materiál skupiny (stěny jsou konvexní,
// test „uvnitř“ = pod všemi rovinami stěn). Plný nebo prázdný kruh = hrana uvnitř / mimo; materiál v půlkruhu
// = rovná plocha; jinak hrana s úhlem lomu. Hrana schovaná uvnitř jiného materiálu (`cover`) se vynechá.
import type { Vec3 } from '../covering/frame.ts';

/** Jemnější lom než tento úhel (°) hranu nedostane – plynulá plocha z dílků (oblouk). */
export const SMOOTH_DEG = 20;
const R = 0.3;
const N = 72;
const TOL = 1e-6;
/** Posun prvního paprsku – aby žádný neležel přesně v rovině stěny. */
const PHASE = 0.0137;

type V = Vec3;
/** Konvexní těleso (stěny s vrcholy) – kus schodiště i zábradlí. */
export interface EdgeSolid {
  readonly faces: readonly (readonly Vec3[])[];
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
interface Body {
  readonly planes: readonly Plane[];
  readonly lo: V;
  readonly hi: V;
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

function bodyOf(s: EdgeSolid): Body {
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
  const planes = s.faces.map(planeOf).filter((p): p is Plane => !!p);
  // Ověření směru normál: střed tělesa musí být pod všemi rovinami (jinak se rovina otočí).
  const c = mul(add(lo, hi), 0.5);
  return { lo, hi, planes: planes.map((p) => (dot(p.n, c) - p.d > 0 ? { n: mul(p.n, -1), d: -p.d } : p)) };
}

const near = (b: Body, p: V, e: number) =>
  p.x >= b.lo.x - e &&
  p.x <= b.hi.x + e &&
  p.y >= b.lo.y - e &&
  p.y <= b.hi.y + e &&
  p.z >= b.lo.z - e &&
  p.z <= b.hi.z + e;

const inside = (b: Body, p: V) => b.planes.every((pl) => dot(pl.n, p) - pl.d <= TOL);

/** Obsazenost kružnice kolem bodu m v rovině kolmé na směr d (true = materiál). */
function ring(bodies: readonly Body[], m: V, d: V): boolean[] {
  const helper = Math.abs(d.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const a = unit(cross(d, helper));
  const b = cross(d, a);
  const here = bodies.filter((x) => near(x, m, 2 * R));
  return Array.from({ length: N }, (_, i) => {
    const t = PHASE + (2 * Math.PI * i) / N;
    const p = add(m, add(mul(a, R * Math.cos(t)), mul(b, R * Math.sin(t))));
    return here.some((x) => inside(x, p));
  });
}

/** Hrana s lomem: materiál není ani všude, ani nikde, ani v jednom půlkruhu (s tolerancí lomu). */
function isCrease(occ: readonly boolean[]): boolean {
  const k = occ.filter(Boolean).length;
  if (k === 0 || k === N) return false;
  const changes = occ.filter((o, i) => o !== occ[(i + 1) % N]).length;
  if (changes !== 2) return true;
  const deg = (k * 360) / N;
  return Math.abs(deg - 180) > SMOOTH_DEG;
}

const key = (p: V) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)},${Math.round(p.z * 10)}`;

/** Body na úsečce a–b (vrcholy jiných stěn – T-styky) jako parametry 0…1, seřazené. */
function splits(a: V, b: V, verts: readonly V[]): number[] {
  const d = sub(b, a);
  const len2 = dot(d, d);
  const ts = [0, 1];
  for (const v of verts) {
    const t = dot(sub(v, a), d) / len2;
    if (t <= 1e-6 || t >= 1 - 1e-6) continue;
    const off = sub(v, add(a, mul(d, t)));
    if (dot(off, off) < 1e-4) ts.push(t);
  }
  return [...new Set(ts)].sort((x, y) => x - y);
}

/**
 * Obrysové hrany skupiny těles (jeden materiál) jako plochý seznam [x0, y0, z0, x1, y1, z1, …] (mm).
 * `cover` = tělesa ostatních materiálů téhož prvku: hrana zcela uvnitř sjednocení se nekreslí.
 */
export function solidEdges(group: readonly EdgeSolid[], cover: readonly EdgeSolid[] = []): number[] {
  const own = group.map(bodyOf);
  const all = [...own, ...cover.map(bodyOf)];
  const verts = group.flatMap((s) => s.faces.flat());
  const seen = new Set<string>();
  const out: number[] = [];
  for (const s of group)
    for (const f of s.faces)
      f.forEach((a, i) => {
        const b = f[(i + 1) % f.length] as V;
        const d = sub(b, a);
        if (dot(d, d) < 1e-6) return;
        const dir = unit(d);
        const lo = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) };
        const hi = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y), z: Math.max(a.z, b.z) };
        const box = { lo, hi, planes: [] };
        const ts = splits(
          a,
          b,
          verts.filter((v) => near(box, v, 0.01)),
        );
        ts.slice(1).forEach((t1, j) => {
          const [p, q] = [add(a, mul(d, ts[j] as number)), add(a, mul(d, t1))];
          const id = [key(p), key(q)].sort().join('|');
          if (seen.has(id)) return;
          seen.add(id);
          const m = mul(add(p, q), 0.5);
          if (!isCrease(ring(own, m, dir))) return;
          if (cover.length && ring(all, m, dir).every(Boolean)) return;
          out.push(p.x, p.y, p.z, q.x, q.y, q.z);
        });
      });
  return out;
}
