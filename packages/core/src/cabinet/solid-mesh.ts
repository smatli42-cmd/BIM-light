// Trojúhelníky 3D těles skříně bez vnitřních stěn (připomínka uživatele 2026-12-18 k J3): dílec s výřezem je
// rozložený na konvexní kusy (cutout/plate.ts, pásy přes středy výřezů); stěny mezi sousedními kusy leží
// uvnitř desky a na líci prosvítaly jako tenké světlé šikmé čáry od průchodky k rohu desky. Stěna je vnitřní,
// když body těsně za ní (střed a body u vrcholů) leží všechny v jiném kusu téhož dílce; hrany kreslí dál
// solidEdges z celých kusů.
import type { Vec3 } from '../covering/frame.ts';
import type { CabinetSolid } from './solids.ts';

type Tri = [Vec3, Vec3, Vec3];
interface Plane {
  readonly n: Vec3;
  readonly d: number;
}

/** Jak daleko za stěnu se zkouší sousední kus (mm) a tolerance „uvnitř“. */
const PROBE = 0.5;
const TOL = 0.05;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const along = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
const centre = (pts: readonly Vec3[]): Vec3 => {
  const k = 1 / pts.length;
  return pts.reduce((s, p) => ({ x: s.x + p.x * k, y: s.y + p.y * k, z: s.z + p.z * k }), {
    x: 0,
    y: 0,
    z: 0,
  });
};

/** Jednotková normála stěny (Newell) otočená ven od středu tělesa; null = stěna bez plochy. */
function outward(f: readonly Vec3[], mid: Vec3): Vec3 | null {
  let n = { x: 0, y: 0, z: 0 };
  f.forEach((a, i) => {
    const b = f[(i + 1) % f.length] as Vec3;
    n = {
      x: n.x + (a.y - b.y) * (a.z + b.z),
      y: n.y + (a.z - b.z) * (a.x + b.x),
      z: n.z + (a.x - b.x) * (a.y + b.y),
    };
  });
  const len = Math.hypot(n.x, n.y, n.z);
  if (len < 1e-9) return null;
  const u = { x: n.x / len, y: n.y / len, z: n.z / len };
  return dot(u, sub(mid, f[0] as Vec3)) > 0 ? { x: -u.x, y: -u.y, z: -u.z } : u;
}

/** Poloprostory konvexního tělesa (normály ven). */
function planesOf(s: CabinetSolid): Plane[] {
  const mid = centre(s.faces.flat());
  return s.faces.flatMap((f) => {
    const n = outward(f, mid);
    return n ? [{ n, d: dot(n, f[0] as Vec3) }] : [];
  });
}

const inside = (h: readonly Plane[], p: Vec3) => h.every((pl) => dot(pl.n, p) - pl.d <= TOL);

/** Stěna kusu zakrytá sousedním kusem téhož dílce (všechny zkušební body za ní v sousedovi). */
function covered(f: readonly Vec3[], mid: Vec3, others: readonly Plane[][]): boolean {
  const n = outward(f, mid);
  if (!n || !others.length) return false;
  const c = centre(f);
  const probes = [c, ...f.map((v) => along(c, v, 0.6))].map((p) => ({
    x: p.x + n.x * PROBE,
    y: p.y + n.y * PROBE,
    z: p.z + n.z * PROBE,
  }));
  return probes.every((p) => others.some((h) => inside(h, p)));
}

interface Extent {
  readonly lo: Vec3;
  readonly hi: Vec3;
}

function extentOf(s: CabinetSolid): Extent {
  const of = (fn: (...v: number[]) => number): Vec3 => {
    const at = (k: 'x' | 'y' | 'z') => s.faces.reduce((a, f) => f.reduce((b, p) => fn(b, p[k]), a), fn());
    return { x: at('x'), y: at('y'), z: at('z') };
  };
  return { lo: of(Math.min), hi: of(Math.max) };
}

/** Dotýkají se obaly kusů (na dosah zkušebního bodu)? Jen takový soused může stěnu zakrýt. */
const near = (a: Extent, b: Extent) =>
  (['x', 'y', 'z'] as const).every(
    (k) => a.lo[k] - b.hi[k] <= PROBE + TOL && b.lo[k] - a.hi[k] <= PROBE + TOL,
  );

/** Trojúhelníky těles (vějíř ze stěny), bez stěn mezi kusy jednoho dílce. */
export function cabinetTriangles(list: readonly CabinetSolid[]): Tri[] {
  const planes = list.map(planesOf);
  const extents = list.map(extentOf);
  return list.flatMap((s, i) => {
    const others = planes.filter(
      (_, j) => j !== i && list[j]?.boardId === s.boardId && near(extents[i] as Extent, extents[j] as Extent),
    );
    const mid = centre(s.faces.flat());
    return s.faces
      .filter((f) => !covered(f, mid, others))
      .flatMap((f) => f.slice(1, -1).map((q, k) => [f[0], q, f[k + 2]] as Tri));
  });
}
