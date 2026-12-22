// Rovinné plochy těles 3D okna (už oříznutých kvádrem a řezem) pro jádro: povrchové šrafy (P4) a barvy
// přetřených ploch (Rozhodl Code 23). Pás vrstvy dá boční obdélníky po hranách a horní plochu, obecné těleso
// (střecha, trám) své trojúhelníky.
import type { Face3 } from '../surface-pattern/mesh.ts';
import type { Solid } from './solids.ts';

type P3 = { x: number; y: number; z: number };

/** Trojúhelníky obecného tělesa (střecha, trám) jako plochy. */
function meshFaces(mesh: readonly number[]): Face3[] {
  const out: Face3[] = [];
  const at = (i: number): P3 => ({
    x: mesh[i] as number,
    y: mesh[i + 1] as number,
    z: mesh[i + 2] as number,
  });
  for (let i = 0; i + 8 < mesh.length; i += 9) out.push({ outer: [at(i), at(i + 3), at(i + 6)] });
  return out;
}

const area = (r: readonly (readonly number[])[]) =>
  r.reduce((s, p, i) => {
    const q = r[(i + 1) % r.length] as readonly number[];
    return s + (p[0] as number) * (q[1] as number) - (q[0] as number) * (p[1] as number);
  }, 0);

/** Pásy vrstvy (vytažené mnohoúhelníky): boční obdélníky po hranách a horní plocha. */
function slabFaces(s: Solid): Face3[] {
  const out: Face3[] = [];
  for (const { z0, z1, shape } of s.slabs)
    for (const polygon of shape) {
      polygon.forEach((ring, k) => {
        // Obrys proti směru hodin, díry po směru: boční plocha [a dole, b dole, b nahoře, a nahoře] míří ven.
        const pts = ring.length > 1 && ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1];
        const r = pts ? ring.slice(0, -1) : ring;
        const ccw = area(r) > 0;
        const loop = (k === 0) === ccw ? r : [...r].reverse();
        loop.forEach((a, i) => {
          const b = loop[(i + 1) % loop.length] as readonly number[];
          const [ax, ay, bx, by] = [a[0] as number, a[1] as number, b[0] as number, b[1] as number];
          out.push({ outer: [p(ax, ay, z0), p(bx, by, z0), p(bx, by, z1), p(ax, ay, z1)] });
        });
      });
      const [outer, ...holes] = polygon.map((ring) => ring.map((q) => p(q[0] as number, q[1] as number, z1)));
      if (outer) out.push({ outer: area(polygon[0] ?? []) > 0 ? outer : [...outer].reverse(), holes });
    }
  return out;
}

const p = (x: number, y: number, z: number): P3 => ({ x, y, z });

/** Plochy tělesa. */
export const solidFaces = (s: Solid): Face3[] => (s.mesh ? meshFaces(s.mesh) : slabFaces(s));
