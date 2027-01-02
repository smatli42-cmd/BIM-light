// Titulek kresby na výkrese (připomínka uživatele 2026-12-12, sheet/title.ts): celý řádek titulku je text
// s poli ({Číslo kresby} {Název pohledu} {Měřítko}) – přepis jen pro kresbu, vzor pro výkres; poloha titulku
// vůči rámečku kresby (tah titulku); zobrazit / skrýt.
import type { Id } from '../../ids/index.ts';
import type { SheetDrawing, TitlePos } from '../../sheet/types.ts';
import { TITLE_FIELD_NAMES, titleHidden } from '../../sheet/title.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { putSheet, sheetOf } from './common.ts';
import { drawingOf, withDrawing } from './place.ts';

const FIELDS = TITLE_FIELD_NAMES.map((f) => `{${f}}`).join(', ');
const TEXT_OR_NULL: JsonSchema = { oneOf: [{ type: 'string' }, { type: 'null' }] };

export const sheetSetDrawingTitle = defineCommand<{
  sheetId: Id;
  drawingId: Id;
  title?: string | null;
  showTitle?: boolean;
}>({
  name: 'sheet.setDrawingTitle',
  label: 'Titulek kresby',
  description:
    `Titulek kresby: title = celý řádek jen pro tuto kresbu, text s poli ${FIELDS} (pole se dál počítají; ` +
    'null nebo prázdný = vzor výkresu), showTitle = zobrazit titulek.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id, title: TEXT_OR_NULL, showTitle: { type: 'boolean' } }, [
    'sheetId',
    'drawingId',
  ]),
  examples: [{ sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID', title: '{Název pohledu} – detail {Měřítko}' }],
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { title: old, showTitle: oldShow, ...rest } = drawingOf(s, p.drawingId);
    const title = p.title === undefined ? old : p.title?.trim() || undefined;
    const show = p.showTitle ?? oldShow;
    const d: SheetDrawing = { ...rest, ...(title ? { title } : {}) };
    // Zobrazený titulek se zapisuje, jen když ho jinak skryje styl výkazu.
    const keep = show === false || (show === true && titleHidden(model, d));
    return { model: putSheet(model, withDrawing(s, keep ? { ...d, showTitle: show } : d)) };
  },
});

const POS: JsonSchema = {
  oneOf: [
    S.object(
      {
        x: S.number('vodorovně od levého okraje kresby (mm papíru)'),
        y: S.number('svisle od dolního okraje kresby (mm papíru, záporné = pod kresbou)'),
        align: S.enumOf(['left', 'center'], 'left = titulek od bodu doprava, center = bod je střed titulku'),
      },
      ['x', 'y', 'align'],
    ),
    { type: 'null' },
  ],
};

export const sheetSetTitlePos = defineCommand<{ sheetId: Id; drawingId: Id; pos: TitlePos | null }>({
  name: 'sheet.setTitlePos',
  label: 'Poloha titulku',
  description:
    'Přesune titulek kresby: pos = bod čáry titulku vůči levému dolnímu rohu rámečku kresby (mm papíru) ' +
    'a zarovnání; null = výchozí poloha pod kresbou. Titulek jede s kresbou.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id, pos: POS }, ['sheetId', 'drawingId', 'pos']),
  examples: [{ sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID', pos: { x: 0, y: 8, align: 'left' } }],
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { titlePos: _old, ...rest } = drawingOf(s, p.drawingId);
    const d: SheetDrawing = p.pos
      ? { ...rest, titlePos: { x: p.pos.x, y: p.pos.y, align: p.pos.align } }
      : rest;
    return { model: putSheet(model, withDrawing(s, d)) };
  },
});

export const sheetSetTitleTemplate = defineCommand<{ sheetId: Id; template: string | null }>({
  name: 'sheet.setTitleTemplate',
  label: 'Vzor titulků výkresu',
  description:
    `Vzor titulků všech kreseb výkresu (kresba s vlastním titulkem ho přepíše): text s poli ${FIELDS}; ` +
    'null nebo prázdný = výchozí vzor z grafiky listu.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, template: TEXT_OR_NULL }, ['sheetId', 'template']),
  examples: [{ sheetId: 'SHEET_ID', template: '{Číslo kresby} – {Název pohledu}' }],
  run(model, p) {
    const { titleTemplate: _old, ...rest } = sheetOf(model, p.sheetId);
    const t = p.template?.trim();
    return { model: putSheet(model, t ? { ...rest, titleTemplate: t } : rest) };
  },
});

export const SHEET_TITLE_COMMANDS = [sheetSetDrawingTitle, sheetSetTitlePos, sheetSetTitleTemplate] as const;
