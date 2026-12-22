// Průmět kamery do roviny kresby: axonometrie v mm modelu (počátek = cíl kamery), perspektiva v mm papíru (počátek =
// střed obrazu, šířka obrazu = zadaná šířka na papíře).
import type { Vec3 } from '../covering/frame.ts';
import { cameraAxes, fovOf, type Camera3d } from '../view-3d/camera.ts';
import type { Projection3d } from '../view-3d/types.ts';
import type { Projector } from './types.ts';

/** Nejbližší kreslený bod perspektivy (mm před kamerou). */
const NEAR = 50;

function axonometric(c: Camera3d): Projector {
  const { right: r, up: u, forward: f } = cameraAxes(c);
  const o = c.target;
  const along = (a: Vec3, x: number, y: number, z: number) =>
    (x - o.x) * a.x + (y - o.y) * a.y + (z - o.z) * a.z;
  return {
    put: (x, y, z, out, at) => {
      out[at] = along(r, x, y, z);
      out[at + 1] = along(u, x, y, z);
      out[at + 2] = along(f, x, y, z);
    },
    front: () => Infinity,
    near: 0,
    facing: (_p, _i, nx, ny, nz) => nx * f.x + ny * f.y + nz * f.z,
    slack: (mm) => mm,
    size: (mm) => mm,
    frame: null,
  };
}

function perspective(c: Camera3d, paperWidth: number): Projector {
  const { right: r, up: u, forward: f } = cameraAxes(c);
  const o = c.position;
  const [w, h] = [paperWidth / 2, paperWidth / c.aspect / 2];
  const k = h / Math.tan(fovOf(c.focalLength) / 2);
  const along = (a: Vec3, x: number, y: number, z: number) =>
    (x - o.x) * a.x + (y - o.y) * a.y + (z - o.z) * a.z;
  return {
    put: (x, y, z, out, at) => {
      const d = along(f, x, y, z);
      out[at] = (k * along(r, x, y, z)) / d;
      out[at + 1] = (k * along(u, x, y, z)) / d;
      out[at + 2] = -1 / d;
    },
    front: (x, y, z) => along(f, x, y, z),
    near: NEAR,
    facing: (p, i, nx, ny, nz) => {
      const [x, y, z] = [(p[i] as number) - o.x, (p[i + 1] as number) - o.y, (p[i + 2] as number) - o.z];
      return (x * nx + y * ny + z * nz) / (Math.hypot(x, y, z) || 1);
    },
    slack: (mm, d) => mm * d * d,
    size: (mm, d) => k * mm * Math.abs(d),
    frame: { x0: -w, y0: -h, x1: w, y1: h },
  };
}

export const projectorOf = (c: Camera3d, projection: Projection3d, paperWidth: number): Projector =>
  projection === 'perspective' ? perspective(c, paperWidth) : axonometric(c);
