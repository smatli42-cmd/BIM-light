// Dotyk konce stěny s jinou stěnou – podmínka napojení zadaného příkazem (základ 24).
import { dist, endPoint, nearestOnPath, type PathEnd } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ConnectionType } from '../relation/types.ts';
import { CONNECT_TOL } from './auto-connect.ts';
import { wallGeometry } from './geometry.ts';
import { typeToEnd } from './queries.ts';
import type { Wall } from './types.ts';

/** Leží konec stěny na zadaném místě druhé stěny (na jejím konci, nebo na líci či ose)? */
export function touches(
  model: Model,
  w: Pick<Wall, 'storeyId' | 'path'>,
  end: PathEnd,
  to: Wall,
  at: ConnectionType,
): boolean {
  if (w.storeyId !== to.storeyId) return false;
  const p = endPoint(w.path, end);
  const toEnd = typeToEnd(at);
  if (toEnd) return dist(p, endPoint(to.path, toEnd)) <= CONNECT_TOL;
  const { faces } = wallGeometry(model, to);
  return [faces.ref, faces.opp, faces.axis].some((f) => nearestOnPath(f, p).distance <= CONNECT_TOL);
}
