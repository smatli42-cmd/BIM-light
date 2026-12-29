// Co všechno patří podlaží nebo na ně odkazuje (revize 06-1): jedna funkce pro „je podlaží prázdné?“
// a úklid odkazů po jeho smazání. Dřív se počítaly jen stěny, prvky, místnosti, elektro, kóty a 2D kresba –
// schodiště, zábradlí, otvor v desce, výšková kóta půdorysu nebo skupina po smazání podlaží osiřely.
import type { Id } from '../ids/index.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { HeightBinding } from './height.ts';
import { storeyStack } from './storeys.ts';
import type { Model } from './types.ts';
import { omitIds } from './update.ts';
import { ELEMENT_KINDS, rulesFor } from '../rules/cross-rules.ts';
import type { ElementKind } from '../rules/kind-types.ts';
import { itemsOfKind, itemStorey, storeyItems, type ModelItem } from '../rules/items.ts';

export interface StoreyUse {
  /** Prvky stavby na podlaží nebo jím procházející (stěny, desky, schodiště, zábradlí, otvory, skupiny…). */
  readonly elements: number;
  /** Anotace podlaží: kóty, výškové kóty půdorysu, značky a 2D kresba. */
  readonly dimensions: number;
}

/** Spodek na podlaží, nebo vršek „podlaží + N“ sahá zespodu až k němu (stěna přes více podlaží). */
function reaches(model: Model, h: HeightBinding, storeyId: Id): boolean {
  if (h.baseStoreyId === storeyId) return true;
  if (h.top.kind !== 'storey') return false;
  const { stack, index } = storeyStack(model, storeyId);
  const base = stack.findIndex((s) => s.id === h.baseStoreyId);
  return base >= 0 && base < index && base + h.top.storeys >= index;
}

/** Prvky s vazbou výšky (stěna, schodiště), které na podlaží neleží, ale sahají k němu zespodu. */
export function reachingItems(model: Model, storeyId: Id): number {
  return ELEMENT_KINDS.filter((k) => rulesFor(k).heightBound)
    .flatMap((k) => itemsOfKind(model, k) as ModelItem[])
    .filter((it) => {
      const h = (it.record as { height: HeightBinding }).height;
      return itemStorey(model, it) !== storeyId && reaches(model, h, storeyId);
    }).length;
}

/**
 * Počet prvků a anotací, které na podlaží leží nebo jsou k němu vázané výškou. „Co patří podlaží“ říká
 * registr druhů (`storeyItems`) – stejný seznam bere kopie podlaží (revize 06-5).
 */
export function storeyUse(model: Model, storeyId: Id): StoreyUse {
  const items = storeyItems(model, storeyId);
  const dimensions = items.filter((it) => rulesFor(it.kind).annotation).length;
  return { elements: items.length - dimensions + reachingItems(model, storeyId), dimensions };
}

/** Druhy, které se měří od podlahy: podlaží s nimi má úroveň skutečnou. */
const ON_FLOOR: readonly ElementKind[] = ['room', 'cabinet', 'item', 'worktop', 'electro'];

/**
 * Proč nejde opravit úroveň podlaží se zachováním konstrukcí (`storey.update` s `keepElements`), nebo null:
 * místnosti a vybavení stojí na podlaze, obsah propojené skupiny by se změnil i na jiných podlažích.
 */
export function storeyFixProblem(model: Model, storeyId: Id): string | null {
  const name = model.storeys[storeyId]?.name ?? '';
  if (storeyItems(model, storeyId).some((it) => ON_FLOOR.includes(it.kind)))
    return `Na podlaží ${name} jsou místnosti nebo vybavení, jeho úroveň je skutečná; přesuň trám na jiné podlaží`;
  const linked = Object.values(model.groups).some(
    (g) =>
      g.storeyId === storeyId &&
      Object.values(model.groups).some((x) => x.id !== g.id && x.typeId === g.typeId),
  );
  return linked ? `Na podlaží ${name} je propojená skupina; nejdřív ji osamostatni` : null;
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
