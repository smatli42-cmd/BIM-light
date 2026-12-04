// Dotaz na kóty pro AI: druh, odkazy na stěny, skutečná hodnota, zámek a přepsaný text.
import { S } from '../commands/schema.ts';
import { dimensionProblem, measureDimension } from '../dimension/measure.ts';
import { defineQuery } from './types.ts';
import {
  ALL_OPENING_DIMS,
  dimensionOpening,
  openingDimBelow,
  openingDimOptions,
  type OpeningDimOptions,
} from '../dimension/opening-text.ts';
import type { Dimension } from '../dimension/types.ts';
import type { Model } from '../model/types.ts';

function openingFields(m: Model, d: Dimension, opts: OpeningDimOptions) {
  const o = dimensionOpening(m, d);
  return o ? { openingId: o.id, below: openingDimBelow(m, d, measureDimension(m, d), opts) } : {};
}

export const dimensionList = defineQuery<{ storeyId?: string; viewId?: string }, unknown>({
  name: 'dimension.list',
  label: 'Seznam kót',
  description:
    'Vrátí kóty (volitelně jen jednoho podlaží): id, druh (linear = vzdálenost rovnoběžných líců / čel, ' +
    'length = délka líce, angular = úhel), odkazy na stěny a líce, skutečnou hodnotu z modelu ' +
    '(mm nebo stupně, zaokrouhleno na 0,1), zámek a zamčenou hodnotu, přepsaný text a skupinu anotací. ' +
    'Kóta s odkazem na prvek, který v modelu není, má value null a problem = důvod (jde jen smazat). ' +
    'U kóty šířky okna / dveří openingId a below = text pod kótovací čarou (výška otvoru a v závorce ' +
    'parapet „1 980 (850)“, dveře nic – ČSN 01 3420) podle stylu pohledu viewId (bez něj všechny).',
  group: 'Kóta',
  params: S.object({ storeyId: S.id, viewId: S.id }, []),
  run(m, p) {
    const view = p.viewId ? m.views[p.viewId] : undefined;
    const opts = view ? openingDimOptions(m.display, view) : ALL_OPENING_DIMS;
    return Object.values(m.dimensions)
      .filter((d) => !p.storeyId || d.storeyId === p.storeyId)
      .map((d) => [d, dimensionProblem(m, d)] as const)
      .map(([d, problem]) => ({
        id: d.id,
        kind: d.kind,
        storeyId: d.storeyId,
        refs: d.kind === 'linear' ? d.refs : d.kind === 'length' ? [d.ref] : undefined,
        wallIds: d.kind === 'angular' ? d.wallIds : undefined,
        value: problem ? null : Math.round(measureDimension(m, d) * 10) / 10,
        ...(problem ? { problem } : {}),
        locked: d.locked,
        lockedValue: d.locked ? d.value : undefined,
        text: d.textOverride,
        annotationLayerId: d.annotationLayerId,
        ...(problem ? {} : openingFields(m, d, opts)),
      }));
  },
});
