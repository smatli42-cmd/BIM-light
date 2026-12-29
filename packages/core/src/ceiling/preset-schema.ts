// Tvar předlohy podhledu pro kontrolu: předloha přichází od AI (recipe) nebo z úložiště prohlížeče, takže se před
// použitím projde celá.
import { EDGE_FIELDS_SCHEMA } from '../commands/ceiling/edge-shared.ts';
import { S, validate, type JsonSchema } from '../commands/schema.ts';
import { CEILING_EDGE_KINDS, CEILING_WALL_KINDS } from './edge-types.ts';
import type { CeilingPreset } from './presets.ts';
import { CEILING_GRID_STARTS, CEILING_LEVEL_KINDS } from './types.ts';

const text: JsonSchema = { type: 'string' };
const number: JsonSchema = { type: 'number' };
const size: JsonSchema = { type: 'number', exclusiveMinimum: 0 };
const numbers = (keys: readonly string[], of: JsonSchema) =>
  S.object(Object.fromEntries(keys.map((k) => [k, of])), [...keys]);

const SHAPE = S.object({ ...EDGE_FIELDS_SCHEMA, name: text }, []);
const START = S.enumOf(CEILING_GRID_STARTS, 'počátek rastru kazet');
const LEVEL = S.object(
  {
    kind: S.enumOf(CEILING_LEVEL_KINDS, 'druh úrovně'),
    name: text,
    lower: number,
    clear: size,
    band: size,
    size: numbers(['width', 'depth'], size),
    gaps: numbers(['left', 'right', 'top', 'bottom'], number),
    table: { type: 'boolean' },
    ring: S.object(
      { points: { type: 'array', items: S.point, minItems: 3 }, bulges: { type: 'array', items: number } },
      ['points'],
    ),
    radius: { type: 'number', minimum: 0 },
    typeId: text,
    gridStart: START,
  },
  ['kind', 'lower'],
);
const EDGE = S.object(
  { a: number, b: number, edge: S.enumOf(CEILING_EDGE_KINDS, 'tvar hrany'), shape: SHAPE },
  ['a', 'b', 'edge'],
);
const wall = S.enumOf(CEILING_WALL_KINDS, 'ukončení u stěny');

const PRESET = S.object(
  {
    ...{ name: text, lower: number, gridStart: START, walls: wall, wallShape: SHAPE, windows: wall },
    levels: { type: 'array', items: LEVEL },
    edges: { type: 'array', items: EDGE },
  },
  ['name', 'lower', 'levels', 'edges'],
);

/** Co je na předloze špatně (prázdné = v pořádku). */
export const presetErrors = (v: unknown): string[] => validate(PRESET, v, 'recipe');

export const isCeilingPreset = (v: unknown): v is CeilingPreset => presetErrors(v).length === 0;
