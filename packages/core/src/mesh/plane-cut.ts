// Řez sítě rovinou (navrh-3d-tvary 5.3): přesný průnik roviny s uzavřenou sítí. Vrchol v rovině se počítá
// k zadní straně, takže každý protnutý trojúhelník dá právě jednu úsečku mezi dvěma hranami a úsečky se spojí
// podle hran sítě (ne podle vzdálenosti bodů) – smyčky jsou uzavřené vždy, i když řez jde vrcholem.
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { loopsToPolygons } from './loops.ts';
import { at, eachTriangle, type MeshView, type TriMesh } from './types.ts';

/** Bod hrany sítě v hloubce `d` – počítá se vždy od menšího indexu, oba trojúhelníky hrany dostanou týž bod. */
export function crossingPoint(m: TriMesh, i: number, j: number, di: number, dj: number, d: number): Vec3 {
  if (i > j) return crossingPoint(m, j, i, dj, di, d);
  const [p, q] = [at(m.points, i), at(m.points, j)];
  const t = (d - di) / (dj - di);
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t };
}

/**
 * Smyčky řezu v hloubce `d` (obrys proti směru hodin, otvor po směru); null = síť není uzavřená. Vrchol v rovině
 * patří dozadu, u `front` dopředu.
 */
export function cutLoops(m: TriMesh, view: MeshView, d: number, front = false): Vec2[][] | null {
  const n = m.points.length;
  const depth = m.points.map(view.depth);
  const back = depth.map((x) => (front ? x > d : x >= d));
  // Hrana, kterou úsečka řezu začíná → hrana, kterou končí, a bod začátku.
  const next = new Map<number, { to: number; p: Vec2 }>();
  const key = (i: number, j: number) => (i < j ? i * n + j : j * n + i);
  eachTriangle(m, (a, b, c) => {
    if (at(back, a) === at(back, b) && at(back, b) === at(back, c)) return;
    let from: [number, number] = [a, b];
    let to: [number, number] = [a, b];
    for (const [i, j] of [
      [a, b],
      [b, c],
      [c, a],
    ] as [number, number][])
      if (!at(back, i) && at(back, j)) from = [i, j];
      else if (at(back, i) && !at(back, j)) to = [i, j];
    const p = crossingPoint(m, from[0], from[1], at(depth, from[0]), at(depth, from[1]), d);
    next.set(key(...from), { to: key(...to), p: view.flat(p) });
  });
  const loops: Vec2[][] = [];
  while (next.size) {
    const first = next.keys().next().value as number;
    const loop: Vec2[] = [];
    let k = first;
    do {
      const s = next.get(k);
      if (!s) return null;
      loop.push(s.p);
      next.delete(k);
      k = s.to;
    } while (k !== first);
    loops.push(loop);
  }
  return loops;
}

/**
 * Plochy řezu sítě v hloubce `d` (s otvory); neuzavřená síť se neřeže. Rovina přesně v předním nebo zadním líci
 * dá plochu líce jako u hranolů (convex-solids.ts).
 */
export function cutMesh(m: TriMesh, view: MeshView, d = 0): PlanePolygon[] {
  const out = loopsToPolygons(cutLoops(m, view, d) ?? []);
  return out.length ? out : loopsToPolygons(cutLoops(m, view, d, true) ?? []);
}
