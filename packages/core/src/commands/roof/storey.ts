// Domovské podlaží střechy (připomínka uživatele 2026-11-29; Revit Base Level + Base Offset, Archicad Home
// Story). Výchozí jako Archicad: střecha zůstane ve stejné absolutní výšce, odsazení ref. čáry se přepočte;
// keepElevation false = odsazení zůstane a střecha se posune s podlažím. Krov generátoru drží výšku kleštin
// (zadanou nad podlažím střechy) ve stejném smyslu; jeho trámy se přegenerují a patří novému podlaží.
// Stěny připojené ke střeše, ruční trámy pod střechou se přepočítají samy (vazby, ne souřadnice).
import { groupOf } from '../../group/members.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ROOF_IDS, roofOf } from './shared.ts';

export interface RoofSetStoreyParams {
  roofIds: Id[];
  storeyId: Id;
  keepElevation?: boolean;
}

/** Krov střechy: výška kleštin nad podlažím se posune o rozdíl podlaží (stejná absolutní výška). */
function shiftFrames(m: Model, roofId: Id, delta: number): Model {
  if (!delta || !m.roofFrames) return m;
  const frames = Object.fromEntries(
    Object.entries(m.roofFrames).map(([id, f]) => [
      id,
      f.roofId === roofId
        ? { ...f, settings: { ...f.settings, collarHeight: f.settings.collarHeight - delta } }
        : f,
    ]),
  );
  return { ...m, roofFrames: frames };
}

export const roofSetStorey = defineCommand<RoofSetStoreyParams>({
  name: 'roof.setStorey',
  label: 'Podlaží střechy',
  description:
    'Změní domovské podlaží střech (Revit Base Level, Archicad Home Story). keepElevation (výchozí true) = ' +
    'střecha zůstane ve stejné absolutní výšce a přepočte se refOffset (výška ref. čáry nad novým podlažím); ' +
    'false = refOffset zůstane a střecha se posune s podlažím. Krov generátoru, stěny připojené ke střeše ' +
    'a trámy pod střechou jdou se střechou. Střechu ve skupině nejde přesunout samotnou.',
  group: 'Střecha',
  params: S.object(
    {
      roofIds: ROOF_IDS,
      storeyId: S.id,
      keepElevation: { type: 'boolean', description: 'true = stejná absolutní výška (výchozí)' },
    },
    ['roofIds', 'storeyId'],
  ),
  run(model, p) {
    const target = model.storeys[p.storeyId] ?? fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const keep = p.keepElevation ?? true;
    let m = model;
    for (const id of p.roofIds) {
      const r = roofOf(model, id);
      if (groupOf(model, id))
        fail('invalid', 'Střecha je ve skupině – podlaží změň u celé skupiny nebo ji ze skupiny vyjmi');
      if (r.storeyId === p.storeyId) continue;
      const d = keep ? target.elevation - (model.storeys[r.storeyId]?.elevation ?? 0) : 0;
      m = putElements(m, [{ ...r, storeyId: p.storeyId, refOffset: r.refOffset - d }]);
      m = shiftFrames(m, id, d);
    }
    return { model: m };
  },
});
