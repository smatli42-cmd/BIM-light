// Uložená dráha dílce po dráze (ohýbaná deska, lamely; atyp A3d): body, oblouky, uzavření a vazba na obrys.
import type { Vec3 } from '../covering/frame.ts';
import type { BulgePath } from '../geometry/bulge-path.ts';
import type { PartPathFollow } from './path-follow.ts';

export interface StoredPath {
  readonly path: Vec3[];
  readonly arcs?: (number | null)[];
  readonly closed?: boolean;
  readonly follow?: PartPathFollow;
}

/** Uložená dráha z rovinné dráhy (z = 0). */
export function storedOf(p: BulgePath, follow?: PartPathFollow): StoredPath {
  const segs = p.closed ? p.points.length : p.points.length - 1;
  const arcs = p.bulges.slice(0, segs).map((k) => (Math.abs(k) > 1e-9 ? k : null));
  return {
    path: p.points.map((q) => ({ x: q.x, y: q.y, z: 0 })),
    ...(arcs.some((k) => k !== null) && { arcs }),
    ...(p.closed && { closed: true }),
    ...(follow && { follow }),
  };
}

/** Prvek s novou dráhou: pole dráhy nahrazená, vazba follow jen z nové dráhy. */
export function withStored<T extends { path: readonly Vec3[] }>(x: T, d: StoredPath): T {
  const { arcs: _a, closed: _c, follow: _f, ...rest } = x as T & StoredPath;
  return { ...rest, ...d } as T;
}
