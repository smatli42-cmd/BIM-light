// Přesná poloha 2D kresby (V3b, připomínka uživatele 2026-12-13 „stejný text opakovaně přesně na stejné místo“):
// posune položku celou tak, aby její první úchyt (vložný bod textu, začátek čáry, první roh obdélníku) ležel na
// zadaných souřadnicích. U razítka a výkresu jsou to mm od levého dolního rohu razítka / papíru.
import { shapeVertices, translateShape } from '../../drafting/transform.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { draftOf } from './shared.ts';
import { pruneDraftDims } from './prune.ts';

export const draftSetPosition = defineCommand<{ draftId: Id; x?: number; y?: number }>({
  name: 'draft.setPosition',
  label: 'Poloha 2D kresby',
  description:
    'Posune položku 2D kresby celou, aby její první úchyt (vložný bod textu, začátek čáry, první roh obdélníku) ' +
    'ležel na x, y (mm; v razítku od jeho levého dolního rohu, na výkrese od rohu papíru). Chybějící souřadnice ' +
    'se nemění. Polohu čte titleBlock.list › items (at).',
  group: 'Kresba 2D',
  params: S.object({ draftId: S.id, x: { type: 'number' }, y: { type: 'number' } }, ['draftId']),
  examples: [{ draftId: 'DRAFT_ID', x: 120, y: 5 }],
  run(model, p) {
    const d = draftOf(model, p.draftId);
    if (d.locked) fail('lock-violation', '2D kresba je zamčená');
    const at = shapeVertices(d.shape)[0] ?? fail('invalid', 'Položka nemá úchyt');
    const v = { x: (p.x ?? at.x) - at.x, y: (p.y ?? at.y) - at.y };
    if (Math.abs(v.x) < 1e-9 && Math.abs(v.y) < 1e-9) fail('invalid', 'Položka už na tomto místě je');
    const moved = { ...d, shape: translateShape(d.shape, v) };
    return { model: pruneDraftDims({ ...model, drafts: { ...model.drafts, [d.id]: moved } }) };
  },
});
