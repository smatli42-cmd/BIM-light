// Co stěnu na konci ohraničuje na zvoleném líci (kóty k otvorům, okótování celé stěny, Z4):
// volný konec = čelo stěny; napojený konec = líc napojené stěny, na kterém líc této stěny končí.
// Musí být kolmý na stěnu (rovnoběžný s hranou otvoru), jinak se nekótuje (null).
import { carrierOf, cross, distanceToCarrier, endPoint, tangentAt, type PathEnd } from '../geometry/index.ts';
import type { FaceRef } from '../dimension/types.ts';
import type { Id } from '../ids/index.ts';
import { connectionsAtEnd } from '../junction/nodes.ts';
import type { Model } from '../model/types.ts';
import { capPath } from '../wall/edges.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { getWall, sidesFor } from '../wall/queries.ts';
import type { WallFace } from '../wall/types.ts';

const TOL = 0.5;

export function wallEndLimit(model: Model, wallId: Id, end: PathEnd, side: 'ref' | 'opp'): FaceRef | null {
  const wall = getWall(model, wallId);
  const g = wallGeometry(model, wall);
  if (g.cuts[end].join === 'free') return { wallId, face: end };
  const p = endPoint(g.faces[side], end);
  const along = tangentAt(wall.path, end);
  for (const c of connectionsAtEnd(model, wallId, end)) {
    const otherId = sidesFor(c, wallId).other.wallId;
    const og = wallGeometry(model, getWall(model, otherId));
    for (const face of ['ref', 'opp'] as WallFace[]) {
      const path = og.faces[face];
      if (distanceToCarrier(p, carrierOf(path)) > TOL) continue;
      if (Math.abs(cross(tangentAt(path, 'start'), along)) < 0.999) continue;
      return { wallId: otherId, face };
    }
  }
  return null;
}

/**
 * Konec celé stěny pro řetěz kót (fronta K7-5): jako `wallEndLimit`, a kde stěna v přímce pokračuje další stěnou,
 * její čelo ve spoji. Šikmý styk (pokos, šikmá stěna) čelo kolmé nemá = null.
 */
export function wallEndEdge(model: Model, wallId: Id, end: PathEnd, side: 'ref' | 'opp'): FaceRef | null {
  const limit = wallEndLimit(model, wallId, end, side);
  if (limit) return limit;
  const wall = getWall(model, wallId);
  const along = tangentAt(wall.path, end);
  const inLine = connectionsAtEnd(model, wallId, end).some((c) => {
    const { other } = sidesFor(c, wallId);
    if (other.at === 'ATPATH') return false;
    const next = getWall(model, other.wallId).path;
    return Math.abs(cross(tangentAt(next, other.at === 'ATSTART' ? 'start' : 'end'), along)) < 0.001;
  });
  const cap = tangentAt(capPath(wallGeometry(model, wall), end), 'start');
  return inLine && Math.abs(cross(cap, along)) > 0.999 ? { wallId, face: end } : null;
}
