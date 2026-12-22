// Vlastní typ popisky a volba odkazové čáry u oken a dveří (docs/navrh-editor-popisek.md, P3): leží u výplně
// otvoru, protože popisku kreslí otvor sám. Dveře mají místa dvě, každé s vlastním typem.
import type { Id } from '../../ids/index.ts';
import { labelTypesOf } from '../../label/registry.ts';
import { LABEL_SPOTS, spotTarget, type LabelTarget, type OpeningSpot } from '../../label/types.ts';
import type { Model } from '../../model/types.ts';
import { putOpenings } from '../../model/update.ts';
import type { Opening } from '../../opening/types.ts';
import { fillKind } from '../../window/tags.ts';
import type { OpeningFill } from '../../window/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';

/** Místo popisky v parametrech příkazů: značka před lícem, nebo v ose dveří. */
export type PlaceParam = 'tag' | 'axis';
export const PLACE = S.enumOf(
  ['axis', 'tag'],
  'jen dveře: axis = v ose dveří (šířka / výška, výchozí), tag = kolečko s označením před lícem',
);

/** Místo podle druhu prvku a parametru `place`; bez něj hlavní místo druhu. */
export function spotOf(target: LabelTarget, place: PlaceParam | undefined) {
  if (!place) return LABEL_SPOTS[target][0];
  if (target === 'door') return place === 'axis' ? 'door.label' : 'door.tag';
  return place === 'tag' ? LABEL_SPOTS[target][0] : fail('invalid-params', 'V ose mají popisku jen dveře');
}

function withOwn(fill: OpeningFill, spot: OpeningSpot, typeId: Id | null): OpeningFill {
  const { labelTypes: old = {}, ...rest } = fill;
  const { [spot]: _old, ...others } = old;
  const next = typeId ? { ...others, [spot]: typeId } : others;
  return Object.keys(next).length ? { ...rest, labelTypes: next } : rest;
}

const change = (m: Model, ops: readonly Opening[], edit: (f: OpeningFill) => OpeningFill): Model =>
  putOpenings(
    m,
    ops.map((o) => (o.fill ? { ...o, fill: edit(o.fill) } : o)),
  );

/** Okna a dveře z `ids`; id, které otvorem není, vynechá, otvor bez výplně odmítne. */
export function labeledOpenings(m: Model, ids: readonly Id[]): Opening[] {
  return ids.flatMap((id) => {
    const o = m.openings[id];
    if (!o) return [];
    return fillKind(m, o) ? [o] : fail('invalid', `Otvor ${id} nemá okno ani dveře, popisku nemá`);
  });
}

/** Dá oknům a dveřím vlastní typ na místě `place`; null = výchozí typ projektu. */
export function setOpeningType(
  m: Model,
  ops: readonly Opening[],
  place: PlaceParam | undefined,
  typeId: Id | null,
): Model {
  const type = typeId ? labelTypesOf(m.display)[typeId] : undefined;
  return ops.reduce((x, o) => {
    const spot = spotOf(fillKind(m, o) as LabelTarget, place) as OpeningSpot;
    if (type && type.target !== spotTarget(spot))
      fail('invalid', `Typ popisky „${type.name}“ je pro jiný druh prvku`);
    return change(x, [o], (f) => withOwn(f, spot, typeId));
  }, m);
}

/** Odkazová čára kolečka jen u těchto oken a dveří; null = podle typu. */
export const setOpeningLeader = (m: Model, ops: readonly Opening[], leader: 'auto' | 'off' | null): Model =>
  change(m, ops, ({ tagLeader: _old, ...f }) => (leader ? { ...f, tagLeader: leader === 'auto' } : f));

/** Popisky oken a dveří s vlastním typem `from` dostanou `to(místo)`; null = výchozí typ. */
export function retypeOpenings(m: Model, from: Id, to: (spot: OpeningSpot) => Id | null): Model {
  let out = m;
  for (const o of Object.values(m.openings))
    for (const [spot, id] of Object.entries(o.fill?.labelTypes ?? {}) as [OpeningSpot, Id][])
      if (id === from) out = change(out, [out.openings[o.id] as Opening], (f) => withOwn(f, spot, to(spot)));
  return out;
}

/** Otvory `ids` bez typů popisek, které projekt nezná (vložení z jiného projektu) = podle výchozího typu. */
export function withKnownOpeningTypes(m: Model, ids: ReadonlySet<Id>): Model {
  const types = labelTypesOf(m.display);
  const lost = new Set(
    Object.values(m.openings).flatMap((o) =>
      ids.has(o.id) ? Object.values(o.fill?.labelTypes ?? {}).filter((id) => !types[id]) : [],
    ),
  );
  return [...lost].reduce((x, id) => retypeOpenings(x, id, () => null), m);
}
