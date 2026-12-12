// Schéma nastavení kót (pro příkaz style.setDimensionSettings, balíček zobrazení i panel vlastností).
import { S, type JsonSchema } from '../commands/schema.ts';
import {
  DIMENSION_LABELS,
  DIMENSION_MARKERS,
  DIMENSION_RANGES,
  DIMENSION_UNITS,
  type DimensionSettings,
} from './dimension-settings.ts';
import { LINE_TYPES } from '../line-type/library.ts';

type Key = keyof DimensionSettings;
const label = (k: Key) => DIMENSION_LABELS[k];

const size = (k: keyof typeof DIMENSION_RANGES, unit = 'mm na papíře'): JsonSchema => {
  const [minimum, maximum] = DIMENSION_RANGES[k];
  return S.number(`${label(k)} (${unit})`, { minimum, maximum });
};

/** Pero 1–7 (základ 32) nebo null = pero kót z grafiky stylu. */
const pen = (k: Key): JsonSchema => ({
  description: `${label(k)}: číslo pera 1–7, null = pero kót z grafiky stylu`,
  oneOf: [{ type: 'integer', minimum: 1, maximum: 7 }, { type: 'null' }],
});

const bool = (k: Key): JsonSchema => ({ type: 'boolean', description: label(k) });

export const DIMENSION_SETTINGS_PROPS: Readonly<Record<Key, JsonSchema>> = {
  marker: S.enumOf(DIMENSION_MARKERS, 'zakončení: tick = šikmá čárka 45° (ČSN), dot, arrow, open-arrow'),
  markerSize: size('markerSize'),
  markerPen: pen('markerPen'),
  color: {
    description: `${label('color')}: barva #rrggbb (čáry, zakončení i číslo), null = barva z grafiky stylu`,
    oneOf: [{ type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }, { type: 'null' }],
  },
  lineType: {
    description: `${label('lineType')}: id typu čáry z knihovny (dashed, dotted…), null = plná`,
    oneOf: [{ ...S.enumOf(LINE_TYPES, 'typ čáry') }, { type: 'null' }],
  },
  linePen: pen('linePen'),
  extensionPen: pen('extensionPen'),
  fontFamily: {
    description: `${label('fontFamily')}: jméno rodiny písma (např. Arial), null = písmo výkresu stylu`,
    oneOf: [{ type: 'string' }, { type: 'null' }],
  },
  textHeight: size('textHeight', 'výška číslic v mm na papíře'),
  textBold: bool('textBold'),
  textGap: size('textGap'),
  extensionGap: size('extensionGap'),
  extensionOvershoot: size('extensionOvershoot'),
  lineExtension: size('lineExtension'),
  extensionLength: {
    description: `${label('extensionLength')} od kótovací čáry (mm na papíře), null = až k prvku`,
    oneOf: [{ type: 'number', minimum: 1, maximum: 50 }, { type: 'null' }],
  },
  unit: S.enumOf(DIMENSION_UNITS, 'jednotky čísla kóty (bez značky jednotky)'),
  decimals: { type: 'integer', minimum: 0, maximum: 3, description: label('decimals') },
  trailingZeros: bool('trailingZeros'),
  thousandsSeparator: bool('thousandsSeparator'),
};

/** Nastavení kót (všechny položky volitelné – chybí = beze změny / výchozí). */
export const DIMENSION_SETTINGS_SCHEMA: JsonSchema = {
  type: 'object',
  description: 'nastavení kót (dotaz style.dimensionSettings)',
  properties: DIMENSION_SETTINGS_PROPS,
  additionalProperties: false,
};
