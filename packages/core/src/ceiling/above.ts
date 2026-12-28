// Skutečná konstrukce nad podhledem: spodní líc střech (i střechy vikýře, vázaného i odpojeného) a stropních desek.
// Odsud je mez výšky podhledu, délka závěsů a hlášení, kde je konstrukce níž. Vršek místnosti podle podlaží je jen
// podklad pro výšku zadanou pod stropem a platí tam, kde nad místem nic není.
import { difference, intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boundingStatuses } from '../room/bounding.ts';
import { lowestPart, type PlanFace } from '../wall-roof/lowest.ts';
import { aboveLevel } from '../wall-roof/prisms.ts';
import { roomRoofFaces } from '../wall-roof/room-faces.ts';
import { flatPlane, zAt } from '../wall-roof/underside.ts';
import { insidePolys } from './segments.ts';
import { slabsOver, type Below } from './structure.ts';

export interface AboveFace extends PlanFace {
  readonly id: Id;
  readonly kind: 'roof' | 'slab';
  /** Vršek desky (mm nad ±0,000); střecha ho nemá. */
  readonly top?: number;
}

/** Nejmenší plocha, která se počítá (mm²). */
const LEAST = 1e4;
/** Deska, nad kterou k podhledu zbývá aspoň tolik, je patro v místnosti (galerie), ne strop nad podhledem (mm). */
const LOFT = 1800;

/** Střechy budovy, které k podhledu patří stavem (bouraná nad novým podhledem není). */
function roofsOver(m: Model, of: Below): AboveFace[] {
  const statuses = boundingStatuses(of.status);
  return roomRoofFaces(m, of.storeyId).flatMap((f) => {
    const roof = m.elements[f.roofId];
    return roof && statuses.includes(roof.status) ? [{ ...f, id: f.roofId, kind: 'roof' as const }] : [];
  });
}

const cache = new WeakMap<readonly PlanePolygon[], { model: Model; faces: readonly AboveFace[] }>();

/** Spodní líce všeho, co je nad plochami `polys` a nad podlahou `floor`. */
export function facesOver(
  m: Model,
  of: Below,
  polys: readonly PlanePolygon[],
  floor: number,
): readonly AboveFace[] {
  if (!polys.length) return [];
  const known = cache.get(polys);
  if (known?.model === m) return known.faces;
  // Střecha nižšího přístavku celá pod podlahou nad místností není.
  const roofs = roofsOver(m, of).filter(
    (f) => polygonsArea(aboveLevel(intersectPolys(polys, f.region), f, floor)) > 1,
  );
  const slabs = slabsOver(m, of, polys, floor).map(({ slab, bottom, top }): AboveFace => ({
    ...flatPlane(bottom),
    ...{ id: slab.id, kind: 'slab', top, region: [{ outer: slab.outline, holes: slab.holes ?? [] }] },
  }));
  const faces = [...roofs, ...slabs];
  cache.set(polys, { model: m, faces });
  return faces;
}

/** Nejvyšší místo spodního líce konstrukce nad plochami (v každém bodě platí nejnižší líc); null = nic nad nimi není. */
export function highestOver(
  m: Model,
  of: Below,
  polys: readonly PlanePolygon[],
  floor: number,
): number | null {
  const faces = facesOver(m, of, polys, floor);
  const tops = faces.flatMap((f, i) =>
    lowestPart(polys, faces, i)
      .filter((p) => polygonsArea([p]) > LEAST)
      .flatMap((p) => p.outer.map((q) => zAt(f, q))),
  );
  return tops.length ? Math.max(...tops) : null;
}

const blocks = (f: AboveFace, z: number): boolean => f.top === undefined || f.top > z - LOFT;

/** Spodní líc konstrukce v bodě nad podhledem ve výšce `z`; null = nic nad bodem není. */
export function levelOver(faces: readonly AboveFace[], p: Vec2, z: number): number | null {
  const here = faces.filter((f) => blocks(f, z) && insidePolys(p, f.region)).map((f) => zAt(f, p));
  return here.length ? Math.min(...here) : null;
}

export interface LowPart {
  readonly face: AboveFace;
  readonly polygons: readonly PlanePolygon[];
}

/** Části ploch, nad kterými je konstrukce níž než `z`. */
export function lowParts(
  faces: readonly AboveFace[],
  polys: readonly PlanePolygon[],
  z: number,
): readonly LowPart[] {
  let left = polys;
  return faces.flatMap((face) => {
    if (!left.length || !blocks(face, z) || (face.kind === 'slab' && face.c >= z)) return [];
    const under = intersectPolys(left, face.region);
    if (!under.length) return [];
    const free = aboveLevel(under, face, z);
    const polygons = free.length
      ? difference(
          under,
          free.map((p) => p.outer),
        )
      : under;
    if (!polygons.length) return [];
    left = difference(
      left,
      polygons.map((p) => p.outer),
    );
    return [{ face, polygons }];
  });
}

/** Část ploch, nad kterou se podhled ve výšce `z` vejde. */
export const openAt = (
  faces: readonly AboveFace[],
  polys: readonly PlanePolygon[],
  z: number,
): PlanePolygon[] =>
  lowParts(faces, polys, z).reduce<PlanePolygon[]>(
    (left, low) =>
      difference(
        left,
        low.polygons.map((p) => p.outer),
      ),
    [...polys],
  );
