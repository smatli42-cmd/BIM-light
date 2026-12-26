// Položky kresby místnosti (návrh nastavení zobrazení 2.2, 2.6). Razítko
// místnosti s údaji v pořadí a velikostmi textu je tu od NZ6.
import { factorySize, fontOption, paperSize } from '../style/items/paper-option.ts';
import { ALWAYS, sameIn, type DrawItem } from '../style/items/types.ts';
import { DEFAULT_ROOM_STAMP, ROOM_STAMP_FIELDS, ROOM_STAMP_LABELS } from './stamp-fields.ts';

export const ROOM_ITEMS = [
  {
    key: 'room.stamp',
    kind: 'room',
    group: 'Místnosti',
    label: 'Razítko místnosti',
    description:
      'Půdorys: řádky údajů místnosti v pořadí. Prázdný údaj se vynechá. Skryté razítko nemá ani odkazovou čáru ' +
      'a místnost pak nejde vybrat klikem.',
    views: ['plan'],
    line: 'projection',
    defaults: sameIn({
      visible: true,
      options: {
        fields: DEFAULT_ROOM_STAMP,
        ceilingHeight: true,
        numberSize: factorySize('roomNumberText'),
        size: factorySize('roomText'),
        spacing: factorySize('roomLineSpacing'),
        font: '',
      },
    }),
    options: {
      fields: {
        label: 'Údaje',
        description: 'Které údaje razítko ukazuje a v jakém pořadí.',
        enum: ROOM_STAMP_FIELDS,
        names: ROOM_STAMP_LABELS,
        list: true,
      },
      ceilingHeight: {
        label: 'Světlá výška u podhledu',
        description: 'Místnost s podhledem má za plochou i světlou výšku, i když v údajích není.',
        type: 'boolean',
      },
      numberSize: paperSize(
        'Výška čísla (mm)',
        'Výška čísla místnosti (mm na papíře).',
        [1, 10],
        ['roomNumberText'],
      ),
      size: paperSize('Výška textu (mm)', 'Výška ostatních řádků (mm na papíře).', [1, 10], ['roomText']),
      spacing: paperSize('Řádkování', 'Výška řádku v násobcích výšky textu.', [1, 3], ['roomLineSpacing']),
      font: fontOption(),
    },
  },
  {
    key: 'room.tagLeader',
    kind: 'room',
    group: 'Místnosti',
    label: 'Odkaz popisky místnosti',
    description:
      'Půdorys: odkazová čára od razítka místnosti (posunutého vedle malé místnosti) do místnosti, rovná ' +
      'nebo lomená, na konci tečka / šipka. Zapíná se u místnosti (room.setTagLeader); tady jde hromadně skrýt.',
    views: ['plan'],
    line: 'layer',
    defaults: sameIn({ visible: true, lineType: 'solid', options: { size: factorySize('dimensionTick') } }),
    options: {
      size: paperSize(
        'Zakončení (mm)',
        'Délka šipky, tečka polovina (mm na papíře).',
        [0.5, 10],
        ['dimensionTick'],
      ),
    },
    quick: true,
  },
  {
    key: 'room.heightLine',
    kind: 'room',
    group: 'Místnosti',
    label: 'Čára světlé výšky 1,30 m',
    description: 'Půdorys podkroví: hranice světlé výšky 1,30 m pod šikmou střechou (ČSN 73 4301).',
    views: ['plan'],
    line: 'boundary',
    defaults: ALWAYS,
  },
] as const satisfies readonly DrawItem[];
