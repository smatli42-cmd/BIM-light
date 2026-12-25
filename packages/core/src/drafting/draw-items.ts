// Položky kresby textů (návrh nastavení zobrazení 2.5; etapa NZ6): písmo výkresu a výchozí text a popiska 2D kresby.
// Jen volby, skrýt nejde (texty skryje vrstva). Typy textu (TX, navrh-editor-popisek 3.9) přidají k položkám
// s textem volbu typu; dnešní volby `font` a `size` zůstanou jako „podle stylu“.
import { fontOption } from '../style/items/paper-option.ts';
import { sameIn, type DrawItem } from '../style/items/types.ts';
import { DEFAULT_DRAWING_FONT } from '../style/drawing-font.ts';
import { TEXT_DEFAULTS } from '../style/text-settings.ts';

const base = {
  kind: 'draft',
  group: 'Texty',
  views: ['plan', 'section', 'elevation'],
  always: true,
} as const;

export const TEXT_ITEMS = [
  {
    ...base,
    key: 'text.drawing',
    label: 'Písmo výkresu',
    description: 'Písmo všech textů, které nemají vlastní (kóty, razítka, popisky, texty 2D kresby).',
    defaults: sameIn({ options: { font: DEFAULT_DRAWING_FONT } }),
    options: {
      font: {
        label: 'Písmo',
        description:
          'Jméno rodiny písma z počítače; když tu není, program ho nahradí (ISOCPEUR → osifont → Arial Narrow).',
        type: 'font',
      },
    },
  },
  {
    ...base,
    key: 'text.draft',
    label: 'Texty a popisky 2D kresby',
    description: 'Výška nového textu a popisky a písmo těch, které nemají vlastní.',
    defaults: sameIn({ options: { size: TEXT_DEFAULTS.height, font: '' } }),
    options: {
      size: {
        label: 'Výška nového textu (mm)',
        description: 'Výška písma nového textu a popisky (mm na papíře, ČSN EN ISO 3098: 2,5).',
        type: 'number',
        min: 0.5,
        max: 50,
      },
      font: fontOption(),
    },
  },
] as const satisfies readonly DrawItem[];
