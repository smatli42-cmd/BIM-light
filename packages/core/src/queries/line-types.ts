// Dotaz pro AI: knihovna typů čar (katalog-typu-car, ISO 128-20). Vzor v mm na papíře, stejný v každém měřítku.
import { S } from '../commands/schema.ts';
import { LINE_TYPE_LIBRARY, LINE_TYPES } from '../line-type/library.ts';
import { defineQuery } from './types.ts';

export const lineTypeList = defineQuery<Record<string, never>, unknown>({
  name: 'lineType.list',
  label: 'Typy čar',
  description:
    'Knihovna typů čar: id (pro lineType u 2D kresby a pravidel grafiky), name, iso (číslo typu ISO 128-20), ' +
    'pattern (čárka, mezera… v mm na papíře, stejné v každém měřítku; [] = plná), use (použití podle ČSN 01 ' +
    '3420) a usedFor (významy čar projektu, které typ používají: above, hidden, axis, sectionPlane, ' +
    'boundary; nastavení display.setLineMeanings).',
  group: 'Zobrazení',
  params: S.object({}, []),
  run: (m) =>
    LINE_TYPES.map((id) => ({
      ...LINE_TYPE_LIBRARY[id],
      usedFor: Object.entries(m.display.lineMeanings)
        .filter(([, meaning]) => meaning.lineType === id)
        .map(([role]) => role),
    })),
});
