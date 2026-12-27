// Kruhová trubka po dráze (navrh-3d-tvary T2): sifon, trubkové nohy, madla. Průřez se posouvá po směru úseku do
// roviny půlící úhel lomu, takže každý úsek je přesný válec. Ohyb = oblouk dráhy o poloměru v ose; bez ohybu je
// lom na pokos. Se stěnou je trubka dutá (plášť ven a zpět vnitřkem, na koncích mezikruží).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { outwardMesh, skin, type TriMesh } from '../mesh/index.ts';
import { add, cross, dot, len, sub, unit } from '../mesh/vec.ts';
import { angleOf, centreLine, turns, type Stop } from './centre-line.ts';
import type { PartShape } from './custom-types.ts';
import { tubeCrossing } from './tube-crossing.ts';
import { num, pathOf, type ShapeCtx } from './shape-context.ts';

type Tube = Extract<PartShape, { kind: 'tube' }>;

/** Výchozí počet dílků obvodu trubky (řidší než rotace – bývá tenká). */
export const TUBE_SEGMENTS = 24;
const nth = <T>(a: readonly T[], i: number) => a[i] as T;
const round = (x: number) => Math.round(x * 10) / 10;

/** Dráha bez opakovaných bodů a bodů v přímce; zůstane index bodu pro hlášku. */
function cleanPath(pts: readonly Vec3[]): { p: Vec3; i: number }[] {
  const out: { p: Vec3; i: number }[] = [];
  pts.forEach((p, i) => {
    const q = out.at(-1);
    if (q && len(sub(p, q.p)) < 0.01) return;
    const o = out.at(-2);
    if (q && o && angleOf(unit(sub(q.p, o.p)), unit(sub(p, q.p))) < 1e-4) out.pop();
    out.push({ p, i });
  });
  return out;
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
  const cross = tubeCrossing(
    path.map((q) => q.p),
    z.r,
  );
  if (cross) {
    c.issues.push({
      path: `${c.path}.shape.path`,
      message: `trubka prochází sama sebou – úseky ${cross[0] + 1} a ${cross[1] + 1} se kříží`,
    });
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
