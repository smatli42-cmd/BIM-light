// Povrch měkkého dílu na síť (STAV-calouneni 4): líc podle reliéfu, čtvrtkruhové zaoblení po obvodu a svislý bok.
// Potah je uzavřená skořepina se stejným dělením jako pěna, takže se plochy nikde neprotnou.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { at, flipTriangles, type TriMesh } from '../mesh/index.ts';
import { hasCorner, inCorner } from './cushion-corner.ts';
import type { Relief } from './cushion-relief.ts';

/** Rozměry těla: líc w × h, celková tloušťka, podklad pod pěnou a zaoblení. */
export interface BodySize {
  readonly w: number;
  readonly h: number;
  readonly thickness: number;
  readonly base: number;
  readonly radius: number;
  /** Zaoblení rohů při pohledu na líc; nejvýš `radius` = roh drží jen zaoblení hran. */
  readonly corner: number;
}

/** Místo na obvodu: bod sítě líce a směr ven. */
export interface RimSpot {
  readonly node: number;
  readonly p: Vec2;
  readonly dir: Vec2;
  /** Místo bez zaoblení rohů – v něm platí hloubka prošití. */
  readonly raw: Vec2;
}

const RIGHT = Math.PI / 2;
/** Dílků čtvrtkruhu zaoblení podle poloměru. */
export const arcParts = (r: number): number =>
  r < 0.5 ? 0 : Math.min(6, Math.max(2, Math.ceil(Math.sqrt(r))));

/** Obvod líce proti směru hodin; roh se vějířem směrů. */
export function rimOf(f: Relief, s: BodySize): RimSpot[] {
  const [nu, nv] = [f.us.length - 1, f.vs.length - 1];
  const spot = (i: number, j: number, a: number): RimSpot => {
    const raw = { x: at(f.us, i), y: at(f.vs, j) };
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    return { node: i * (nv + 1) + j, raw, dir, ...inCorner(s, raw) };
  };
  // Vlastní zaoblení rohu má směr v každém bodě obvodu, vějíř v rohu nepotřebuje.
  const parts = hasCorner(s) ? 0 : arcParts(s.radius);
  const corner = (i: number, j: number, from: number) =>
    parts
      ? Array.from({ length: parts + 1 }, (_, q) => spot(i, j, from + (RIGHT * q) / parts))
      : [spot(i, j, from + RIGHT / 2)];
  const mid = (n: number, make: (k: number) => RimSpot) =>
    Array.from({ length: n - 1 }, (_, k) => make(k + 1));
  return [
    ...corner(0, 0, 2 * RIGHT),
    ...mid(nu, (i) => spot(i, 0, 3 * RIGHT)),
    ...corner(nu, 0, 3 * RIGHT),
    ...mid(nv, (j) => spot(nu, j, 0)),
    ...corner(nu, nv, 0),
    ...mid(nu, (i) => spot(nu - i, nv, RIGHT)),
    ...corner(0, nv, RIGHT),
    ...mid(nv, (j) => spot(0, nv - j, 2 * RIGHT)),
  ];
}

/** Bod povrchu na zaoblení v úhlu `a` od svislice (0 = líc, 90° = bok); `inset` = o kolik je plocha uvnitř. */
export function rimPoint(s: BodySize, f: Relief, q: RimSpot, a: number, inset: number): Vec3 {
  const r = s.radius - inset;
  const full = s.thickness - s.radius + r * Math.cos(a);
  const reach = Math.max(0, r) * Math.sin(a);
  return { x: q.p.x + q.dir.x * reach, y: q.p.y + q.dir.y * reach, z: sunk(s, f, q.raw, full) };
}

/** Výška po prošití: stlačí se jen pěna nad podkladem. */
const sunk = (s: BodySize, f: Relief, p: Vec2, full: number) =>
  s.base + (full - s.base) * (1 - f.depth(p.x, p.y) / (s.thickness - s.base));

export const surfaceHeight = (s: BodySize, f: Relief, p: Vec2): number => sunk(s, f, p, s.thickness);

interface Surface {
  readonly points: readonly Vec3[];
  readonly triangles: readonly number[];
  /** Prstence obvodu od líce dolů. */
  readonly rings: readonly (readonly number[])[];
}

const tri = (out: number[], a: number, b: number, c: number) => {
  if (a !== b && b !== c && a !== c) out.push(a, b, c);
};

/** Líc: úhlopříčka čtverce jde údolím, ať šev zůstane ostrý. */
function faceTriangles(f: Relief): number[] {
  const out: number[] = [];
  const nv = f.vs.length;
  const deep = (i: number, j: number) => f.depth(at(f.us, i), at(f.vs, j));
  for (let i = 0; i + 1 < f.us.length; i++)
    for (let j = 0; j + 1 < nv; j++) {
      const [a, b, c, d] = [i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1];
      if (deep(i, j) + deep(i + 1, j + 1) >= deep(i + 1, j) + deep(i, j + 1) - 1e-9)
        out.push(a, b, c, a, c, d);
      else out.push(a, b, d, b, c, d);
    }
  return out;
}

/** Povrch od líce po spodní okraj ve výšce `bottom`. */
function surface(s: BodySize, f: Relief, rim: readonly RimSpot[], inset: number, bottom: number): Surface {
  const points: Vec3[] = f.us.flatMap((x) =>
    f.vs.map((y) => ({ ...inCorner(s, { x, y }).p, z: sunk(s, f, { x, y }, s.thickness - inset) })),
  );
  const triangles = faceTriangles(f);
  const rings: number[][] = [rim.map((q) => q.node)];
  const parts = arcParts(s.radius);
  const add = (make: (q: RimSpot) => Vec3) => {
    rings.push(rim.map((_, i) => points.length + i));
    points.push(...rim.map(make));
  };
  for (let k = 1; k <= parts; k++) add((q) => rimPoint(s, f, q, (RIGHT * k) / parts, inset));
  add((q) => ({ ...rimPoint(s, f, q, RIGHT, inset), z: bottom }));
  for (let k = 0; k + 1 < rings.length; k++)
    rim.forEach((_, i) => {
      const j = (i + 1) % rim.length;
      const [a, b] = [at(at(rings, k), i), at(at(rings, k), j)];
      const [c, d] = [at(at(rings, k + 1), j), at(at(rings, k + 1), i)];
      tri(triangles, a, d, c);
      tri(triangles, a, c, b);
    });
  return { points, triangles, rings };
}

/** Švy i přes zaoblený okraj až k boku; ostrá hrana líce bez zaoblení. */
function seamEdges(s: BodySize, f: Relief, rim: readonly RimSpot[], top: Surface): number[][] {
  const nv = f.vs.length;
  const parts = arcParts(s.radius);
  const where = new Map(rim.map((q, i) => [q.node, i]));
  const down = (node: number) => {
    const i = where.get(node);
    return i === undefined ? [] : Array.from({ length: parts }, (_, k) => at(at(top.rings, k + 1), i));
  };
  const seams = f.seams.map((line) => {
    const nodes = line.map(([i, j]) => i * nv + j);
    return [...down(at(nodes, 0)).reverse(), ...nodes, ...down(at(nodes, nodes.length - 1))];
  });
  const border = at(top.rings, 0);
  return parts ? seams : [...seams, [...border, at(border, 0)]];
}

/** Měkké těleso s rovným spodkem ve výšce podkladu; `inset` = tloušťka potahu nad ním. */
export function cushionBody(s: BodySize, f: Relief, rim: readonly RimSpot[], inset = 0): TriMesh {
  const top = surface(s, f, rim, inset, s.base);
  const middle = top.points.length;
  const triangles = [...top.triangles];
  const last = at(top.rings, top.rings.length - 1);
  last.forEach((a, i) => tri(triangles, a, middle, at(last, (i + 1) % last.length)));
  return {
    points: [...top.points, { x: s.w / 2, y: s.h / 2, z: s.base }],
    triangles,
    edges: seamEdges(s, f, rim, top),
  };
}

/** Potah tloušťky `t`: skořepina přes líc, boky i hrany podkladu, dole otevřená. */
export function cushionCover(s: BodySize, f: Relief, rim: readonly RimSpot[], t: number): TriMesh {
  const [out, own] = [surface(s, f, rim, 0, 0), surface(s, f, rim, t, 0)];
  const shift = out.points.length;
  const [a, b] = [at(out.rings, out.rings.length - 1), at(own.rings, own.rings.length - 1)];
  const triangles = [...out.triangles, ...flipTriangles(own.triangles).map((i) => i + shift)];
  a.forEach((_, i) => {
    const j = (i + 1) % a.length;
    tri(triangles, at(a, i), at(b, i) + shift, at(b, j) + shift);
    tri(triangles, at(a, i), at(b, j) + shift, at(a, j));
  });
  return { points: [...out.points, ...own.points], triangles, edges: seamEdges(s, f, rim, out) };
}

/** Obrys podkladu (pod potahem o jeho tloušťku menší); body na rovných stranách nejsou potřeba. */
export function baseRing(s: BodySize, f: Relief, rim: readonly RimSpot[], inset: number): Vec2[] {
  const r = Math.max(0, s.radius - inset);
  const [nu, nv] = [f.us.length - 1, f.vs.length - 1];
  const corners = new Set([0, nv, nu * (nv + 1), nu * (nv + 1) + nv]);
  const round = hasCorner(s);
  return rim
    .filter((q) => corners.has(q.node) || (round && !!inCorner(s, q.raw).dir))
    .map((q) => ({ x: q.p.x + q.dir.x * r, y: q.p.y + q.dir.y * r }));
}
