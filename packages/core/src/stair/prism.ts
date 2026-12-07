// Konvexní hranol pro tělesa schodiště (stupně, desky, schodnice): dno a víko se stejným počtem vrcholů,
// stěny otočené normálou ven podle těžiště.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { convexParts } from './polyline.ts';

export const p3 = (p: Vec2, z: number): Vec3 => ({ x: p.x, y: p.y, z });

/** Otočí stěny tak, aby normála mířila od těžiště tělesa. */
export function outward(faces: Vec3[][]): Vec3[][] {
  const all = faces.flat();
  const c = all.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z }), { x: 0, y: 0, z: 0 });
  const k = 1 / all.length;
  const cen = { x: c.x * k, y: c.y * k, z: c.z * k };
  return faces.map((f) => {
    let nx = 0;
    let ny = 0;
    let nz = 0;
    f.forEach((p, i) => {
      const q = f[(i + 1) % f.length] as Vec3;
      nx += (p.y - q.y) * (p.z + q.z);
      ny += (p.z - q.z) * (p.x + q.x);
      nz += (p.x - q.x) * (p.y + q.y);
    });
    const m = f[0] as Vec3;
    const dot = nx * (m.x - cen.x) + ny * (m.y - cen.y) + nz * (m.z - cen.z);
    return dot < 0 ? [...f].reverse() : f;
  });
}

/** Hranol mezi dvěma stejnými mnohoúhelníky (dno a víko, vrcholy po sobě). */
export function prism(a: Vec3[], b: Vec3[]): Vec3[][] {
  const sides = a.map((p, i) => {
    const j = (i + 1) % a.length;
    return [p, a[j] as Vec3, b[j] as Vec3, b[i] as Vec3];
  });
  return outward([a, b, ...sides]);
}

/**
 * Deska podesty mezi z0 a z1: nekonvexní obrys (podesta se zubem po úpravě hranic, K1b) se rozloží na konvexní
 * hranoly – 3D, řez a IFC počítají s konvexními tělesy. První díl má klíč `key`, další `key:2`, `key:3`…
 */
export function slabParts(key: string, outline: readonly Vec2[], z0: number, z1: number) {
  return convexParts(outline).map((part, k) => ({
    key: k ? `${key}:${k + 1}` : key,
    faces: prism(
      part.map((p) => p3(p, z0)),
      part.map((p) => p3(p, z1)),
    ),
  }));
}
