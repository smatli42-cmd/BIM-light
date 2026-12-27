// Řetěz hrany podhledu: souvislý úsek obrysu a jeho odsazení kolmo na hranu. Kladná vzdálenost míří ven z plochy
// (k vyšší straně), záporná dovnitř. V rohu se dva kusy téhož tvaru potkají na pokosu, u stěny a u jiného tvaru dojdou
// až k jeho čáře. Oblouk je soustředný; když se do něj odsazení nevejde, sejdou se sousední čáry v jednom bodě.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import { cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';

/** Kus obrysu plochy, plocha vlevo od směru. */
export interface RingSide {
  readonly a: Vec2;
  readonly b: Vec2;
}

export interface Chain {
  readonly points: readonly Vec2[];
  /** Posun bodu na 1 mm vzdálenosti od hrany. */
  readonly joints: readonly Vec2[];
  readonly closed: boolean;
}

/** Větší lom je roh (°); menší je dílek oblouku. */
const CORNER = Math.cos((12 * Math.PI) / 180);
/** Nejdelší pokos vůči šířce. */
const LONGEST = 4;

export const dirOf = (s: RingSide): Vec2 => norm(sub(s.b, s.a));
export const outward = (d: Vec2): Vec2 => ({ x: d.y, y: -d.x });
export const isCorner = (p: RingSide, q: RingSide): boolean => dot(dirOf(p), dirOf(q)) < CORNER;

/** Pokos mezi dvěma směry: bod leží ve vzdálenosti 1 od obou čar. */
function miter(d: Vec2, e: Vec2): Vec2 {
  const [n, k] = [outward(d), outward(e)];
  const s = Math.max(1 + dot(n, k), 2 / (LONGEST * LONGEST));
  return { x: (n.x + k.x) / s, y: (n.y + k.y) / s };
}

/** Konec kusu na čáře souseda (stěna, jiný tvar); rovnoběžný soused = kolmý konec. */
function along(d: Vec2, neighbour: Vec2): Vec2 {
  const n = outward(d);
  const k = dot(neighbour, n);
  return Math.abs(k) < 1 / LONGEST ? n : { x: neighbour.x / k, y: neighbour.y / k };
}

/**
 * Řetěz z kusů `sides[from..to]` obrysu (indexy se počítají dokola). `joined(i)` = kus i a další mají týž tvar, takže se
 * v rohu potkají na pokosu.
 */
export function chainOf(
  sides: readonly RingSide[],
  from: number,
  to: number,
  joined: (i: number) => boolean,
): Chain {
  const n = sides.length;
  const at = (i: number) => sides[((i % n) + n) % n] as RingSide;
  const count = to - from + 1;
  const closed = count === n && joined(to % n) && dist(at(to).b, at(from).a) < 1.5;
  const points: Vec2[] = [];
  const joints: Vec2[] = [];
  /** Konec mezi kusy i a i + 1; `end` = díváme se z kusu i, jinak z i + 1. */
  const joint = (i: number, end: boolean) => {
    const [p, q] = [at(i), at(i + 1)];
    const touch = dist(p.b, q.a) < 1.5;
    const [d, e] = [dirOf(p), dirOf(q)];
    if (!touch) return outward(end ? d : e);
    return joined(((i % n) + n) % n) ? miter(d, e) : end ? along(d, e) : along(e, d);
  };
  for (let i = from; i <= to; i++) {
    points.push(at(i).a);
    joints.push(joint(i - 1, false));
  }
  if (!closed) {
    points.push(at(to).b);
    joints.push(joint(to, true));
  }
  return { points, joints, closed };
}

const lineMeet = (p: Vec2, d: Vec2, q: Vec2, e: Vec2): Vec2 | null => {
  const k = cross(d, e);
  if (Math.abs(k) < 1e-9) return null;
  const t = cross(sub(q, p), e) / k;
  return { x: p.x + d.x * t, y: p.y + d.y * t };
};

/** Řetěz posunutý o `x` mm (záporné = dovnitř plochy); počet bodů zůstane, dílky zaniklého oblouku splynou. */
export function offsetChain(c: Chain, x: number): Vec2[] {
  const out = c.points.map((p, i) => {
    const j = c.joints[i] as Vec2;
    return { x: p.x + j.x * x, y: p.y + j.y * x };
  });
  if (Math.abs(x) < 1e-9) return out;
  const n = out.length;
  const sides = c.closed ? n : n - 1;
  const at = <T>(l: readonly T[], i: number) => l[((i % n) + n) % n] as T;
  const dir = (i: number) => sub(at(c.points, i + 1), at(c.points, i));
  // Dva průchody stačí: úsek, který po prvním zanikl, se přidá ke svému oblouku.
  for (let pass = 0; pass < 2; pass++) {
    const turned = Array.from({ length: sides }, (_, i) => {
      const s = sub(at(out, i + 1), at(out, i));
      return dot(s, dir(i)) < -1e-6 * dist(at(c.points, i), at(c.points, i + 1));
    });
    if (!turned.some(Boolean)) break;
    if (turned.every(Boolean)) return out.map(() => centre(out));
    const start = c.closed ? turned.findIndex((t, i) => t && !turned[(i - 1 + sides) % sides]) : 0;
    for (let k = 0; k < sides;) {
      const i = start + k;
      if (!turned[i % sides]) {
        k++;
        continue;
      }
      let last = k;
      while (last + 1 < sides && turned[(start + last + 1) % sides]) last++;
      collapse(i, start + last + 1);
      k = last + 1;
    }
  }
  return out;

  /** Body i až j splynou v průsečíku sousedních čar. */
  function collapse(i: number, j: number) {
    const inside = c.closed || (i > 0 && j < sides);
    const p =
      (inside && lineMeet(at(out, i), dir(i - 1), at(out, j), dir(j))) ||
      centre(Array.from({ length: j - i + 1 }, (_, k) => at(out, i + k)));
    for (let k = i; k <= j; k++) out[((k % n) + n) % n] = p;
  }
}

const centre = (pts: readonly Vec2[]): Vec2 => ({
  x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
  y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
});

const trimmed = (pts: readonly Vec2[]): Vec2[] =>
  pts.filter((p, i) => dist(p, pts[(i + 1) % pts.length] as Vec2) > 1e-6);

/** Pruh řetězu mezi dvěma vzdálenostmi od hrany; u uzavřeného řetězu prstenec. */
export function chainStrip(c: Chain, x0: number, x1: number): PlanePolygon[] {
  const [p, q] = [trimmed(offsetChain(c, x0)), trimmed(offsetChain(c, x1))];
  if (!c.closed) return planePolygon([...p, ...q.reverse()]);
  const [big, small] = Math.abs(signedArea(p)) >= Math.abs(signedArea(q)) ? [p, q] : [q, p];
  return [{ outer: big, holes: small.length > 2 ? [small] : [] }];
}

export const chainLength = (c: Chain): number =>
  c.points.reduce((s, p, i) => {
    const q = c.closed || i + 1 < c.points.length ? c.points[(i + 1) % c.points.length] : undefined;
    return s + (q ? dist(p, q) : 0);
  }, 0);
