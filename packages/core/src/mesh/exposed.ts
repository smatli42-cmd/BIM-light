// Povrch a objem složeného tělesa (STAV-calouneni 10): několik uzavřených sítí se dotýká nebo překrývá, počítá se jen
// povrch, který zůstane venku, a každé místo objemu jednou. Bez knihovny pro odečítání – trojúhelník, který jiné
// těleso zakrývá zčásti, se dělí, dokud není celý venku nebo uvnitř.
import type { Vec3 } from '../covering/frame.ts';
import { insideTest, type InsideTest } from './inside.ts';
import { pointsBox } from './transform.ts';
import { at, eachTriangle, type TriMesh } from './types.ts';

/** Vzdálenost (mm), na které se zkouší, co je těsně před a za povrchem. */
const EPS = 0.2;
/** Trojúhelník se zkouší po kusech nejvýš takových a na hraně zákrytu se dělí až sem (mm). */
const COARSE = 60;
const FINE = 12;

interface Body {
  readonly mesh: TriMesh;
  readonly inside: InsideTest;
  readonly lo: Vec3;
  readonly hi: Vec3;
}
const bodyOf = (mesh: TriMesh): Body => {
  const b = pointsBox(mesh.points);
  return {
    ...{ mesh, inside: insideTest(mesh), lo: { x: b.x, y: b.y, z: b.z } },
    hi: { x: b.x + b.dx, y: b.y + b.dy, z: b.z + b.dz },
  };
};

type Tri = readonly [Vec3, Vec3, Vec3];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Dvojnásobek plochy krát normála. */
function normal([a, b, c]: Tri): Vec3 {
  const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
  return { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
}

const meets = (t: Tri, o: Body): boolean =>
  (['x', 'y', 'z'] as const).every(
    (k) =>
      Math.min(t[0][k], t[1][k], t[2][k]) <= o.hi[k] + EPS &&
      Math.max(t[0][k], t[1][k], t[2][k]) >= o.lo[k] - EPS,
  );

/** Těleso těsně před povrchem (`out`) a za ním (`back`). */
interface Side {
  readonly out: boolean;
  readonly back: boolean;
}
type Rule<T> = (sides: readonly Side[]) => T;

/** Projde trojúhelníky sítě rozdělené podle toho, co je kolem nich; `others` = ostatní tělesa v pořadí pravidla. */
function walk<T>(
  mesh: TriMesh,
  others: readonly Body[],
  rule: Rule<T>,
  add: (part: Tri, n: Vec3, value: T) => void,
): void {
  const none: Side = { out: false, back: false };
  eachTriangle(mesh, (i, j, k) => {
    const tri: Tri = [at(mesh.points, i), at(mesh.points, j), at(mesh.points, k)];
    const big = normal(tri);
    const l = Math.hypot(big.x, big.y, big.z);
    if (l < 1e-9) return;
    const n = { x: big.x / l, y: big.y / l, z: big.z / l };
    const near = others.map((o) => meets(tri, o));
    const value = (p: Vec3) =>
      rule(
        others.map((o, q) =>
          near[q]
            ? {
                out: o.inside(p.x + n.x * EPS, p.y + n.y * EPS, p.z + n.z * EPS),
                back: o.inside(p.x - n.x * EPS, p.y - n.y * EPS, p.z - n.z * EPS),
              }
            : none,
        ),
      );
    const split = (t: Tri): void => {
      const [a, b, c] = t;
      const size = Math.max(dist(a, b), dist(b, c), dist(c, a));
      const mid = mix(mix(a, b, 0.5), c, 1 / 3);
      const v = value(mid);
      if (!near.includes(true)) return add(t, n, v);
      const same = size <= COARSE && t.every((p) => value(mix(p, mid, 0.05)) === v);
      if (same || size <= FINE) return add(t, n, v);
      const [ab, bc, ca] = [mix(a, b, 0.5), mix(b, c, 0.5), mix(c, a, 0.5)];
      for (const q of [
        [a, ab, ca],
        [ab, b, bc],
        [ca, bc, c],
        [ab, bc, ca],
      ] as Tri[])
        split(q);
    };
    split(tri);
  });
}

const areaOf = (t: Tri) => {
  const n = normal(t);
  return Math.hypot(n.x, n.y, n.z) / 2;
};
/** Šestinásobek objemu jehlanu od bodu `o` k trojúhelníku. */
const cone = (t: Tri, o: Vec3) => {
  const n = normal(t);
  return n.x * (t[0].x - o.x) + n.y * (t[0].y - o.y) + n.z * (t[0].z - o.z);
};

/** Plocha povrchu těles `soft` (mm²), kterou nekryje jiné měkké ani tvrdé těleso; `skip` = povrch, který se nepočítá. */
export function exposedArea(
  soft: readonly TriMesh[],
  hard: readonly TriMesh[],
  skip: (p: Vec3, n: Vec3) => boolean,
): number {
  const [s, h] = [soft.map(bodyOf), hard.map(bodyOf)];
  let sum = 0;
  s.forEach((b, i) => {
    const others = [...s.filter((o) => o !== b), ...h];
    // Splývající povrch dvou těles patří jen prvnímu z nich.
    const rule: Rule<boolean> = (at) => !at.some((x, k) => x.out || (x.back && k < i));
    walk(b.mesh, others, rule, (t, n, shown) => {
      if (shown && !skip(mix(mix(t[0], t[1], 0.5), t[2], 1 / 3), n)) sum += areaOf(t);
    });
  });
  return sum;
}

/** Objem těles `soft` dohromady (mm³) bez toho, co v nich zabírají tvrdá tělesa. */
export function filledVolume(soft: readonly TriMesh[], hard: readonly TriMesh[]): number {
  const [s, h] = [soft.map(bodyOf), hard.map(bodyOf)];
  const o = s[0]?.lo;
  if (!o) return 0;
  let six = 0;
  s.forEach((b, i) => {
    const others = [...s.filter((x) => x !== b), ...h];
    const rule: Rule<boolean> = (at) =>
      !at.some((x, k) => (k < s.length - 1 ? x.out || (x.back && k < i) : x.out && x.back));
    walk(b.mesh, others, rule, (t, _n, shown) => {
      if (shown) six += cone(t, o);
    });
  });
  h.forEach((b, i) => {
    const others = [...s, ...h.filter((x) => x !== b)];
    const rule: Rule<boolean> = (at) =>
      at.slice(0, s.length).some((x) => x.out && x.back) &&
      !at.slice(s.length).some((x, k) => x.out || (x.back && k < i));
    walk(b.mesh, others, rule, (t, _n, buried) => {
      if (buried) six -= cone(t, o);
    });
  });
  return six / 6;
}
