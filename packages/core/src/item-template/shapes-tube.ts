// Kruhová trubka po dráze (navrh-3d-tvary T2): sifon, trubkové nohy, madla. Průřez se posouvá po směru úseku do
// roviny půlící úhel lomu, takže každý úsek je přesný válec. Ohyb = oblouk dráhy o poloměru v ose; bez ohybu je
// lom na pokos. Se stěnou je trubka dutá (plášť ven a zpět vnitřkem, na koncích mezikruží).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { CREASE_DEG, outwardMesh, skin, type TriMesh } from '../mesh/index.ts';
import { arcSteps } from './arc-points.ts';
import type { PartShape } from './custom-types.ts';
import { num, pathOf, type ShapeCtx } from './shape-context.ts';

type Tube = Extract<PartShape, { kind: 'tube' }>;

/** Výchozí počet dílků obvodu trubky (řidší než rotace – bývá tenká). */
export const TUBE_SEGMENTS = 24;
/** Největší lom dráhy (°) – víc = dráha se vrací. */
const MAX_TURN = 150;
const RAD = Math.PI / 180;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => add({ x: 0, y: 0, z: 0 }, a, 1 / len(a));
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const nth = <T>(a: readonly T[], i: number) => a[i] as T;
const round = (x: number) => Math.round(x * 10) / 10;
const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

/** Místo dráhy: bod osy a zda je to ostrý lom (vyznačená hrana). */
interface Stop {
  readonly p: Vec3;
  readonly sharp: boolean;
}

/** Dráha bez opakovaných bodů a bodů v přímce; zůstane index bodu pro hlášku. */
function cleanPath(pts: readonly Vec3[]): { p: Vec3; i: number }[] {
  const out: { p: Vec3; i: number }[] = [];
  pts.forEach((p, i) => {
    const q = out.at(-1);
    if (q && len(sub(p, q.p)) < 0.01) return;
    const o = out.at(-2);
    if (q && o && angle(unit(sub(q.p, o.p)), unit(sub(p, q.p))) < 1e-4) out.pop();
    out.push({ p, i });
  });
  return out;
}

/** Délka, kterou z úseků u lomu ubere ohyb (nebo pokos trubky o poloměru r). */
const setback = (turn: number, r: number) => r * Math.tan(turn / 2);

/** Lomy dráhy (rad) s kontrolou obratu a místa pro ohyby; null = chyba. */
function turns(
  path: readonly { p: Vec3; i: number }[],
  bend: number,
  r: number,
  c: ShapeCtx,
): number[] | null {
  const at = `${c.path}.shape`;
  const dir = path.slice(1).map((q, k) => unit(sub(q.p, nth(path, k).p)));
  const out = path.map((_, k) => (k && k < dir.length ? angle(nth(dir, k - 1), nth(dir, k)) : 0));
  const back = out.findIndex((a) => a > MAX_TURN * RAD);
  if (back >= 0) {
    c.issues.push({
      path: `${at}.path[${nth(path, back).i}]`,
      message: `dráha se tu vrací (lom nad ${MAX_TURN}°)`,
    });
    return null;
  }
  for (let k = 0; k < dir.length; k++) {
    const room = len(sub(nth(path, k + 1).p, nth(path, k).p));
    const factor = Math.tan(nth(out, k) / 2) + Math.tan(nth(out, k + 1) / 2);
    if (factor * (bend || r) <= room + 1e-6) continue;
    const most = round(Math.floor((room / factor) * 10) / 10);
    // Ohyb menší než poloměr trubky nejde – pak pomůže jen delší úsek.
    c.issues.push(
      bend && most >= r
        ? {
            path: `${at}.bend`,
            message: `ohyb R ${round(bend)} se na úsek dlouhý ${round(room)} nevejde – nejvýš ${most}`,
          }
        : {
            path: `${at}.path[${nth(path, k + 1).i}]`,
            message: `úsek dlouhý ${round(room)} je na lom trubky krátký`,
          },
    );
    return null;
  }
  return out;
}

/** Osa trubky: ohyby jako body oblouku (začátek a konec oblouku leží na úsecích). */
function centreLine(path: readonly { p: Vec3 }[], turn: readonly number[], bend: number): Stop[] {
  return path.flatMap(({ p }, k): Stop[] => {
    const a = nth(turn, k);
    if (!bend || a < 1e-4) return [{ p, sharp: a > CREASE_DEG * RAD }];
    const [d0, d1] = [unit(sub(p, nth(path, k - 1).p)), unit(sub(nth(path, k + 1).p, p))];
    const from = add(p, d0, -setback(a, bend));
    // Střed oblouku leží od začátku kolmo na příchozí směr, na straně odchozího.
    const side = unit(add(d1, d0, -dot(d1, d0)));
    const n = Math.max(2, arcSteps(bend, a));
    return Array.from({ length: n + 1 }, (_, j) => {
      const t = (a * j) / n;
      return { p: add(add(from, d0, bend * Math.sin(t)), side, bend * (1 - Math.cos(t))), sharp: false };
    });
  });
}

/** Prstence bodů trubky o poloměru r ve všech místech osy. */
function ringsOf(stops: readonly Stop[], r: number, n: number): Vec3[][] {
  const dir = stops.slice(1).map((s, k) => unit(sub(s.p, nth(stops, k).p)));
  const d0 = nth(dir, 0);
  // Body průřezu na osách soustavy, když je první úsek rovnoběžný s osou (obálka = přesný průměr).
  const u = unit(cross(d0, Math.abs(d0.z) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 }));
  const v = cross(d0, u);
  const start = Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n;
    return add(add(nth(stops, 0).p, u, r * Math.cos(t)), v, r * Math.sin(t));
  });
  const out = [start];
  for (let k = 1; k < stops.length; k++) {
    const d = nth(dir, k - 1);
    const m = add(d, dir[k] ?? d);
    const c = nth(stops, k).p;
    out.push(nth(out, k - 1).map((p) => add(p, d, dot(sub(c, p), m) / dot(d, m))));
  }
  return out;
}

/** Průměr, stěna a poloměr ohybu; null = chyba. */
function sizes(s: Tube, c: ShapeCtx) {
  const at = `${c.path}.shape`;
  const before = c.issues.length;
  const d = num(s.d, `${at}.d`, c) ?? 1;
  const wall = s.wall === undefined ? 0 : (num(s.wall, `${at}.wall`, c) ?? 0);
  const bend = s.bend === undefined ? 0 : (num(s.bend, `${at}.bend`, c) ?? 0);
  if (!(d > 0)) c.issues.push({ path: `${at}.d`, message: `průměr ${round(d)} – musí být kladný` });
  if (wall < 0 || wall >= d / 2)
    c.issues.push({ path: `${at}.wall`, message: `stěna ${round(wall)} – 0 (plná) až pod polovinu průměru` });
  if (bend < 0 || (bend > 0 && bend < d / 2))
    c.issues.push({
      path: `${at}.bend`,
      message: `poloměr ohybu v ose ${round(bend)} – 0 (na pokos) nebo aspoň polovina průměru ${round(d / 2)}`,
    });
  return c.issues.length > before ? null : { r: d / 2, wall, bend };
}

const disc = (n: number): Vec2[] =>
  Array.from({ length: n }, (_, i) => ({
    x: Math.cos((2 * Math.PI * i) / n),
    y: Math.sin((2 * Math.PI * i) / n),
  }));

/** Síť trubky; null = chyba (nahlášená s cestou). */
export function tube(o: Vec3, s: Tube, c: ShapeCtx): TriMesh | null {
  const z = sizes(s, c);
  const raw = pathOf(s.path, o, c);
  if (!z || !raw) return null;
  const path = cleanPath(raw);
  if (path.length < 2) {
    c.issues.push({ path: `${c.path}.shape.path`, message: 'dráha nemá délku' });
    return null;
  }
  const turn = turns(path, z.bend, z.r, c);
  if (!turn) return null;
  const stops = centreLine(path, turn, z.bend).filter(
    (q, k, all) => !k || len(sub(q.p, nth(all, k - 1).p)) > 1e-4,
  );
  const n = s.segments ?? TUBE_SEGMENTS;
  const outer = ringsOf(stops, z.r, n);
  const inner = z.wall ? ringsOf(stops, z.r - z.wall, n).reverse() : [];
  const all = [...outer, ...inner];
  const points = all.flat();
  const rings = all.map((r, k) => r.map((_, i) => k * n + i));
  const last = stops.length - 1;
  const marked = rings.filter((_, k) =>
    k <= last ? k === 0 || k === last || nth(stops, k).sharp : k === last + 1 || k === rings.length - 1,
  );
  const edges = marked.map((r) => [...r, nth(r, 0)]);
  const triangles = skin(points, rings, z.wall ? 'wrap' : { start: disc(n), end: disc(n) });
  return outwardMesh({ points, triangles, edges });
}
