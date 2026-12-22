// Tvar uloženého typu popisky (`LabelType`) pro kontrolu balíčku zobrazení: vadný soubor se odmítne dřív, než by
// ho kreslila každá popiska.
import { LABEL_LIMITS, LABEL_SHAPES, LABEL_TARGETS, LEADER_ENDS } from '../../label/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { PART, WHEN } from './schema.ts';

const STRING: JsonSchema = { type: 'string' };
const BOOL: JsonSchema = { type: 'boolean' };
const orNull = (s: JsonSchema): JsonSchema => ({ oneOf: [s, { type: 'null' }] });
const TEXT_MM = S.number('výška písma v mm na papíře', {
  minimum: LABEL_LIMITS.text.min,
  maximum: LABEL_LIMITS.text.max,
});

const ROW = S.object(
  {
    parts: { type: 'array', items: PART },
    place: S.enumOf(['below', 'beside'], 'pod tvarem / vedle tvaru'),
    height: TEXT_MM,
    bold: BOOL,
    when: WHEN,
  },
  ['parts'],
);

export const LABEL_TYPE_SCHEMA: JsonSchema = S.object(
  {
    id: STRING,
    name: STRING,
    target: S.enumOf(LABEL_TARGETS, 'druh prvku'),
    rows: { type: 'array', items: ROW, minItems: 1, maxItems: LABEL_LIMITS.rows },
    lineAfter: orNull({ type: 'integer', minimum: 1 }),
    empty: S.enumOf(['skip', 'dash'], 'prázdný údaj'),
    shape: S.object(
      {
        kind: S.enumOf(LABEL_SHAPES, 'tvar'),
        fill: orNull(STRING),
        long: S.enumOf(['oval', 'shrink'], 'dlouhý text'),
      },
      ['kind', 'fill', 'long'],
    ),
    size: S.object(
      {
        mm: S.number('velikost v mm', { minimum: LABEL_LIMITS.size.min, maximum: LABEL_LIMITS.size.max }),
        ratio: S.number('velikost : výška písma', { exclusiveMinimum: 0 }),
      },
      ['mm', 'ratio'],
    ),
    text: S.object(
      {
        font: orNull(STRING),
        height: orNull(TEXT_MM),
        bold: BOOL,
        italic: BOOL,
        color: orNull(STRING),
      },
      ['font', 'height', 'bold', 'italic', 'color'],
    ),
    pen: orNull({ type: 'integer', minimum: 1, maximum: 7 }),
    leader: S.object(
      {
        show: S.enumOf(['auto', 'off'], 'odkazová čára'),
        path: S.enumOf(['straight', 'elbow'], 'rovná / lomená'),
        end: S.enumOf(LEADER_ENDS, 'zakončení'),
      },
      ['show', 'path', 'end'],
    ),
  },
  ['id', 'name', 'target', 'rows', 'lineAfter', 'empty', 'shape', 'size', 'text', 'pen', 'leader'],
);
