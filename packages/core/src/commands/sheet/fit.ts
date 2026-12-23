// Nejmenší formát výkresu (návrh výkresových listů 3.7, V3 bod 11): formát z tabulky, do kterého se vejde
// obsah; kresby a 2D kresba výkresu drží polohu vůči pravému dolnímu rohu rámečku. Jeden krok Zpět.
import { translateShape } from '../../drafting/transform.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { frameRect, sheetFrame } from '../../sheet/formats.ts';
import { smallestFormat } from '../../sheet/fit-format.ts';
import { symbolsOf } from '../../symbol/draw.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { exactDrawings } from '../../view-3d-drawing/source.ts';
import { putSheet, sheetOf } from './common.ts';

/** 2D kresba a značky výkresu posunuté vodorovně o `dx` (mm papíru). */
function shiftDrafts(m: Model, sheetId: Id, dx: number): Model {
  const drafts = { ...m.drafts };
  for (const d of paperDrafts(m, 'sheet', sheetId))
    drafts[d.id] = { ...d, shape: translateShape(d.shape, { x: dx, y: 0 }) };
  const symbols = { ...m.symbols };
  for (const s of symbolsOf(m, { kind: 'sheet', sheetId }))
    symbols[s.id] = { ...s, at: { x: s.at.x + dx, y: s.at.y } };
  return { ...m, drafts, symbols };
}

export const sheetFitFormat = defineCommand<{ sheetId: Id }>({
  name: 'sheet.fitFormat',
  label: 'Nejmenší formát',
  description:
    'Zvolí nejmenší formát z tabulky (A4 → A0, pak A4×n; nejdřív v dnešní orientaci), do kterého se vejdou ' +
    'kresby s titulky, texty a razítko. Obsah drží polohu vůči pravému dolnímu rohu rámečku. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id }, ['sheetId']),
  examples: [{ sheetId: 'SHEET_ID' }],
  run(model, { sheetId }) {
    const sheet = sheetOf(model, sheetId);
    const f =
      exactDrawings(() => smallestFormat(model, sheetId)) ??
      fail('invalid', 'Obsah se nevejde ani do největšího formátu');
    if (f.key === sheet.format.key && f.landscape === sheet.format.landscape)
      fail('invalid', 'Výkres už má nejmenší formát');
    const a = frameRect(sheet.format, sheetFrame(sheet));
    const b = frameRect(f, sheetFrame(sheet));
    const dx = b.x + b.w - (a.x + a.w);
    const drawings = sheet.drawings.map((d) => ({ ...d, at: { x: d.at.x + dx, y: d.at.y } }));
    const m = putSheet(model, { ...sheet, format: f, drawings });
    return { model: dx ? shiftDrafts(m, sheetId, dx) : m };
  },
});
