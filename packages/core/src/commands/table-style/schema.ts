// Parametry vzhledu tabulky společné pro výkaz (schedule.setLook) a styl (tableStyle.update) a jejich kontrola.
import { LINE_TYPE_LIBRARY } from '../../line-type/library.ts';
import { SCHEDULE_SOURCE_DEFS } from '../../schedule/compute.ts';
import type { ScheduleSource } from '../../schedule/types.ts';
import { MIN_COLUMN } from '../../sheet/schedule-width.ts';
import { LINE_PRESETS, type TableChange } from '../../table-style/change.ts';
import {
  PICTURE_COLUMN,
  TABLE_ALIGNS,
  TABLE_LINE_LABELS,
  TABLE_LINES,
  TABLE_PART_LABELS,
  TABLE_PARTS,
  TABLE_ROWS,
  TABLE_TITLES,
  TABLE_VALIGNS,
  type TableColumnLook,
} from '../../table-style/types.ts';
import { S, validate, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const NULL: JsonSchema = { type: 'null' };
const orNull = (s: JsonSchema, description: string): JsonSchema => ({ oneOf: [s, NULL], description });
const COLOR: JsonSchema = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'barva #rrggbb' };
const on = (description: string): JsonSchema => ({ type: 'boolean', description });

/** Meze rozměrů (mm); stejné má okno Vzhled výkazu. */
export const LOOK_LIMITS = {
  size: { minimum: 1, maximum: 12 },
  spacing: { minimum: 0, maximum: 2 },
  height: { minimum: 2, maximum: 60 },
  pad: { minimum: 0, maximum: 10 },
  column: { minimum: MIN_COLUMN, maximum: 200 },
  total: { minimum: 40, maximum: 400 },
  decimals: { minimum: 0, maximum: 3 },
} as const;

const PART = S.object(
  {
    font: orNull({ type: 'string', minLength: 1 }, 'písmo, např. Arial; null = písmo výkresu'),
    size: S.number('výška velkých písmen (mm na papíře)', LOOK_LIMITS.size),
    bold: on('tučně'),
    italic: on('kurzíva'),
    upper: on('velká písmena'),
    spacing: S.number('prostrkání (mm za písmenem)', LOOK_LIMITS.spacing),
    color: orNull(COLOR, 'barva textu; null = barva výkresu'),
    fill: orNull(COLOR, 'podklad; null = bez podkladu'),
    align: orNull(S.enumOf(TABLE_ALIGNS, 'zarovnání'), 'null = text vlevo, čísla vpravo'),
    valign: orNull(S.enumOf(TABLE_VALIGNS, 'svisle'), 'null = nahoře, s obrázky na střed'),
  },
  [],
);
const LINE = S.object(
  {
    pen: orNull(
      { type: 'integer', minimum: 1, maximum: 7 },
      'pero 1–7 (obvykle 0,13 0,18 0,25 0,35 0,5 0,7 1 mm); null = žádná čára',
    ),
    lineType: S.enumOf(Object.keys(LINE_TYPE_LIBRARY), 'druh čáry'),
    color: orNull(COLOR, 'barva; null = barva výkresu'),
  },
  [],
);
const COLUMN = S.object(
  {
    width: orNull(S.number('šířka (mm)', LOOK_LIMITS.column), 'null = podle textu'),
    label: orNull({ type: 'string', maxLength: 80 }, 'vlastní nadpis (jednotka se doplní); null = původní'),
    decimals: orNull({ type: 'integer', ...LOOK_LIMITS.decimals }, 'desetinná místa; null = původní'),
    align: orNull(S.enumOf(TABLE_ALIGNS, 'zarovnání'), 'null = podle části tabulky'),
  },
  [],
);

const each = <K extends string>(
  keys: readonly K[],
  labels: Readonly<Record<K, string>> | null,
  s: JsonSchema,
): JsonSchema =>
  S.object(Object.fromEntries(keys.map((k) => [k, labels ? { ...s, description: labels[k] } : s])), []);

/** Hodnoty vzhledu; stačí zadat, co se mění. */
export const LOOK_PARAMS = {
  parts: each(TABLE_PARTS, TABLE_PART_LABELS, PART),
  lines: each(TABLE_LINES, TABLE_LINE_LABELS, LINE),
  heights: each(TABLE_ROWS, null, S.number('nejmenší výška řádku (mm)', LOOK_LIMITS.height)),
  pad: S.number('okraj textu v buňce (mm)', LOOK_LIMITS.pad),
  leading: S.number('řádkování (násobek výšky písma)', { minimum: 1, maximum: 4 }),
  zebra: orNull(COLOR, 'podklad každého druhého řádku; null = bez'),
  title: S.enumOf(
    TABLE_TITLES,
    'název: own = písmem stylu, none = bez názvu, sheet = titulek výkresu (výchozí vzhled)',
  ),
  linePreset: S.enumOf(LINE_PRESETS, 'rychlá volba čar: všechny / vodorovné / jen obrys / žádné'),
  copyPart: S.object({ from: S.enumOf(TABLE_PARTS, 'z části'), to: S.enumOf(TABLE_PARTS, 'na část') }, [
    'from',
    'to',
  ]),
} as const satisfies Record<string, JsonSchema>;

export const COLUMNS_PARAM: JsonSchema = {
  type: 'object',
  description:
    'sloupce podle klíče pole (schedule.fields; obrázek „@obrázek“): {"area": {"width": 20, "label": "Plocha", ' +
    '"decimals": 1, "align": "right"}}; null = podle textu / původní',
};

/** Sloupce zadané pro druh výkazu: známé klíče, správný tvar, prázdný nadpis = původní. */
export function checkedColumns(
  source: ScheduleSource,
  columns: TableChange['columns'],
): NonNullable<TableChange['columns']> {
  const known = new Set([...SCHEDULE_SOURCE_DEFS[source].fields.map((f) => f.key), PICTURE_COLUMN]);
  const out: Record<string, Partial<TableColumnLook>> = {};
  for (const [k, c] of Object.entries(columns ?? {})) {
    if (!known.has(k)) fail('invalid', `Zdroj ${source} nezná pole: ${k}`);
    const bad: string[] = [];
    validate(COLUMN, c, `columns.${k}`, bad);
    if (bad.length) fail('invalid-params', bad.join('; '));
    out[k] = c.label === undefined || c.label === null ? c : { ...c, label: c.label.trim() || null };
  }
  return out;
}
