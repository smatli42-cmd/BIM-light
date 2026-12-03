// Co všechno patří podlaží nebo na ně odkazuje (revize 06-1): jedna funkce pro „je podlaží prázdné?“
// a úklid odkazů po jeho smazání. Dřív se počítaly jen stěny, prvky, místnosti, elektro, kóty a 2D kresba –
// schodiště, zábradlí, otvor v desce, výšková kóta půdorysu nebo skupina po smazání podlaží osiřely.
import type { Id } from '../ids/index.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { HeightBinding } from './height.ts';
import { storeyStack } from './storeys.ts';
import type { Model } from './types.ts';
import { omitIds } from './update.ts';

export interface StoreyUse {
  /** Prvky stavby na podlaží nebo jím procházející (stěny, desky, schodiště, zábradlí, otvory, skupiny…). */
  readonly elements: number;
  /** Anotace podlaží: kóty, výškové kóty půdorysu, značky a 2D kresba. */
  readonly dimensions: number;
}

const on = (rec: Readonly<Record<Id, { readonly storeyId: Id }>>, storeyId: Id): number =>
  Object.values(rec).filter((x) => x.storeyId === storeyId).length;

/** Spodek na podlaží, nebo vršek „podlaží + N“ sahá zespodu až k němu (stěna přes více podlaží). */
function reaches(model: Model, h: HeightBinding, storeyId: Id): boolean {
  if (h.baseStoreyId === storeyId) return true;
  if (h.top.kind !== 'storey') return false;
  const { stack, index } = storeyStack(model, storeyId);
  const base = stack.findIndex((s) => s.id === h.baseStoreyId);
  return base >= 0 && base < index && base + h.top.storeys >= index;
}

/** Počet prvků a anotací, které na podlaží leží nebo jsou k němu vázané výškou. */
export function storeyUse(model: Model, storeyId: Id): StoreyUse {
  const tall = [
    ...Object.values(model.elements).flatMap((e) => (e.category === 'wall' ? [e] : [])),
    ...Object.values(model.stairs),
  ];
  const elements =
    tall.filter((x) => x.storeyId === storeyId || reaches(model, x.height, storeyId)).length +
    Object.values(model.elements).filter((e) => e.category !== 'wall' && e.storeyId === storeyId).length +
    on(model.openings, storeyId) +
    on(model.slabOpenings, storeyId) +
    on(model.rooms, storeyId) +
    on(model.electroElements, storeyId) +
    on(model.railings, storeyId) +
    on(model.groups, storeyId);
  const dimensions =
    on(model.dimensions, storeyId) +
    on(model.planLevelDims, storeyId) +
    on(model.wallTags, storeyId) +
    Object.values(model.drafts).filter((d) => d.owner.kind === 'storey' && d.owner.storeyId === storeyId)
      .length;
  return { elements, dimensions };
}

const toStorey = (ref: LevelRef, storeyId: Id): boolean => ref.kind === 'storey' && ref.storeyId === storeyId;

/**
 * Model bez odkazů na (mazané) podlaží: 3D pohledy a výkazy ho vypustí ze svého výběru podlaží (3D pohled jen
 * s ním ukáže zase všechna), výškové kóty (v řezu i půdorysu) a kóty v řezech na jeho úroveň zaniknou – jako kóty smazaného prvku.
 */
export function withoutStoreyRefs(model: Model, storeyId: Id): Model {
  const views3d = Object.fromEntries(
    Object.entries(model.views3d).map(([id, v]) => {
      if (!v.storeyIds?.includes(storeyId)) return [id, v];
      const storeyIds = v.storeyIds.filter((s) => s !== storeyId);
      return [id, { ...v, storeyIds: storeyIds.length ? storeyIds : null }];
    }),
  );
  const schedules = Object.fromEntries(
    Object.entries(model.schedules).map(([id, s]) => {
      if (!s.filter.storeyIds.includes(storeyId)) return [id, s];
      const storeyIds = s.filter.storeyIds.filter((x) => x !== storeyId);
      return [id, { ...s, filter: { ...s.filter, storeyIds } }];
    }),
  );
  const gone = <T extends { readonly id: Id }>(rec: Readonly<Record<Id, T>>, hit: (d: T) => boolean) =>
    omitIds(
      rec,
      Object.values(rec)
        .filter(hit)
        .map((d) => d.id),
    );
  return {
    ...model,
    views3d,
    schedules,
    levelDims: gone(model.levelDims, (d) => toStorey(d.ref, storeyId)),
    planLevelDims: gone(model.planLevelDims, (d) => toStorey(d.ref, storeyId)),
    sectionDims: gone(
      model.sectionDims,
      (d) =>
        (d.a.kind !== 'side' && toStorey(d.a, storeyId)) || (d.b.kind !== 'side' && toStorey(d.b, storeyId)),
    ),
  };
}
