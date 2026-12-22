// Otvory v podlaze a ve stropu místnosti (fronta-nalezu-2 DP-3): schodiště, šachta, prostup. Kde v desce pod
// místností je otvor, tam podlaha není – nekreslí se povrch podlahy ani se nezapočítá výměra. Schodiště se tak
// ve výměře objeví jen jednou, dolním průmětem v nižším podlaží (NV 366/2013 Sb. § 3 odst. 2: k ploše místností
// mezonetu se přičte „plocha pouze dolního průmětu schodiště“). Stejně podhled nad nižším podlažím.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { MAX_BUILDUP } from '../wall-height/base-slab.ts';
import { boundingStatuses } from './bounding.ts';
import type { Room } from './types.ts';

/** Nejmenší vzdálenost stropu od podlahy (mm): níž je to deska ve skladbě podlahy nebo podium. */
const MIN_CEILING = 1000;
/** Dutina mezi podhledem místnosti a deskou, ve které otvor pokračuje (mm). */
const CEILING_VOID = 700;

interface Hole {
  readonly o: SlabOpening;
  readonly buildingId: Id | undefined;
  readonly levels: readonly { readonly top: number; readonly bottom: number }[];
}

/** Svislé otvory v deskách s výškami hostitelů (jednou pro model). */
const slabHoles = modelMemo(
  () => '',
  (model): readonly Hole[] => {
    const all = Object.values(model.slabOpenings).filter((o) => !o.roofPlace && o.variant.kind === 'main');
    if (!all.length) return [];
    const slabs = new Map(allSlabs(model).map((s) => [s.id, s]));
    return all.flatMap((o) => {
      const hosts = o.hostIds.flatMap((id) => slabs.get(id) ?? []);
      if (!hosts.length) return [];
      const buildingId = model.storeys[o.storeyId]?.buildingId;
      return [{ o, buildingId, levels: hosts.map((s) => slabLevels(model, s)) }];
    });
  },
);

function holesOf(model: Model, room: Room, hit: (l: { top: number; bottom: number }) => boolean): Vec2[][] {
  const statuses = boundingStatuses(room.status);
  const buildingId = model.storeys[room.storeyId]?.buildingId;
  return slabHoles(model)
    .filter((h) => h.buildingId === buildingId && statuses.includes(h.o.status) && h.levels.some(hit))
    .map((h) => [...h.o.outline]);
}

/** Obrysy otvorů v desce, na které místnost stojí (nosná deska pod skladbou podlahy i podlaha sama). */
export const floorHoles = (model: Model, room: Room, floorZ: number): Vec2[][] =>
  holesOf(model, room, (l) => l.top <= floorZ + 1 && l.top >= floorZ - MAX_BUILDUP);

/** Obrysy otvorů ve stropu nad místností (`ceilingZ` = výška jejího podhledu). */
export const ceilingHoles = (model: Model, room: Room, floorZ: number, ceilingZ: number): Vec2[][] =>
  holesOf(model, room, (l) => l.bottom > floorZ + MIN_CEILING && l.bottom <= ceilingZ + CEILING_VOID);
