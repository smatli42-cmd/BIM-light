// Položky kresby délkových kót (návrh nastavení zobrazení 2.5, rozhodnutí 12: jedno nastavení kót na styl; etapa
// NZ6): kótovací čára, odkazové čáry, zakončení a číslo – půdorys, řez, pohled i výkres obkladu. Obdoba Revit
// Dimension Type a Archicad Dimension Settings. Tovární velikosti dají velikosti na papíře projektu (základ 29).
import { factorySize, fontOption, paperSize } from '../style/items/paper-option.ts';
import { sameIn, type DrawItem } from '../style/items/types.ts';
import { DIMENSION_MARKERS, DIMENSION_UNITS, MARKER_LABELS } from '../style/dimension-settings.ts';

const base = { kind: 'dimension', group: 'Kóty', views: ['plan', 'section', 'elevation'] } as const;
const millimetres = (label: string, description: string, min: number, max: number) =>
  ({ label, description, type: 'number', min, max }) as const;

const LINES = [
  {
    ...base,
    key: 'dimension.line',
    label: 'Kótovací čára',
    description: 'Kótovací čára délkových kót (i automatické kóty skříní a výkresu obkladu).',
    line: 'projection',
    defaults: sameIn({ visible: true, lineType: 'solid', options: { extension: 0 } }),
    options: {
      extension: millimetres(
        'Přesah za odkazovou čáru (mm)',
        'O kolik kótovací čára přesáhne krajní odkazovou čáru (mm na papíře; Revit Dimension Line Extension).',
        0,
        10,
      ),
    },
  },
  {
    ...base,
    key: 'dimension.extension',
    label: 'Odkazové čáry kóty',
    description: 'Čáry od kótovaného prvku ke kótovací čáře.',
    line: 'projection',
    defaults: sameIn({
      visible: true,
      lineType: 'solid',
      options: {
        gap: factorySize('extensionGap'),
        overshoot: factorySize('extensionOvershoot'),
        length: 0,
      },
    }),
    options: {
      gap: paperSize(
        'Mezera od prvku (mm)',
        'Mezera mezi prvkem a odkazovou čarou (mm na papíře).',
        [0, 10],
        ['extensionGap'],
      ),
      overshoot: paperSize(
        'Přesah za kótovací čáru (mm)',
        'O kolik odkazová čára přesáhne kótovací čáru (mm na papíře).',
        [0, 10],
        ['extensionOvershoot'],
      ),
      length: millimetres(
        'Pevná délka (mm)',
        'Délka odkazové čáry od kótovací čáry (mm na papíře); 0 = až k prvku.',
        0,
        50,
      ),
    },
  },
  {
    ...base,
    key: 'dimension.marker',
    label: 'Zakončení kóty',
    description: 'Značka na koncích kótovací čáry (tovární plnou čarou).',
    line: 'projection',
    defaults: sameIn({
      visible: true,
      lineType: 'solid',
      options: { shape: 'tick', size: factorySize('dimensionTick') },
    }),
    options: {
      shape: {
        label: 'Tvar',
        description:
          'tick = šikmá čárka 45° (ČSN), dot = tečka, arrow = plná šipka, open-arrow = otevřená šipka.',
        enum: DIMENSION_MARKERS,
        names: MARKER_LABELS,
      },
      size: paperSize(
        'Velikost (mm)',
        'Délka čárky nebo šipky, tečka polovina (mm na papíře).',
        [0.5, 10],
        ['dimensionTick'],
      ),
    },
  },
] as const satisfies readonly DrawItem[];

const TEXT = [
  {
    ...base,
    key: 'dimension.text',
    label: 'Číslo kóty',
    description: 'Číslo nad kótovací čarou a výška otvoru pod ní: písmo, velikost, jednotky a zaokrouhlení.',
    line: 'projection',
    defaults: sameIn({
      visible: true,
      options: {
        size: factorySize('dimensionText'),
        font: '',
        bold: false,
        gap: factorySize('dimensionTextGap'),
        unit: 'mm',
        decimals: 1,
        trailingZeros: false,
        thousands: true,
      },
    }),
    options: {
      size: paperSize(
        'Výška čísla (mm)',
        'Výška číslic (mm na papíře, ISO 3098).',
        [1, 10],
        ['dimensionText'],
      ),
      font: fontOption(),
      bold: { label: 'Tučně', description: 'Tučné číslo kóty.', type: 'boolean' },
      gap: paperSize(
        'Mezera nad čarou (mm)',
        'Mezera mezi kótovací čarou a číslem (mm na papíře).',
        [0, 5],
        ['dimensionTextGap'],
      ),
      unit: {
        label: 'Jednotky',
        description: 'Jednotky čísla kóty; značka jednotky se nepíše.',
        enum: DIMENSION_UNITS,
        names: { mm: 'mm', cm: 'cm', m: 'm' },
      },
      decimals: {
        label: 'Desetinná místa',
        description: 'Nejvýš tolik desetinných míst.',
        type: 'number',
        min: 0,
        max: 3,
        integer: true,
      },
      trailingZeros: {
        label: 'Koncové nuly',
        description: 'Nechat koncové nuly („2,50“ místo „2,5“).',
        type: 'boolean',
      },
      thousands: {
        label: 'Mezera mezi tisíci',
        description: '„12 450“ místo „12450“.',
        type: 'boolean',
      },
    },
  },
] as const satisfies readonly DrawItem[];

export const DIMENSION_LINE_ITEMS = [...LINES, ...TEXT] as const;
