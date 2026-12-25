// Položky kresby popisu skladby v řezu (návrh nastavení zobrazení 2.2; etapa NZ6): čáry s kolečkem a řádky textu.
import { factorySize, fontOption, paperSize } from '../style/items/paper-option.ts';
import { sameIn, type DrawItem } from '../style/items/types.ts';

const base = { kind: 'compositionTag', group: 'Popisky', views: ['section', 'elevation'] } as const;

export const COMPOSITION_TAG_ITEMS = [
  {
    ...base,
    key: 'compositionTag.line',
    label: 'Čáry popisu skladby',
    description: 'Řez: odkazová čára, čárky k řádkům a kolečko s číslem konstrukce.',
    line: 'projection',
    defaults: sameIn({ visible: true, lineType: 'solid' }),
  },
  {
    ...base,
    key: 'compositionTag.text',
    label: 'Text popisu skladby',
    description: 'Řez: řádky vrstev, název skladby a číslo konstrukce.',
    line: 'projection',
    defaults: sameIn({
      visible: true,
      options: { size: factorySize('labelText'), font: '', spacing: factorySize('roomLineSpacing') },
    }),
    options: {
      size: paperSize('Výška textu (mm)', 'Výška textu (mm na papíře).', [1, 10], ['labelText']),
      font: fontOption(),
      spacing: paperSize('Řádkování', 'Výška řádku v násobcích výšky textu.', [1, 3], ['roomLineSpacing']),
    },
  },
] as const satisfies readonly DrawItem[];
