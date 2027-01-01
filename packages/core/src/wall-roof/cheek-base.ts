// Spodek boční zdi vikýře nad podhledem (nález ze skutečného projektu, bod 5): zeď na spodním líci střechy začíná nad jejím
// obložením (roof/cheek-strips.ts), nad rovným stropem podkroví i s vatou a nad čelem kaslíku. Bez toho se v tloušťce zdi
// prostupovala s deskami a zespodu byl vidět její spodek. Jen výpočet, uložené odsazení se nemění.
import { boxOutlines } from '../beam-box/outline.ts';
import { ccwRing } from '../beam-box/ring.ts';
import { solvedBoxes } from '../beam-box/solve.ts';
import { clipRect, difference, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { onLining } from '../roof/cheek-strips.ts';
import { ceilingLayers, joinedCeilings } from '../slab-roof/solids.ts';
import { builtModel } from '../wall/built-model.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { Wall } from '../wall/types.ts';
import { aboveLevel, openHoles } from './open-holes.ts';
import { basePlane, type Prism } from './prisms.ts';
import { flatPlane } from './underside.ts';

/** Vodorovná plocha, na které zeď stojí. */
interface Shelf {
  readonly polygon: PlanePolygon;
  readonly z: number;
}

const LEAST = 1;

/** Horní líce vrstev stropů napojených na střechu a čela kaslíků, ke kterým rovný strop dojde. */
function shelves(m: Model, roofId: Id, wall: Wall): Shelf[] {
  const near = (e: Pick<Wall, 'status' | 'variant'>) =>
    e.variant.kind === 'main' && canJoinStatus(e.status, wall.status);
  const slabs = joinedCeilings(m, roofId).filter((s) => s.storeyId === wall.storeyId && near(s));
  const boxes = slabs.length ? solvedBoxes(m).filter((b) => near(b.box)) : [];
  return [
    ...slabs.flatMap((s) =>
      ceilingLayers(m, s).flatMap((l) => l.bottom.map((polygon) => ({ polygon, z: l.z1 }))),
    ),
    ...boxes.flatMap((b) =>
      boxOutlines(b).flatMap((r, i) => {
        const tops = [b.spans[i]?.left, b.spans[i]?.right].flatMap((e) =>
          e?.join === 'flat' && e.face ? [e.top + b.thickness] : [],
        );
        return tops.length ? [{ polygon: { outer: ccwRing(r), holes: [] }, z: Math.max(...tops) }] : [];
      }),
    ),
  ];
}

const cache = new WeakMap<Model, Map<Id, Shelf[]>>();

function shelvesOf(given: Model, wall: Wall): readonly Shelf[] {
  if (!wall.roofBase || !onLining(given, wall)) return [];
  const model = builtModel(given);
  const byWall = cache.get(model) ?? new Map<Id, Shelf[]>();
  cache.set(model, byWall);
  const hit = byWall.get(wall.id) ?? shelves(given, wall.roofBase.roofId, wall);
  byWall.set(wall.id, hit);
  return hit;
}

/** Hranol, který nad plochou `s` začíná nejníž na ní. */
function raised(p: Prism, s: Shelf): Prism[] {
  const over = clipRect([s.polygon], p.polygon);
  const { a, b, c } = basePlane(p);
  // Kde je dosavadní spodek pod plochou.
  const low = aboveLevel(over, { a: -a, b: -b, c: s.z - c }, LEAST);
  if (!low.length) return [p];
  const made = (polys: readonly PlanePolygon[], more: object): Prism[] =>
    polys.flatMap(openHoles).map((q) => ({ ...p, ...more, polygon: q.outer }));
  const rest = difference(
    planePolygon(p.polygon),
    low.flatMap(openHoles).map((q) => q.outer),
  );
  return [...made(rest, {}), ...made(aboveLevel(low, p.top, s.z + LEAST), { base: flatPlane(s.z) })];
}

/** Hranoly boční zdi vikýře nad stropem a kaslíkem; jiná zeď beze změny. */
export const aboveCeilings = (m: Model, wall: Wall, prisms: readonly Prism[]): Prism[] =>
  shelvesOf(m, wall).reduce<Prism[]>((list, s) => list.flatMap((p) => raised(p, s)), [...prisms]);
