// Domovské podlaží střechy (připomínka uživatele 2026-11-29; Revit Base Level + Base Offset, Archicad Home
// Story). Výchozí (připomínka uživatele 2026-11-29, druhá; Revit Base Level): odsazení ref. čáry zůstane
// a střecha se přesune s podlažím; keepElevation = zůstane ve stejné absolutní výšce, odsazení se přepočte. Krov generátoru drží výšku kleštin
// (zadanou nad podlažím střechy) ve stejném smyslu; jeho trámy se přegenerují a patří novému podlaží.
// Stěny připojené ke střeše, ruční trámy pod střechou se přepočítají samy (vazby, ne souřadnice).
import { groupOf } from '../../group/members.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { keptFrame, keptFrontBase } from '../project/storey-keep.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ROOF_IDS, roofOf } from './shared.ts';

export interface RoofSetStoreyParams {
  roofIds: Id[];
  storeyId: Id;
  keepElevation?: boolean;
}

/** Krov a vikýře střechy ve stejné skutečné výšce (výšky nad podlažím se změní o rozdíl podlaží). */
function shiftHeights(m: Model, roofId: Id, delta: number): Model {
  if (!delta) return m;
  const map = <T extends { readonly roofId: Id }>(rec: Readonly<Record<Id, T>>, fn: (x: T) => T) =>
    Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, x.roofId === roofId ? fn(x) : x]));
  return {
    ...m,
    roofFrames: map(m.roofFrames, (f) => keptFrame(f, delta)),
    dormers: map(m.dormers, (x) =>
      x.settings.front === 'facade'
        ? { ...x, settings: { ...x.settings, frontBase: keptFrontBase(x.settings.frontBase - delta) } }
        : x,
    ),
  };
}

export const roofSetStorey = defineCommand<RoofSetStoreyParams>({
  name: 'roof.setStorey',
  label: 'Podlaží střechy',
  description:
    'Změní domovské podlaží střech (Revit Base Level, Archicad Home Story). Výchozí: refOffset (výška ' +
    'ref. čáry nad podlažím) zůstane a střecha se přesune s novým podlažím; keepElevation true = střecha ' +
    'zůstane ve stejné absolutní výšce a přepočte se refOffset. Krov generátoru, stěny připojené ke střeše ' +
    'a trámy pod střechou jdou se střechou. Střechu ve skupině nejde přesunout samotnou.',
  group: 'Střecha',
  params: S.object(
    {
      roofIds: ROOF_IDS,
      storeyId: S.id,
      keepElevation: {
        type: 'boolean',
        description: 'true = stejná absolutní výška (výchozí false = posun s podlažím)',
      },
    },
    ['roofIds', 'storeyId'],
  ),
  run(model, p) {
    const target = model.storeys[p.storeyId] ?? fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const keep = p.keepElevation ?? false;
    let m = model;
    for (const id of p.roofIds) {
      const r = roofOf(model, id);
      if (groupOf(model, id))
        fail('invalid', 'Střecha je ve skupině – podlaží změň u celé skupiny nebo ji ze skupiny vyjmi');
      if (r.storeyId === p.storeyId) continue;
      const d = keep ? target.elevation - (model.storeys[r.storeyId]?.elevation ?? 0) : 0;
      m = putElements(m, [{ ...r, storeyId: p.storeyId, refOffset: r.refOffset - d }]);
      m = shiftHeights(m, id, d);
    }
    return { model: m };
  },
});
