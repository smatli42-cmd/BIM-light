// Dotaz pro AI: karta prvku – stejný souhrn, jaký rozhraní ukáže po podržení myši nad prvkem.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { elementInfo, type ElementInfo } from '../selection/element-info.ts';
import { defineQuery } from './types.ts';

export const elementInfoQuery = defineQuery<{ elementId: string }, ElementInfo>({
  name: 'element.info',
  label: 'Karta prvku',
  description:
    'Souhrn vlastností prvku (jako karta po podržení myši); u všech druhů podlaží, stav (status) a vrstva. ' +
    'Stěna: typ, délka, tloušťka, výška (mm), plocha boku a čistá plocha (m²), počet otvorů. Otvor: druh, ' +
    'šířka, výška, parapet, spodní hrana nad ±0. Okno / dveře (kind window): značka a název typu, otvor, ' +
    'parapet, rám, otevírání, L / P. Deska, střecha, místnost: typ, výšky, plochy. Trám (kind beam): role, ' +
    'průřez, délka osy, sklon, materiál. Elektro (kind electro): typ, značka, výška, skupina. Otvor v desce: plocha. ' +
    'Ostatní druhy (kind other – schodiště, zábradlí, krov, vikýř, skupina, kóty, značky, 2D kresba, řez): ' +
    'elementKind = druh, name = název druhu, podlaží nebo řez (sectionName), typ a vrstva.',
  group: 'Výběr',
  params: S.object({ elementId: S.id }, ['elementId']),
  run(m, p) {
    const info = elementInfo(m, p.elementId);
    if (!info) fail('not-found', `Prvek ${p.elementId} neexistuje.`);
    return info;
  },
});
