// Příkaz Vložit pole do vlastního razítka (návrh výkresových listů 3.6, V3): text s polem `{klíč}` (nástroj
// Pole). Vyčleněno z title-block.ts (velikost souborů, základ 33).
import { DRAFT_DEFAULTS, type DraftShape } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { findField } from '../../sheet/field-text.ts';
import { sheetLook } from '../../sheet/look.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putDraft } from '../draft/shared.ts';
import { blockDraft, blockOf } from './title-block.ts';

export const titleBlockAddField = defineCommand<{
  titleBlockId: string;
  field: string;
  at: Vec2;
  prefix?: string;
  height?: number;
  fit?: number;
}>({
  name: 'titleBlock.addField',
  label: 'Vložit pole',
  description:
    'Vloží do vlastního razítka text s polem (nástroj Pole): field = klíč nebo český název pole (dotaz ' +
    'titleBlock.fields), at = vložný bod vlevo (mm od levého dolního rohu razítka), prefix = pevný text před ' +
    'polem („Měřítko: “), height = výška písma (mm, výchozí hodnota razítka), fit = šířka pole (delší se zmenší).',
  group: 'Výkresy',
  params: S.object(
    {
      titleBlockId: S.id,
      field: { type: 'string' },
      at: S.point,
      prefix: { type: 'string' },
      height: S.number('výška písma v mm', { minimum: 1, maximum: 20 }),
      fit: S.number('šířka pole v mm', { minimum: 2, maximum: 1000 }),
    },
    ['titleBlockId', 'field', 'at'],
  ),
  examples: [{ titleBlockId: 'TITLE_BLOCK_ID', field: 'Číslo výkresu', at: { x: 120, y: 5 } }],
  run(model, p, ctx) {
    blockOf(model, p.titleBlockId);
    const f =
      findField(model, p.field) ??
      fail('not-found', `Pole „${p.field}“ neexistuje (dotaz titleBlock.fields)`);
    const height = p.height ?? sheetLook(model.display).g.valueHeight;
    const shape: DraftShape = {
      kind: 'text',
      at: p.at,
      text: `${p.prefix ?? ''}{${f.key}}`,
      height,
      align: 'left',
      ...(p.fit ? { fit: p.fit } : {}),
    };
    const d = blockDraft(model, ctx, p.titleBlockId, shape, DRAFT_DEFAULTS.pen);
    return { model: putDraft(model, d), created: [d.id] };
  },
});
