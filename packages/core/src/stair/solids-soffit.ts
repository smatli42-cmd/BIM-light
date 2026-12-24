// Podhled monolitu pod kosým stupněm (Rozhodl Code 170): na každé hraně stupně je vodorovný (čára kořenů
// snížená o tloušťku desky), mezi hranami plocha po přímkách – sousední stupně na sebe navazují bez zubu.
// Kosý stupeň se rozdělí na trojúhelníky (rovinné plošky), rovný stupeň zůstane jeden kus.
import type { Vec3 } from '../covering/frame.ts';
import { clipPoly } from '../beam/vec3.ts';
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import { convexParts, polyArea } from './polyline.ts';
import { p3, prism } from './prism.ts';

/** Kus stupně (konvexní) s rovinou podhledu. */
export interface SoffitPiece {
  readonly ring: readonly Vec2[];
  readonly z: (p: Vec2) => number;
}

type Edge = readonly [Vec2, Vec2];
/** Bod okraje a poměrná délka mezi hranami stupně (0 = přední, 1 = zadní). */
type Side = { p: Vec2; f: number }[];

function sideOf(p: readonly Vec2[]): Side {
  const at = [0];
  for (let i = 1; i < p.length; i++) at.push((at[i - 1] as number) + dist(p[i - 1] as Vec2, p[i] as Vec2));
  const len = at[at.length - 1] || 1;
  return p.map((q, i) => ({ p: q, f: i === p.length - 1 ? 1 : (at[i] as number) / len }));
}

/** Pravý a levý okraj stupně z obrysu (pravý dopředu, levý zpět); null = obrys nejde od hrany k hraně (atyp). */
function sidesOf(o: readonly Vec2[], a: Edge, b: Edge): [Side, Side] | null {
  const is = (p: Vec2 | undefined, q: Vec2) => !!p && dist(p, q) < 0.5;
  const i = o.findIndex((p) => is(p, b[1]));
  if (i < 1 || !is(o[0], a[1]) || !is(o[i + 1], b[0]) || !is(o[o.length - 1], a[0])) return null;
  return [sideOf(o.slice(0, i + 1)), sideOf(o.slice(i + 1).reverse())];
}

/** Rovina třemi body (x, y, z). */
function plane(a: Vec3, b: Vec3, c: Vec3): (p: Vec2) => number {
  const [u, v] = [sub(b, a), sub(c, a)];
  const den = cross(u, v);
  const gx = ((b.z - a.z) * v.y - (c.z - a.z) * u.y) / den;
  const gy = ((c.z - a.z) * u.x - (b.z - a.z) * v.x) / den;
  return (p) => a.z + (p.x - a.x) * gx + (p.y - a.y) * gy;
}

/** Kratší úhlopříčka: u zrcadleného stupně vyjde tatáž, objem nezávisí na směru otáčení. */
const shorter = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) => dist(a, b) <= dist(c, d);

/** Podhled stupně mezi přední hranou `a` (výška z0) a zadní hranou `b` (výška z1). */
export function treadSoffit(
  outline: readonly Vec2[],
  a: Edge | undefined,
  b: Edge | undefined,
  z0: number,
  z1: number,
): SoffitPiece[] {
  if (!a || !b) return [];
  const [m0, m1] = [a, b].map(([l, r]) => ({ x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 })) as [Vec2, Vec2];
  const d = norm(sub(m1, m0));
  const slope = (z1 - z0) / Math.max(1, dist(m0, m1));
  const flat = () =>
    convexParts(outline).map((ring) => ({ ring, z: (p: Vec2) => z0 + dot(sub(p, m0), d) * slope }));
  const sides = sidesOf(outline, a, b);
  if (!sides) return flat();
  const [R, L] = sides;
  const parallel = Math.abs(cross(norm(sub(a[0], a[1])), norm(sub(b[0], b[1])))) < 1e-6;
  if (parallel && outline.length === 4) return flat();
  const v = (s: { p: Vec2; f: number }) => p3(s.p, z0 + s.f * (z1 - z0));
  const out: SoffitPiece[] = [];
  let [i, j] = [0, 0];
  while (i < R.length - 1 || j < L.length - 1) {
    const [r, l] = [R[i], L[j]] as [Side[0], Side[0]];
    const [rn, ln] = [R[i + 1], L[j + 1]];
    const right =
      !!rn && (!ln || (Math.abs(rn.f - ln.f) < 1e-6 ? shorter(rn.p, l.p, ln.p, r.p) : rn.f < ln.f));
    const tri = [v(r), v((right ? rn : ln) as Side[0]), v(l)] as [Vec3, Vec3, Vec3];
    if (right) i++;
    else j++;
    const area = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]));
    // Pás se překlopil (vnitřní roh vystupuje do stupně) → rovina po výstupní čáře.
    if (area < -1) return flat();
    if (area > 1) out.push({ ring: tri, z: plane(...tri) });
  }
  return out;
}

/** Tělesa kusu stupně: podhled oříznutý spodní mezí a 10 mm pod stupnicí (lom podhledu = dělení tělesa). */
export function treadBodies(x: SoffitPiece, floor: number, top: number): Vec3[][][] {
  const hi = top - 10;
  const lo = Math.min(floor, hi);
  const ring = x.ring.map((p) => p3(p, 0));
  const above = clipPoly(ring, (p) => x.z(p) - lo);
  const bands: [readonly Vec2[], (p: Vec2) => number][] = [
    [clipPoly(ring, (p) => lo - x.z(p)), () => lo],
    [clipPoly(above, (p) => hi - x.z(p)), x.z],
    [clipPoly(ring, (p) => x.z(p) - hi), () => hi],
  ];
  return bands
    .filter(([r]) => polyArea(r) > 1)
    .map(([r, z]) =>
      prism(
        r.map((p) => p3(p, z(p))),
        r.map((p) => p3(p, top)),
      ),
    );
}
