// Spodní líc střechy s kaslíky (stěny pod ním a výška místnosti): pod kaslíkem jeho dno, u podhledu protaženého ke kaslíku
// spodek izolace nad ním. Kaslík příčku nepřeruší: ta pod ním skončí.
import type { Vec2 } from '../geometry/index.ts';
import { clipRect, difference } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { flatPlane, type RoofFace } from '../wall-roof/underside.ts';
import { boxOutlines } from './outline.ts';
import { hasBoxes } from './plain.ts';
import { ccwRing } from './ring.ts';
import { solvedBoxes } from './solve.ts';
import { spanRing } from './strips.ts';

interface Flat {
  readonly ring: readonly Vec2[];
  readonly z: number;
}

function flatsUnder(m: Model, roofId: Id): Flat[] {
  const status = m.elements[roofId]?.status;
  return solvedBoxes(m)
    .filter((b) => b.box.variant.kind === 'main' && status && canJoinStatus(b.box.status, status))
    .flatMap((b) => [
      ...boxOutlines(b).map((r) => ({ ring: ccwRing(r), z: b.bottom })),
      ...b.spans.flatMap((p) =>
        [p.left, p.right].flatMap((e) =>
          e.from === null || !e.face ? [] : [{ ring: spanRing(b, p, e.from, e.x), z: e.top + b.thickness }],
        ),
      ),
    ]);
}

/** Líce střechy upravené kaslíky; bez nich beze změny. */
export function boxedUnderside(m: Model, roofId: Id, faces: RoofFace[]): RoofFace[] {
  const flats = hasBoxes(m) ? flatsUnder(m, roofId) : [];
  if (!flats.length) return faces;
  return faces.flatMap((f) => {
    const own = [{ outer: f.polygon, holes: [] }];
    const under = flats.flatMap((x) =>
      clipRect(own, x.ring).map((p): RoofFace => ({ ...f, ...flatPlane(x.z), polygon: p.outer })),
    );
    if (!under.length) return [f];
    const rest = difference(
      own,
      flats.map((x) => x.ring),
    );
    return [...rest.map((p): RoofFace => ({ ...f, polygon: p.outer })), ...under];
  });
}
