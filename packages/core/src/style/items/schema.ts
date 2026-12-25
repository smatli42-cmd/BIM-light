// JSON schéma hodnot položek kresby a významů čar – generované z katalogu (základ 15): kontrola příkazu
// display.setItems, balíčku zobrazení (základ 31) i efektu pravidla. Položka bez významu čáry (zatím jen
// vidět / skrýt) pero, typ čáry ani barvu nepřijme; volby jen ty, které položka vyhlásila.
import { S, type JsonSchema } from '../../commands/schema.ts';
import { LINE_TYPES } from '../../line-type/library.ts';
import { DRAW_ITEMS } from './catalog.ts';
import { LINE_MEANING_KEYS, PEN_REFS, type DrawItem, type ItemOption } from './types.ts';

const NULL: JsonSchema = { type: 'null' };
const orNull = (s: JsonSchema, on: boolean): JsonSchema => (on ? { oneOf: [s, NULL] } : s);

const PEN: JsonSchema = { type: 'integer', minimum: 1, description: 'číslo pera (tabulka per)' };
const COLOR: JsonSchema = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'barva #rrggbb' };
const LINE_TYPE = S.enumOf(LINE_TYPES, 'typ čáry');
const MEANING = S.enumOf(LINE_MEANING_KEYS, 'význam čáry');

function optionSchema(o: ItemOption): JsonSchema {
  if (o.enum && o.list)
    return {
      type: 'array',
      description: o.description,
      items: S.enumOf(o.enum, o.label),
      uniqueItems: true,
    };
  if (o.enum) return S.enumOf(o.enum, o.description);
  if (o.type === 'text' || o.type === 'font')
    return { type: 'string', description: o.description, maxLength: o.type === 'font' ? 100 : 20 };
  if (o.type === 'number')
    return {
      type: o.integer ? 'integer' : 'number',
      description: o.description,
      ...(o.min !== undefined ? { minimum: o.min } : {}),
      ...(o.max !== undefined ? { maximum: o.max } : {}),
    };
  return { type: 'boolean', description: o.description };
}

/** Schéma hodnoty jedné položky; `patch` = úprava (null vrací vlastnost na výchozí). */
export function itemValueSchema(def: DrawItem, patch: boolean): JsonSchema {
  const options = Object.entries(def.options ?? {}).map(
    ([name, o]) => [name, orNull(optionSchema(o), patch)] as const,
  );
  const value: JsonSchema = {
    type: 'object',
    additionalProperties: false,
    description: def.label,
    properties: {
      ...(def.always ? {} : { visible: orNull({ type: 'boolean' }, patch) }),
      ...(def.line
        ? {
            line: orNull(MEANING, patch),
            pen: orNull(PEN, patch),
            lineType: orNull(LINE_TYPE, patch),
            color: orNull(COLOR, patch),
          }
        : {}),
      ...(options.length
        ? {
            options: orNull(
              { type: 'object', additionalProperties: false, properties: Object.fromEntries(options) },
              patch,
            ),
          }
        : {}),
    },
  };
  return orNull(value, patch);
}

const itemsSchema = (patch: boolean, strict: boolean, description: string): JsonSchema => ({
  type: 'object',
  description,
  additionalProperties: !strict,
  properties: Object.fromEntries(DRAW_ITEMS.map((d) => [d.key, itemValueSchema(d, patch)])),
});

/** Uložené hodnoty položek (balíček zobrazení, efekt): neznámý klíč se nechá být (novější verze katalogu). */
export const ITEM_VALUES_SCHEMA = itemsSchema(
  false,
  false,
  'hodnoty položek kresby: klíč položky → { visible, pen, lineType, color, line, options }',
);

/** Úprava položek příkazem: jen klíče z katalogu; null = vrátit na výchozí. */
export const ITEM_PATCHES_SCHEMA = itemsSchema(
  true,
  true,
  'úprava položek kresby: klíč položky (dotaz display.items) → { visible, pen, lineType, color, line, ' +
    'options }; vlastnost null = výchozí, celá položka null = vše na výchozí; pero, typ čáry a barvu ' +
    'jen u položek s čárou (hasLine)',
);

const meaningSchema = (patch: boolean, required: boolean): JsonSchema => ({
  type: 'object',
  additionalProperties: false,
  ...(required ? { required: ['pen', 'lineType'] } : {}),
  properties: {
    pen: orNull({ oneOf: [PEN, S.enumOf(PEN_REFS, 'pero prvku: řezu / pohledu / vrstev')] }, patch),
    lineType: orNull({ oneOf: [LINE_TYPE, S.enumOf(['element'], 'typ čáry prvku')] }, patch),
  },
});

const meaningsSchema = (patch: boolean, required: boolean, description: string): JsonSchema => ({
  type: 'object',
  description,
  additionalProperties: false,
  ...(required ? { required: [...LINE_MEANING_KEYS] } : {}),
  properties: Object.fromEntries(
    LINE_MEANING_KEYS.map((k) => [k, orNull(meaningSchema(patch, required), patch)]),
  ),
});

/** Úplná tabulka významů čar projektu. */
export const LINE_MEANINGS_SCHEMA = meaningsSchema(false, true, 'významy čar projektu');
/** Přepis významů čar ve stylu (jen odchylky). */
export const LINE_MEANING_OVERRIDES_SCHEMA = meaningsSchema(false, false, 'významy čar stylu (odchylky)');
/** Úprava významů čar příkazem; null = výchozí. */
export const LINE_MEANING_PATCHES_SCHEMA = meaningsSchema(
  true,
  false,
  `úprava významů čar: ${LINE_MEANING_KEYS.join(', ')} → { pen: číslo pera | cut | projection | layer, ` +
    'lineType: typ čáry | element }; null = výchozí',
);
