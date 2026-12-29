// Obecné těleso v IFC (střechy S3): hranol mezi spodní a horní plochou se stejným počtem vrcholů
// (stěna pod střechou, rovina střechy) jako IfcFacetedBrep – horní a spodní plocha a boční čtyřúhelníky.
import { triangulate } from '@bim-light/core';
import { point3, type IfcContext } from './context.ts';
import { bool, int, type Raw } from './step.ts';

export interface BrepPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Spodní a horní plocha (proti směru hodin při pohledu shora, stejný počet vrcholů). */
export interface BrepPrism {
  readonly bottom: readonly BrepPoint[];
  readonly top: readonly BrepPoint[];
}

function face(c: IfcContext, pts: readonly Raw[]): Raw {
  const loop = c.w.add('IfcPolyLoop', [pts]);
  const bound = c.w.add('IfcFaceOuterBound', [loop, bool(true)]);
  return c.w.add('IfcFace', [[bound]]);
}

const sub3 = (a: BrepPoint, b: BrepPoint) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross3 = (a: BrepPoint, b: BrepPoint) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const len3 = (a: BrepPoint) => Math.hypot(a.x, a.y, a.z);

/** Normála plochy (délka = dvojnásobek plochy). */
const normal = (pts: readonly BrepPoint[]): BrepPoint =>
  pts.reduce(
    (n, p, i) => {
      const c = cross3(p, pts[(i + 1) % pts.length] as BrepPoint);
      return { x: n.x + c.x, y: n.y + c.y, z: n.z + c.z };
    },
    { x: 0, y: 0, z: 0 },
  );

/** Neleží body plochy v jedné rovině (kus rozříznutý napojením, společný roh okapu)? */
function twisted(q: readonly BrepPoint[]): boolean {
  const a = q[0] as BrepPoint;
  const vs = q.map((p) => sub3(p, a));
  const n = normal(vs);
  const l = len3(n);
  const ds = vs.map((v) => (n.x * v.x + n.y * v.y + n.z * v.z) / l);
  return l > 0 && Math.max(...ds) - Math.min(...ds) > 0.01;
}

type Diagonal = (a: BrepPoint, b: BrepPoint) => boolean;

/** Bod zaokrouhlený na 0,001 mm: body, které splynou (hranol seříznutý do břitu), jsou v souboru jednou. */
const pointKey = (p: BrepPoint) =>
  [p.x, p.y, p.z].map((v) => (Math.round(v * 1e3) / 1e3 + 0).toFixed(3)).join();

/** Stěny hranolu (normály ven); stěny bez plochy se vynechají, zkroucená plocha jsou trojúhelníky (jako ve 3D). */
function prismFaces(s: BrepPrism, diagonal: Diagonal): BrepPoint[][] {
  const n = s.bottom.length;
  const faces: BrepPoint[][] = [];
  const add = (loop: readonly BrepPoint[]) => {
    const pts = loop.filter((p, i) => pointKey(p) !== pointKey(loop[(i + 1) % loop.length] as BrepPoint));
    if (pts.length >= 3 && len3(normal(pts.map((p) => sub3(p, pts[0] as BrepPoint)))) > 1e-3) faces.push(pts);
  };
  if (!twisted(s.top) && !twisted(s.bottom)) {
    add(s.top);
    add([...s.bottom].reverse());
  } else
    for (const [i, j, k] of triangulate(s.top)) {
      add([s.top[i], s.top[j], s.top[k]] as BrepPoint[]);
      add([s.bottom[i], s.bottom[k], s.bottom[j]] as BrepPoint[]);
    }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b, d, e] = [s.bottom[i], s.bottom[j], s.top[j], s.top[i]] as BrepPoint[];
    const quad = [a, b, d, e] as BrepPoint[];
    if (!twisted(quad)) add(quad);
    else if (diagonal(a as BrepPoint, b as BrepPoint)) {
      add([a, b, d] as BrepPoint[]);
      add([a, d, e] as BrepPoint[]);
    } else {
      add([a, b, e] as BrepPoint[]);
      add([b, d, e] as BrepPoint[]);
    }
  }
  return faces;
}

function brepOf(c: IfcContext, faces: readonly (readonly BrepPoint[])[]): Raw {
  const known = new Map<string, Raw>();
  const pt = (p: BrepPoint) => {
    const k = pointKey(p);
    const hit = known.get(k) ?? point3(c.w, p.x, p.y, p.z);
    known.set(k, hit);
    return hit;
  };
  const list = faces.map((f) => face(c, f.map(pt)));
  return c.w.add('IfcFacetedBrep', [c.w.add('IfcClosedShell', [list])]);
}

/** Uzavřené těleso hranolu. `diagonal` = vede úhlopříčka zkroucené stěny od začátku dolní hrany? */
export const facetedBrep = (c: IfcContext, s: BrepPrism, diagonal: Diagonal = () => true): Raw =>
  brepOf(c, prismFaces(s, diagonal));

/** Tělesa kusů jednoho prvku; kus bez objemu (po řezech zbyla čára nebo plocha) v souboru není. */
export const facetedBreps = (c: IfcContext, list: readonly BrepPrism[]): Raw[] =>
  list
    .map((s) => prismFaces(s, () => true))
    .filter((faces) => faces.length >= 4)
    .map((faces) => brepOf(c, faces));

/** Má konvexní těleso objem? (Podesta nulové hloubky je jen plocha, do souboru nepatří.) */
export function hasVolume(faces: readonly (readonly BrepPoint[])[]): boolean {
  const o = faces[0]?.[0];
  if (!o) return false;
  const dot = (a: BrepPoint, b: BrepPoint) => a.x * b.x + a.y * b.y + a.z * b.z;
  const parts = faces.map((f) => dot(normal(f.map((p) => sub3(p, o))), sub3(f[0] as BrepPoint, o)) / 6);
  return parts.reduce((s, v) => s + Math.abs(v), 0) > 1;
}

/** Uzavřené konvexní těleso ze stěn (trám se zakončením konců); stěny se otočí normálou ven. */
export function convexBrep(c: IfcContext, faces: readonly (readonly BrepPoint[])[]): Raw {
  const all = faces.flat();
  const n = all.length || 1;
  const m = all.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n, z: s.z + p.z / n }), {
    x: 0,
    y: 0,
    z: 0,
  });
  const out = faces.map((f) => {
    const [a, b, d] = f as [BrepPoint, BrepPoint, BrepPoint];
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const v = { x: d.x - a.x, y: d.y - a.y, z: d.z - a.z };
    const nx = u.y * v.z - u.z * v.y;
    const ny = u.z * v.x - u.x * v.z;
    const nz = u.x * v.y - u.y * v.x;
    const ok = nx * (a.x - m.x) + ny * (a.y - m.y) + nz * (a.z - m.z) >= 0;
    return face(
      c,
      (ok ? f : [...f].reverse()).map((p) => point3(c.w, p.x, p.y, p.z)),
    );
  });
  return c.w.add('IfcFacetedBrep', [c.w.add('IfcClosedShell', [out])]);
}

/** Trojúhelníky jako IfcTriangulatedFaceSet; indexy bodů od 1. `closed` = uzavřené těleso (povrch terénu není). */
export function faceSet(
  c: IfcContext,
  pts: readonly (readonly [number, number, number])[],
  tris: readonly (readonly number[])[],
  closed = true,
): Raw {
  const list = c.w.add('IfcCartesianPointList3D', [pts]);
  return c.w.add('IfcTriangulatedFaceSet', [list, null, bool(closed), tris.map((t) => t.map(int)), null]);
}

/** Síť trojúhelníků [x, y, z, …] jako IfcTriangulatedFaceSet; `z0` = výška umístění. */
export function meshFaceSet(c: IfcContext, mesh: readonly number[], z0: number): Raw {
  const pts: [number, number, number][] = [];
  for (let i = 0; i + 2 < mesh.length; i += 3)
    pts.push([mesh[i] as number, mesh[i + 1] as number, (mesh[i + 2] as number) - z0]);
  return faceSet(
    c,
    pts,
    Array.from({ length: pts.length / 3 }, (_, k) => [3 * k + 1, 3 * k + 2, 3 * k + 3]),
  );
}
