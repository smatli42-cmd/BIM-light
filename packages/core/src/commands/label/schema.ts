// Popis parametrů typu popisky pro AI a kontrolu tvaru (docs/navrh-editor-popisek.md, kap. 6): hodnoty jsou
// ploché, jen řádky mají vlastní tvar – text s poli v závorkách, nebo části.
import {
  FIELD_OPS,
  LABEL_LIMITS,
  LABEL_SHAPES,
  LEADER_ENDS,
  LENGTH_UNITS,
  type FieldCondition,
  type LabelPart,
  type LabelShapeKind,
  type LabelType,
  type LeaderEnd,
  type RowPlace,
} from '../../label/types.ts';
import { S, type JsonSchema } from '../schema.ts';

/** Řádek v parametrech: text „{Šířka} × {Hloubka}“, nebo objekt s umístěním, výškou a podmínkou. */
export interface RowInput {
  text?: string;
  parts?: readonly LabelPart[];
  place?: 'in' | RowPlace;
  height?: number | null;
  bold?: boolean | null;
  when?: FieldCondition | null;
}

export interface TypeFields {
  name?: string;
  rows?: readonly (string | RowInput)[];
  lineAfter?: number | null;
  empty?: LabelType['empty'];
  shape?: LabelShapeKind;
  fill?: string | null;
  longText?: 'oval' | 'shrink';
  size?: number;
  font?: string | null;
  textHeight?: number | null;
  bold?: boolean;
  italic?: boolean;
  textColor?: string | null;
  pen?: number | null;
  leader?: 'auto' | 'off';
  leaderPath?: 'straight' | 'elbow';
  leaderEnd?: LeaderEnd;
}

const orNull = (s: JsonSchema, description: string): JsonSchema => ({
  oneOf: [s, { type: 'null' }],
  description,
});
const COLOR: JsonSchema = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'barva #rrggbb' };
const TEXT_MM = S.number('výška písma v mm na papíře', {
  minimum: LABEL_LIMITS.text.min,
  maximum: LABEL_LIMITS.text.max,
});
const BOOL: JsonSchema = { type: 'boolean' };
const STRING: JsonSchema = { type: 'string' };

export const PART: JsonSchema = {
  oneOf: [
    S.object({ text: { ...STRING, description: 'pevný text' } }, ['text']),
    S.object(
      {
        field: { ...STRING, description: 'klíč nebo český název pole (labelType.fields)' },
        prefix: { ...STRING, description: 'text před hodnotou; zmizí s prázdným polem' },
        suffix: { ...STRING, description: 'text za hodnotou; zmizí s prázdným polem' },
        unit: S.enumOf(LENGTH_UNITS, 'jednotka délky; chybí = podle projektu'),
        decimals: { type: 'integer', minimum: 0, maximum: LABEL_LIMITS.decimals.max },
        case: S.enumOf(['upper', 'lower'], 'písmena: velká / malá; chybí = beze změny'),
        thousands: {
          type: 'boolean',
          description: 'tisíce mezerou (1 970); chybí = okna, dveře a stěny ano, nábytek ne',
        },
      },
      ['field'],
    ),
  ],
};

export const WHEN = S.object(
  {
    field: { ...STRING, description: 'klíč nebo český název pole' },
    op: S.enumOf(
      FIELD_OPS,
      'is = je, isNot = není, greater / less = větší / menší než, contains, empty, notEmpty',
    ),
    value: { oneOf: [{ type: 'string' }, { type: 'number' }] },
  },
  ['field', 'op'],
);

const ROW: JsonSchema = {
  oneOf: [
    { type: 'string', description: 'řádek s poli v závorkách: "{Šířka} × {Hloubka}"' },
    S.object(
      {
        text: { ...STRING, description: 'řádek s poli v závorkách' },
        parts: { type: 'array', items: PART, description: 'části místo textu (předpony, jednotky, písmena)' },
        place: S.enumOf(
          ['in', 'below', 'beside'],
          'v tvaru / pod tvarem / vedle tvaru; chybí = první v tvaru, další pod kolečkem (v rámečku uvnitř)',
        ),
        height: orNull(TEXT_MM, 'výška písma řádku (mm na papíře); null = podle popisky'),
        bold: orNull(BOOL, 'tučně jen tenhle řádek; null = podle popisky'),
        when: orNull(WHEN, 'řádek jen když … ; null = vždy'),
      },
      [],
    ),
  ],
};

export const TYPE_FIELDS: Readonly<Record<keyof TypeFields, JsonSchema>> = {
  name: { type: 'string', description: 'název typu' },
  rows: {
    type: 'array',
    items: ROW,
    minItems: 1,
    maxItems: LABEL_LIMITS.rows,
    description:
      'všechny řádky popisky shora; pole = pole výkazu (labelType.fields), např. ["{Označení}", "{Šířka} × {Hloubka}"]',
  },
  lineAfter: orNull(
    { type: 'integer', minimum: 1 },
    'dělicí čára za kolikátým řádkem v tvaru; null = žádná (u poličky za prvním)',
  ),
  empty: S.enumOf(['skip', 'dash'], 'prázdný údaj: vynechat (i s řádkem), nebo pomlčka'),
  shape: S.enumOf(LABEL_SHAPES, 'kolečko / elipsa / rámeček / polička (text na čáře) / jen text'),
  fill: orNull(
    { type: 'string', pattern: '^(paper|#[0-9a-fA-F]{6})$' },
    'výplň: null = bez výplně, "paper" = barva papíru (zakryje kresbu), nebo #rrggbb',
  ),
  longText: S.enumOf(['oval', 'shrink'], 'dlouhý text v kolečku: protáhnout do oválu / zmenšit písmo'),
  size: S.number('velikost v mm na papíře (průměr kolečka, výška rámečku); písmo roste s ní', {
    minimum: LABEL_LIMITS.size.min,
    maximum: LABEL_LIMITS.size.max,
  }),
  font: orNull(STRING, 'rodina písma; null = podle stylu pohledu'),
  textHeight: orNull(TEXT_MM, 'výška písma v mm na papíře; null = podle velikosti popisky'),
  bold: BOOL,
  italic: BOOL,
  textColor: orNull(COLOR, 'barva textu; null = podle stylu'),
  pen: orNull(
    { type: 'integer', minimum: 1, maximum: 7 },
    'pero obrysu a čáry (ISO 128); null = podle stylu',
  ),
  leader: S.enumOf(['auto', 'off'], 'odkazová čára: sama, když je celá popiska mimo prvek / nikdy'),
  leaderPath: S.enumOf(['straight', 'elbow'], 'rovná / lomená čára'),
  leaderEnd: S.enumOf(LEADER_ENDS, 'zakončení u prvku: tečka, šipka, nic'),
};
