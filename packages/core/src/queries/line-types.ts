// Dotaz pro AI: knihovna typů čar (katalog-typu-car, ISO 128-20). Vzor v mm na papíře, stejný v každém měřítku.
import { S } from '../commands/schema.ts';
import { LINE_TYPE_LIBRARY, LINE_TYPES } from '../line-type/library.ts';
import { LINE_USE } from '../line-type/uses.ts';
import { defineQuery } from './types.ts';

export const lineTypeList = defineQuery<Record<string, never>, unknown>({
  name: 'lineType.list',
  label: 'Typy čar',
  description:
    'Knihovna typů čar: id (pro lineType u 2D kresby a pravidel grafiky), name, iso (číslo typu ISO 128-20), ' +
    'pattern (čárka, mezera… v mm na papíře, stejné v každém měřítku; [] = plná), use (použití podle ČSN 01 ' +
    '3420) a usedFor (role v generátorech: above, hidden, axis, sectionPlane, boundary).',
  group: 'Zobrazení',
  params: S.object({}, []),
  run: () =>
    LINE_TYPES.map((id) => ({
      ...LINE_TYPE_LIBRARY[id],
      usedFor: Object.entries(LINE_USE)
        .filter(([, t]) => t === id)
        .map(([role]) => role),
    })),
});
