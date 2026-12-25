// Knoflíky a lem čalounění (STAV-calouneni 4): všechny knoflíky jsou jedna síť, lem je uzavřená šňůra po obvodu líce.
import type { Vec3 } from '../covering/frame.ts';
import { at, type TriMesh } from '../mesh/index.ts';
import { rimPoint, surfaceHeight, type BodySize, type RimSpot } from './cushion-body.ts';
import { inCorner } from './cushion-corner.ts';
import type { Relief } from './cushion-relief.ts';

/** Dílků šňůry lemu po obvodu průřezu. */
export const PIPING_SIDES = 8;
/** O kolik je knoflík zapuštěný do potahu (mm). */
const SUNK = 1;
/** O kolik okraj knoflíku přečnívá nad potah kolem (mm). */
const ABOVE = 1.5;

/** Trojúhelníků jednoho knoflíku. */
export const buttonTriangles = (sides: number): number => sides * 6;

/** Čočka knoflíku: dno, kolmý okraj, zaoblený líc. */
export function buttonsMesh(s: BodySize, f: Relief, d: number, sides: number): TriMesh {
  const r = d / 2;
  const dome = Math.max(3, r * 0.4);
  const [points, triangles, edges]: [Vec3[], number[], number[][]] = [[], [], []];
  for (const b of f.buttons) {
    const low = surfaceHeight(s, f, b) - SUNK;
    const around = Array.from({ length: sides }, (_, i) => {
      const a = (2 * Math.PI * i) / sides;
      return surfaceHeight(s, f, { x: b.x + r * Math.cos(a), y: b.y + r * Math.sin(a) });
    });
    // Potah pod knoflíkem stoupá: okraj leží nad jeho nejvyšším místem, jinak by se knoflík utopil v látce.
    const rim = Math.max(...around) + ABOVE;
    const rings = [
      [r, low],
      [r, rim],
      [r * 0.65, rim + dome * 0.75],
    ] as const;
    const o = points.length;
    const c = inCorner(s, b).p;
    points.push({ x: c.x, y: c.y, z: low }, { x: c.x, y: c.y, z: rim + dome });
    for (const [q, z] of rings)
      for (let i = 0; i < sides; i++) {
        const a = (2 * Math.PI * i) / sides;
        points.push({ x: c.x + q * Math.cos(a), y: c.y + q * Math.sin(a), z });
      }
    const node = (k: number, i: number) => o + 2 + k * sides + (i % sides);
    for (let i = 0; i < sides; i++) {
      triangles.push(o, node(0, i + 1), node(0, i), o + 1, node(2, i), node(2, i + 1));
      for (const k of [0, 1])
        triangles.push(
          node(k, i),
          node(k, i + 1),
          node(k + 1, i + 1),
          node(k, i),
          node(k + 1, i + 1),
          node(k + 1, i),
        );
    }
    edges.push(Array.from({ length: sides + 1 }, (_, i) => node(1, i)));
  }
  return { points, triangles, edges };
}

/** Šňůra lemu středem na zaoblené hraně líce (napůl v čalounění, napůl venku). */
export function pipingMesh(s: BodySize, f: Relief, rim: readonly RimSpot[], d: number): TriMesh {
  const n = rim.length;
  const points = rim.flatMap((q) => {
    const c = rimPoint(s, f, q, Math.PI / 4, 0);
    return Array.from({ length: PIPING_SIDES }, (_, k) => {
      const a = (2 * Math.PI * k) / PIPING_SIDES;
      const out = (d / 2) * Math.cos(a);
      return { x: c.x + q.dir.x * out, y: c.y + q.dir.y * out, z: c.z + (d / 2) * Math.sin(a) };
    });
  });
  const triangles: number[] = [];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < PIPING_SIDES; k++) {
      const [i1, k1] = [(i + 1) % n, (k + 1) % PIPING_SIDES];
      const [a, b] = [i * PIPING_SIDES + k, i1 * PIPING_SIDES + k];
      const [c, e] = [i1 * PIPING_SIDES + k1, i * PIPING_SIDES + k1];
      triangles.push(a, b, c, a, c, e);
    }
  return { points, triangles, edges: [] };
}

/** Délka lemu středem šňůry. */
export function pipingLength(s: BodySize, f: Relief, rim: readonly RimSpot[]): number {
  const pts = rim.map((q) => rimPoint(s, f, q, Math.PI / 4, 0));
  return pts.reduce((sum, p, i) => {
    const q = at(pts, (i + 1) % pts.length);
    return sum + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);
}
