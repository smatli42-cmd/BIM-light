// Hladké stínování zakřivených ploch ve 3D (pokyn uživatele 2026-11-30): normály sousedních dílků oblouku
// se zprůměrují, ostré hrany (roh nad SMOOTH_DEG) zůstanou ostré – jako Archicad / Revit. Hrany čar řeší
// zvlášť edges.ts a jádro (window/solid-geom.ts).
import { Float32BufferAttribute, Vector3, type BufferGeometry } from 'three';
import type { MultiPolygon } from 'polygon-clipping';
import { CORNER_DEG, isCorner } from './edges.ts';

const CREASE_DOT = Math.cos((CORNER_DEG * Math.PI) / 180);

const hashOf = (x: number, y: number, z: number) =>
  `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;

/** Normály trojúhelníků (nesouvislá síť: 3 vrcholy na trojúhelník). */
function faceNormals(pos: ArrayLike<number>): Vector3[] {
  const out: Vector3[] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i + 8 < pos.length; i += 9) {
    a.set(pos[i] ?? 0, pos[i + 1] ?? 0, pos[i + 2] ?? 0);
    b.set(pos[i + 3] ?? 0, pos[i + 4] ?? 0, pos[i + 5] ?? 0);
    c.set(pos[i + 6] ?? 0, pos[i + 7] ?? 0, pos[i + 8] ?? 0);
    out.push(new Vector3().subVectors(c, b).cross(new Vector3().subVectors(a, b)).normalize());
  }
  return out;
}

/**
 * Normály s ostrými hranami jen v rozích (dílky oblouku hladce). Každá rovina u vrcholu se počítá jednou
 * (dva trojúhelníky jednoho dílku nemají dvojnásobnou váhu), takže oblouk je stínovaný rovnoměrně.
 */
export function smoothNormals(geo: BufferGeometry): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute('position').array;
  const faces = faceNormals(pos);
  const around = new Map<string, Vector3[]>();
  const key = (v: number) => hashOf(pos[v * 3] ?? 0, pos[v * 3 + 1] ?? 0, pos[v * 3 + 2] ?? 0);
  faces.forEach((n, t) => {
    if (n.lengthSq() === 0) return;
    for (let k = 0; k < 3; k++) {
      const list = around.get(key(t * 3 + k)) ?? [];
      if (!list.some((m) => m.dot(n) > 0.99999)) list.push(n);
      around.set(key(t * 3 + k), list);
    }
  });
  const out = new Float32Array(pos.length);
  faces.forEach((n, t) => {
    for (let k = 0; k < 3; k++) {
      const sum = new Vector3();
      for (const m of around.get(key(t * 3 + k)) ?? []) if (m.dot(n) >= CREASE_DOT) sum.add(m);
      if (sum.lengthSq() === 0) sum.copy(n);
      sum.normalize().toArray(out, (t * 3 + k) * 3);
    }
  });
  g.setAttribute('normal', new Float32BufferAttribute(out, 3));
  return g;
}

/** Má obrys vrchol, který není roh (zhuštěný oblouk)? Jen takové pásy potřebují hladké normály. */
export function hasCurve(mp: MultiPolygon): boolean {
  return mp.some((poly) =>
    poly.some((r) => {
      const n =
        r.length > 1 && r[0]?.[0] === r.at(-1)?.[0] && r[0]?.[1] === r.at(-1)?.[1] ? r.length - 1 : r.length;
      for (let i = 0; i < n; i++) {
        const prev = r[(i - 1 + n) % n] as [number, number];
        const next = r[(i + 1) % n] as [number, number];
        if (!isCorner(prev, r[i] as [number, number], next)) return true;
      }
      return false;
    }),
  );
}
