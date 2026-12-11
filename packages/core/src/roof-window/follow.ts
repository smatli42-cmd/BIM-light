// Navázaný přepočet střešních oken po každém příkazu (základ 4: geometrie k hostiteli): změní-li se střecha,
// její typ a skladba, typ okna, podlaží nebo okno samo, dorovná se poloha podle ukotvení (výška spodní hrany
// / poloha ve střeše), rozměr podle typu a odvozený půdorysný obrys; posunutý obrys = přesun okna (moved.ts).
import type { Model } from '../model/types.ts';
import { putSlabOpenings } from '../model/update.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { findRoof } from '../roof/queries.ts';
import { settleRoofOpening } from './place.ts';
import { movedRoofOpening } from './moved.ts';
import { rehostRoofPlace } from './rehost.ts';

const SHARED = ['windowTypes', 'roofTypes', 'compositions', 'storeys'] as const;

function changed(before: Model, after: Model, o: SlabOpening): boolean {
  if (SHARED.some((k) => before[k] !== after[k])) return true;
  const roofId = o.hostIds[0] ?? '';
  return before.elements[roofId] !== after.elements[roofId] || before.slabOpenings[o.id] !== o;
}

const same = (a: SlabOpening, b: SlabOpening) =>
  JSON.stringify([a.roofPlace, a.outline]) === JSON.stringify([b.roofPlace, b.outline]);

/** Okno s rovinou dorovnanou na přečíslovaný obrys střechy (jen když se střecha změnila). */
function rehosted(before: Model, after: Model, o: SlabOpening): SlabOpening {
  const id = o.hostIds[0] ?? '';
  const old = findRoof(before, id);
  const next = findRoof(after, id);
  if (!o.roofPlace || !old || !next || old === next) return o;
  const roofPlace = rehostRoofPlace(old, next, o.roofPlace);
  return roofPlace === o.roofPlace ? o : { ...o, roofPlace };
}

export function followRoofWindows(before: Model, after: Model): Model {
  const next = Object.values(after.slabOpenings)
    .filter((o) => o.roofPlace && changed(before, after, o))
    .map(
      (o) =>
        [o, settleRoofOpening(after, movedRoofOpening(before, after, rehosted(before, after, o)))] as const,
    )
    .filter(([a, b]) => !same(a, b))
    .map(([, b]) => b);
  return next.length ? putSlabOpenings(after, next) : after;
}
