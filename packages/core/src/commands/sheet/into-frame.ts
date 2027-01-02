// Posunout do rámečku (zkouška novinek 2027-01-02): kresba, která přesahuje rámeček listu nebo zajela pod razítko, se
// na pokyn posune nejkratší cestou dovnitř. Samo se neposouvá nic; výpočet je v sheet/into-frame.ts.
import type { Id } from '../../ids/index.ts';
import { intoFrame } from '../../sheet/into-frame.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putSheet, sheetOf } from './common.ts';
import { drawingOf, withDrawing } from './place.ts';

export const sheetMoveIntoFrame = defineCommand<{ sheetId: Id; drawingId: Id }>({
  name: 'sheet.moveIntoFrame',
  label: 'Posunout do rámečku',
  description:
    'Posune kresbu, která přesahuje rámeček výkresu nebo zasahuje pod razítko (sheet.drawings › overflow), nejkratší cestou ' +
    'dovnitř i s titulkem. Jiné kresbě se vyhne, je-li volné místo; když není, posune ji a řekne, kterou zakrývá. Kresbu ' +
    'větší než rámeček odmítne a řekne proč. Kresba, která nepřesahuje, zůstane, kde je. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id }, ['sheetId', 'drawingId']),
  examples: [{ sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID' }],
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const d = drawingOf(s, p.drawingId);
    const to = intoFrame(model, s.id, d.id);
    if (!to) return { model, notes: ['Kresba rámeček ani razítko nepřesahuje, zůstala na místě.'] };
    if ('why' in to) return fail('invalid', to.why);
    const over = to.covers.map((n) => `„${n}“`).join(', ');
    return {
      model: putSheet(model, withDrawing(s, { ...d, at: to.at })),
      ...(over && { notes: [`Na výkrese není volné místo, posunutá kresba zakrývá ${over}.`] }),
    };
  },
});
