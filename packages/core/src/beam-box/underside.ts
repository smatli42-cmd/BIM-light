// Spodní líc střechy s kaslíky (výška místnosti): pod kaslíkem jeho dno, u podhledu protaženého ke kaslíku spodek izolace
// nad ním. Stěna má pro kaslík otvor jen v jeho průřezu a nad ním pokračuje (nález z praxe 31. 12. 2026).
import type { Vec2 } from '../geometry/index.ts';
import { clipRect, difference } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { openHoles } from '../wall-roof/open-holes.ts';
import type { WallGap } from '../wall-roof/stop-columns.ts';
import { flatPlane, zAt, type RoofFace, type ZPlane } from '../wall-roof/underside.ts';
import { boxOutlines } from './outline.ts';
import { hasBoxes } from './plain.ts';
import { ccwRing } from './ring.ts';
import type { BoxSide } from './sides.ts';
import { solvedBoxes, type BoxSolved, type BoxSpan } from './solve.ts';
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

function boxesUnder(m: Model, roofId: Id): BoxSolved[] {
  const status = m.elements[roofId]?.status;
  return solvedBoxes(m).filter(
    (b) => b.box.variant.kind === 'main' && status && canJoinStatus(b.box.status, status),
  );
}

/** Otvory pro kaslíky ve stěně pod střechou s líci `faces`: od dna po podhled, ke kterému dojdou čela. */
export function boxGaps(m: Model, roofId: Id, faces: readonly RoofFace[]): WallGap[] {
  if (!hasBoxes(m)) return [];
  return boxesUnder(m, roofId).flatMap((b) =>
    boxOutlines(b).flatMap((r, i) => {
      const p = b.spans[i] as BoxSpan;
      const over = Math.max(p.left.top, p.right.top, b.bottom + b.thickness);
      return faces.flatMap((f) => {
        const ring = above(ccwRing(r), f, b.bottom);
        if (ring.length < 3) return [];
        return clipRect([{ outer: f.polygon, holes: [] }], ring).map((q): WallGap => ({
          polygon: q.outer,
          z: b.bottom,
          over,
        }));
      });
    }),
  );
}

/**
 * Patří protažený podhled pod tuhle střechu? Jen pod tu, jejíž šikminu nahradil: zeď připojená ke střeše vikýře vedle ní
 * jde dál až k vikýři. Nad podhledem na roštu je dutina, takže pod ním zeď nekončí, jen místnost.
 */
const stretchedUnder = (e: BoxSide, roofId: Id, whole: boolean): boolean =>
  e.under?.of === 'roof' ? e.under.id === roofId : whole;

/** Rovné části líce: `whole` = i dna kaslíků, jinak jen protažené podhledy. */
function flatsUnder(m: Model, roofId: Id, whole: boolean): Flat[] {
  return boxesUnder(m, roofId).flatMap((b) => [
    ...(whole ? boxOutlines(b) : []).map((r) => ({ ring: ccwRing(r), z: b.bottom, lowers: true as const })),
    ...b.spans.flatMap((p) =>
      [p.left, p.right].flatMap((e) =>
        e.from === null || !e.face || !stretchedUnder(e, roofId, whole)
          ? []
          : [{ ring: spanRing(b, p, e.from, e.x), z: e.top + b.thickness }],
      ),
    ),
  ]);
}

/** Líce střechy upravené kaslíky (`whole` = i jejich dny); bez nich beze změny. */
export function boxedUnderside(m: Model, roofId: Id, faces: RoofFace[], whole: boolean): RoofFace[] {
  const flats = hasBoxes(m) ? flatsUnder(m, roofId, whole) : [];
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
    return [...rest.flatMap(openHoles).map((p): RoofFace => ({ ...f, polygon: p.outer })), ...under];
  });
}
