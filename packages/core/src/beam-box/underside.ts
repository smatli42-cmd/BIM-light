// Spodní líc střechy s kaslíky (stěny pod ním a výška místnosti): pod kaslíkem jeho dno, u podhledu protaženého ke kaslíku
// spodek izolace nad ním. Kaslík příčku nepřeruší: ta pod ním skončí.
import type { Vec2 } from '../geometry/index.ts';
import { clipRect, difference } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { flatPlane, zAt, type RoofFace, type ZPlane } from '../wall-roof/underside.ts';
import { boxOutlines } from './outline.ts';
import { hasBoxes } from './plain.ts';
import { ccwRing } from './ring.ts';
import { solvedBoxes } from './solve.ts';
import { spanRing } from './strips.ts';

interface Flat {
  readonly ring: readonly Vec2[];
  readonly z: number;
  /** Dno kaslíku: platí jen tam, kde je pod střechou. */
  readonly lowers?: true;
}

/** Část obrysu, nad kterou je rovina líce výš než `z`. */
const above = (ring: readonly Vec2[], p: ZPlane, z: number): Vec2[] =>
  ring.flatMap((q, i) => {
    const r = ring[(i + 1) % ring.length] as Vec2;
    const [a, b] = [zAt(p, q) - z, zAt(p, r) - z];
    const t = a / (a - b);
    const cut = a > 0 !== b > 0 ? [{ x: q.x + (r.x - q.x) * t, y: q.y + (r.y - q.y) * t }] : [];
    return a > 0 ? [q, ...cut] : cut;
  });

function flatsUnder(m: Model, roofId: Id): Flat[] {
  const status = m.elements[roofId]?.status;
  return solvedBoxes(m)
    .filter((b) => b.box.variant.kind === 'main' && status && canJoinStatus(b.box.status, status))
    .flatMap((b) => [
      ...boxOutlines(b).map((r) => ({ ring: ccwRing(r), z: b.bottom, lowers: true as const })),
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
    const here = flats.flatMap((x) => {
      const ring = x.lowers ? above(x.ring, f, x.z) : x.ring;
      return ring.length > 2 ? [{ ring, z: x.z }] : [];
    });
    const under = here.flatMap((x) =>
      clipRect(own, x.ring).map((p): RoofFace => ({ ...f, ...flatPlane(x.z), polygon: p.outer })),
    );
    if (!under.length) return [f];
    const rest = difference(
      own,
      here.map((x) => x.ring),
    );
    return [...rest.map((p): RoofFace => ({ ...f, polygon: p.outer })), ...under];
  });
}
