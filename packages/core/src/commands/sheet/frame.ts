// Rámeček výkresu (připomínka uživatele 2026-12-13): okraje zvlášť nahoře / dole / vlevo / vpravo, pero čáry
// rámečku a ořez listu. Nastavení patří výkresu (šablonu výkresů zatím nemáme); jeden příkaz nastaví víc výkresů
// najednou. Razítko se drží pravého dolního rohu rámečku, kresby pohledů stojí.
import type { Id } from '../../ids/index.ts';
import { frameRect, sheetFrame } from '../../sheet/formats.ts';
import type { SheetFrame } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putSheet, sheetOf } from './common.ts';

const MARGIN = (side: string) => S.number(`okraj ${side} (mm od kraje listu)`, { minimum: 0, maximum: 100 });

interface FrameParams {
  sheetIds: Id[];
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  pen?: number | null;
  trimMarks?: boolean;
  visible?: boolean;
}

/** Nový rámeček: zadané hodnoty přepíšou uložené, pen null = pero z grafiky listu. */
function nextFrame(cur: SheetFrame, p: FrameParams): SheetFrame {
  const { pen: oldPen, hidden: wasHidden, ...old } = cur;
  const hidden = p.visible === undefined ? wasHidden : !p.visible;
  const pen = p.pen === undefined ? oldPen : (p.pen ?? undefined);
  const keys = ['top', 'bottom', 'left', 'right', 'trimMarks'] as const;
  const set = Object.fromEntries(keys.filter((k) => p[k] !== undefined).map((k) => [k, p[k]]));
  return { ...old, ...set, ...(pen !== undefined && { pen }), ...(hidden && { hidden }) };
}

export const sheetSetFrame = defineCommand<FrameParams>({
  name: 'sheet.setFrame',
  label: 'Rámeček výkresu',
  description:
    'Nastaví rámeček vybraných výkresů: okraje top / bottom / left / right (mm od kraje listu; výchozí 10, vlevo ' +
    '20 na vazbu), pen = číslo pera čáry rámečku (null = pero z grafiky listu), trimMarks = ořez listu (tenká ' +
    'čára na okraji papíru), visible: false = čára rámečku se nekreslí (okraje platí dál). Razítko se drží pravého dolního rohu rámečku. Stav ukáže sheet.drawings › frame.',
  group: 'Výkresy',
  params: S.object(
    {
      sheetIds: { type: 'array', items: S.id, minItems: 1 },
      top: MARGIN('nahoře'),
      bottom: MARGIN('dole'),
      left: MARGIN('vlevo'),
      right: MARGIN('vpravo'),
      pen: {
        oneOf: [{ type: 'integer', minimum: 1, maximum: 7 }, { type: 'null' }],
        description: 'pero čáry rámečku 1–7 (ISO 128); null = pero z grafiky listu',
      },
      trimMarks: { type: 'boolean' },
      visible: { type: 'boolean', description: 'kreslit čáru rámečku' },
    },
    ['sheetIds'],
  ),
  examples: [{ sheetIds: ['SHEET_ID'], left: 20, top: 10, bottom: 10, right: 10, trimMarks: true }],
  run(model, p) {
    let m = model;
    for (const id of p.sheetIds) {
      const sh = sheetOf(m, id);
      const next = nextFrame(sheetFrame(sh), p);
      const r = frameRect(sh.format, next);
      if (r.w < 50 || r.h < 50) fail('invalid', 'Okraje jsou na tento list moc velké – rámeček by zmizel');
      m = putSheet(m, { ...sh, frame: next });
    }
    return { model: m };
  },
});
