// JSON schéma balíčku zobrazení (základ 31): podle něj se kontroluje import a může ho číst AI.
import { DIMENSION_SETTINGS_SCHEMA } from './dimension-schema.ts';
import { S, type JsonSchema } from '../commands/schema.ts';
import { LINE_TYPES } from '../line-type/library.ts';
import { STAIR_SYMBOL_FIELDS } from '../stair/symbol.ts';
import { ITEM_VALUES_SCHEMA, LINE_MEANING_OVERRIDES_SCHEMA, LINE_MEANINGS_SCHEMA } from './items/schema.ts';
import { PAPER_SIZE_KEYS } from './types.ts';

const str: JsonSchema = { type: 'string' };
const num: JsonSchema = { type: 'number' };

const effect: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    visible: { type: 'boolean' },
    endLines: { type: 'boolean' },
    refLine: { type: 'boolean' },
    cutPen: { type: 'integer', minimum: 1 },
    projectionPen: { type: 'integer', minimum: 1 },
    layerPen: { type: 'integer', minimum: 1 },
    lineColor: str,
    lineType: S.enumOf(LINE_TYPES, 'typ čáry'),
    fillColor: { oneOf: [str, { type: 'null' }] },
    surfaceColor: { oneOf: [str, { type: 'null' }] },
    surfaceTransparency: { oneOf: [{ type: 'number', minimum: 0, maximum: 100 }, { type: 'null' }] },
    hatch: {
      oneOf: [
        S.enumOf(['material', 'none'], 'šrafa'),
        S.object(
          {
            hatchId: str,
            pen: { type: 'integer', minimum: 1 },
            lineColor: { oneOf: [str, { type: 'null' }] },
            fillColor: { oneOf: [str, { type: 'null' }] },
          },
          ['hatchId', 'pen', 'lineColor'],
        ),
      ],
    },
    transparency: { type: 'number', minimum: 0, maximum: 100 },
    items: ITEM_VALUES_SCHEMA,
  },
};

export const LAYER_SCHEMA = S.object(
  {
    id: str,
    name: str,
    kind: S.enumOf(['category', 'annotation'], 'druh'),
    categories: { type: 'array', items: str },
    parentId: { type: 'string', description: 'rodič ve stromu vrstev' },
    key: { type: 'string', description: 'stálý klíč výchozího uzlu stromu' },
    match: {
      type: 'object',
      description: 'co do podkategorie patří (kinds, sectionKind, purposes, shapes, labels)',
    },
  },
  ['id', 'name', 'kind', 'categories'],
);
export const LAYER_COMBINATION_SCHEMA = S.object({ id: str, name: str, states: { type: 'object' } }, [
  'id',
  'name',
  'states',
]);
export const RULE_SCHEMA = S.object(
  {
    id: str,
    name: str,
    conditions: {
      type: 'array',
      items: S.object({ property: str, op: S.enumOf(['eq', 'neq', 'in'], 'op'), value: {} }, [
        'property',
        'op',
        'value',
      ]),
    },
    effect,
    disabled: { type: 'boolean' },
  },
  ['id', 'name', 'conditions', 'effect'],
);
export const OVERRIDE_COMBINATION_SCHEMA = S.object(
  { id: str, name: str, ruleIds: { type: 'array', items: str }, phase: { type: 'boolean' } },
  ['id', 'name', 'ruleIds'],
);
export const STYLE_SCHEMA: JsonSchema = {
  type: 'object',
  required: [
    'id',
    'name',
    'layerCombinationId',
    'detail',
    'overrideCombinationId',
    'defaultScale',
    'hatchScale',
    'defaultAnnotationLayerId',
  ],
  properties: {
    id: str,
    name: str,
    layerCombinationId: str,
    detail: S.enumOf(['coarse', 'medium', 'fine'], 'podrobnost'),
    categoryDetail: {
      type: 'object',
      description: 'podrobnost podle kategorie (wall: coarse = stěny obrysem)',
    },
    overrideCombinationId: str,
    categoryGraphics: { type: 'object' },
    labels: { type: 'object' },
    roomStamp: { type: 'array', items: str },
    tileJoints: { type: 'boolean' },
    stairSymbol: { type: 'object', properties: STAIR_SYMBOL_FIELDS, description: 'značka schodiště' },
    items: ITEM_VALUES_SCHEMA,
    lineMeanings: LINE_MEANING_OVERRIDES_SCHEMA,
    dimension: DIMENSION_SETTINGS_SCHEMA,
    drawingFont: { type: 'string', description: 'písmo výkresu: jméno rodiny písma' },
    defaultScale: { type: 'number', exclusiveMinimum: 0 },
    hatchScale: { type: 'number', minimum: 0.5, maximum: 3, description: 'měřítko šraf' },
    defaultAnnotationLayerId: str,
    sectionAnnotationLayerId: { type: 'string', description: 'skupina anotací nových kót v řezu' },
    halftone: {
      type: 'object',
      description: 'vzhled vrstev ve stavu Šedá: blend = % prolnutí s bílou, effect = pevné hodnoty',
      properties: { blend: { type: 'number', minimum: 0, maximum: 100 }, effect: { type: 'object' } },
      required: ['blend'],
    },
    text: {
      type: 'object',
      description: 'výchozí výška (mm na papíře) a písmo textů a popisek 2D kresby',
      properties: { height: { type: 'number' }, fontFamily: { oneOf: [str, { type: 'null' }] } },
    },
  },
};

/** Kontrola horní úrovně; položky kolekcí se kontrolují zvlášť (viz package.ts). */
export const DISPLAY_SETTINGS_SCHEMA: JsonSchema = {
  type: 'object',
  required: [
    'schemaVersion',
    'layers',
    'layerCombinations',
    'rules',
    'overrideCombinations',
    'styles',
    'penTable',
    'baseGraphics',
    'lineMeanings',
    'categoryGraphics',
    'paperSizes',
    'hatches',
  ],
  properties: {
    schemaVersion: { type: 'integer', minimum: 1 },
    layers: { type: 'object' },
    layerCombinations: { type: 'object' },
    rules: { type: 'object' },
    overrideCombinations: { type: 'object' },
    styles: { type: 'object' },
    hatches: { type: 'object' },
    penTable: S.object(
      {
        scales: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 1 },
        pens: {
          type: 'array',
          minItems: 1,
          items: S.object(
            {
              pen: { type: 'integer', minimum: 1 },
              widths: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 } },
            },
            ['pen', 'widths'],
          ),
        },
      },
      ['scales', 'pens'],
    ),
    baseGraphics: effect,
    lineMeanings: LINE_MEANINGS_SCHEMA,
    farArea: effect,
    categoryGraphics: { type: 'object' },
    paperSizes: {
      type: 'object',
      required: [
        'dimensionText',
        'labelText',
        'dimensionTick',
        'dimensionTextGap',
        'extensionGap',
        'extensionOvershoot',
      ],
      properties: Object.fromEntries(PAPER_SIZE_KEYS.map((k) => [k, num])),
    },
  },
};

export const EFFECT_SCHEMA = effect;
