// Ořez kresby na výkrese (připomínka k V2, výkres pro truhláře): úchopy rámečku kresby nastaví výřez kresby
// v souřadnicích pohledu; null = celý pohled. Platí pro všechny druhy kreseb (půdorys, řez, pohled, výkres
// obkladu, pohledy atypu skříně). Obsah se nehne (anchor a at zůstanou), mění se jen rámeček.
import type { Id } from '../../ids/index.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { sourceExists } from '../../sheet/source.ts';
import type { SheetDrawing } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putSheet, sheetOf } from './common.ts';
import { drawingOf, withDrawing } from './place.ts';

type Crop = { min: Vec2; max: Vec2 };

export const sheetCropDrawing = defineCommand<{ sheetId: Id; drawingId: Id; crop: Crop | null }>({
  name: 'sheet.cropDrawing',
  label: 'Oříznout kresbu',
  description:
    'Ořízne kresbu na výkrese: crop = obdélník v mm pohledu (min, max; dotaz sheet.drawings › box ukáže ' +
    'celý rozsah pohledu), null = bez ořezu. Obsah zůstane na místě, mění se jen rámeček.',
  group: 'Výkresy',
  params: S.object(
    {
      sheetId: S.id,
      drawingId: S.id,
      crop: { oneOf: [S.object({ min: S.point, max: S.point }, ['min', 'max']), { type: 'null' }] },
    },
    ['sheetId', 'drawingId', 'crop'],
  ),
  examples: [
    {
      sheetId: 'SHEET_ID',
      drawingId: 'DRAWING_ID',
      crop: { min: { x: 0, y: 0 }, max: { x: 6000, y: 4000 } },
    },
  ],
  run(model, p) {
    const s = sheetOf(model, p.sheetId);
    const { crop: _old, ...rest } = drawingOf(s, p.drawingId);
    const c = p.crop;
    if (c && !sourceExists(model, rest.source))
      fail('invalid', 'Pohled kresby chybí – kresbu nejde oříznout');
    if (c && !(c.max.x - c.min.x > 1 && c.max.y - c.min.y > 1))
      fail('invalid', 'Ořez musí mít kladnou šířku i výšku (max větší než min)');
    const d: SheetDrawing = c ? { ...rest, crop: { min: c.min, max: c.max } } : rest;
    return { model: putSheet(model, withDrawing(s, d)) };
  },
});
