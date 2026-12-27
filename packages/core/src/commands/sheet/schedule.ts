// Výkaz na výkresy: rozloží výkaz na tolik listů, kolik potřebuje (sloupce tabulky nebo řady karet vedle razítka
// či nad ním), a úprava lomení výkazu, který už na výkrese je. Jeden krok Zpět.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { ScheduleDef } from '../../schedule/types.ts';
import { boxCenter } from '../../sheet/layout.ts';
import { FEW_SHEETS, SCHEDULE_FORMATS, schedulePages, type SchedulePages } from '../../sheet/schedule-fit.ts';
import { missingPages, placedParts } from '../../sheet/schedule-paging.ts';
import { sourceBox, type Box } from '../../sheet/source.ts';
import type { ScheduleLayout, Sheet, SheetDrawing, SheetFormat, SheetSource } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkFormat, folderParam, FORMAT_SCHEMA, putSheet, sheetOf } from './common.ts';
import { drawingOf, withDrawing } from './place.ts';
import { newSheet } from './sheet.ts';

/** Název dalšího listu výkazu a titulek kresby na něm. */
const next = (name: string, i: number) => `${name} – pokračování${i > 1 ? ` ${i}` : ''}`;

/** Rozložení na zadaný formát, nebo na nejmenší, kde výkaz zabere nejvýš dva listy (jinak nejmíň listů). */
function fitPages(m: Model, id: Id, format: SheetFormat | undefined) {
  const fits = (format ? [format] : SCHEDULE_FORMATS).flatMap((f) => {
    const pages = schedulePages(m, id, newSheet(m, '', null, f));
    return pages ? [{ format: f, pages }] : [];
  });
  const count = (x: (typeof fits)[number]) => x.pages.count;
  const least = Math.min(...fits.map(count));
  const best = fits.find((x) => count(x) <= Math.max(FEW_SHEETS, least));
  if (best) return best;
  return fail('invalid', 'Výkaz se na zadaný formát nevejde – zvol větší list nebo menší měřítko obrázků');
}

/** Kresba výkazu levým horním rohem v rohu volného místa. */
function placed(
  m: Model,
  id: Id,
  source: SheetSource,
  area: SchedulePages['area'],
  title?: string,
): SheetDrawing {
  const box: Box = sourceBox(m, source) ?? { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } };
  const at = {
    x: area.x + (box.max.x - box.min.x) / 2,
    y: area.y + area.h - (box.max.y - box.min.y) / 2,
  };
  return { id, source, anchor: boxCenter(box), at, ...(title && { title }) };
}

interface Parts {
  readonly def: ScheduleDef;
  readonly folder: Id | null;
  readonly format: SheetFormat;
  readonly area: SchedulePages['area'];
  /** Které listy patří k sobě. */
  readonly set: Id | undefined;
  /** Části výkazu od–do (bez poslední). */
  readonly from: number;
  readonly to: number;
}

/** Založí výkres na každou část výkazu. */
function addSheets(model: Model, x: Parts, ctx: { newId(): Id }): { model: Model; created: Id[] } {
  let m = model;
  const created: Id[] = [];
  for (let page = x.from; page < x.to; page++) {
    const sheet = newSheet(m, ctx.newId(), x.folder, x.format, page ? next(x.def.name, page) : undefined);
    const layout: ScheduleLayout = { area: x.area, page, ...(x.set && { set: x.set }) };
    const source: SheetSource = { kind: 'schedule', id: x.def.id, layout };
    const title = page ? next('{Název pohledu}', page) : undefined;
    const drawing = placed(m, ctx.newId(), source, x.area, title);
    m = putSheet(m, { ...sheet, drawings: [drawing] });
    created.push(sheet.id, drawing.id);
  }
  return { model: m, created };
}

export const sheetPlaceSchedule = defineCommand<{
  scheduleId: Id;
  folderId?: Id | null;
  format?: SheetFormat;
}>({
  name: 'sheet.placeSchedule',
  label: 'Výkaz na výkresy',
  description:
    'Založí výkres s výkazem: dlouhá tabulka se zlomí do sloupců vedle sebe (karty do řad) a co se nevejde na jeden ' +
    'list, pokračuje na dalším. Bez format nejmenší z A3–A0, kde výkaz zabere nejvýš dva listy. Na výkres, který ' +
    'už existuje, dá výkaz sheet.place. Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ scheduleId: S.id, folderId: S.id, format: FORMAT_SCHEMA }, ['scheduleId']),
  examples: [
    { scheduleId: 'schedule-doors' },
    { scheduleId: 'schedule-windows', format: { key: 'A2', landscape: true } },
  ],
  run(model, p, ctx) {
    const def = model.schedules[p.scheduleId] ?? fail('not-found', `Výkaz ${p.scheduleId} neexistuje`);
    if (def.source === 'site-legend')
      fail('invalid', 'Legenda situace patří na výkres situace (sheet.place)');
    if (def.source === 'ceiling-legend')
      fail('invalid', 'Legenda podhledů patří na výkres podhledů (ceiling.createSheet, nebo sheet.place)');
    const folder = folderParam(model, p.folderId);
    const { format, pages } = fitPages(model, def.id, p.format && checkFormat(p.format));
    return addSheets(
      model,
      { def, folder, format, area: pages.area, set: ctx.newId(), from: 0, to: pages.count },
      ctx,
    );
  },
});

export const sheetContinueSchedule = defineCommand<{ sheetId: Id; drawingId: Id }>({
  name: 'sheet.continueSchedule',
  label: 'Další listy výkazu',
  description:
    'Výkaz rozložený příkazem sheet.placeSchedule narostl a na své listy se nevejde (na posledním stojí „Výkaz ' +
    'pokračuje“): založí chybějící listy se stejným formátem, složkou a místem. Stačí kterýkoli z jeho listů. ' +
    'Jeden krok Zpět.',
  group: 'Výkresy',
  params: S.object({ sheetId: S.id, drawingId: S.id }, ['sheetId', 'drawingId']),
  examples: [{ sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID' }],
  run(model, p, ctx) {
    const { source } = drawingOf(sheetOf(model, p.sheetId), p.drawingId);
    const def = model.schedules[source.id];
    const { area, set } = source.layout ?? {};
    const last = placedParts(model, source.layout).at(-1);
    if (!def || !area || !last) return fail('invalid', 'Kresba není výkaz rozložený na listy');
    const missing = missingPages(model, def.id, source.layout);
    if (!missing) fail('invalid', 'Výkaz se na své listy vejde');
    const { folderId, format } = last.sheet;
    const from = last.page + 1;
    return addSheets(model, { def, folder: folderId, format, area, set, from, to: from + missing }, ctx);
  },
});

/** Kresba po změně lomení drží levý horní roh na papíře. */
function relaid(m: Model, d: SheetDrawing, layout: ScheduleLayout): SheetDrawing {
  const source: SheetSource = { ...d.source, layout };
  const [a, b] = [sourceBox(m, d.source), sourceBox(m, source)];
  if (!a || !b) return { ...d, source };
  const corner = { x: d.at.x + a.min.x - d.anchor.x, y: d.at.y + a.max.y - d.anchor.y };
  const anchor = boxCenter(b);
  const at = { x: corner.x + anchor.x - b.min.x, y: corner.y + anchor.y - b.max.y };
  return { ...d, source, anchor, at };
}

export const sheetScheduleLayout = defineCommand<{
  sheetId: Id;
  drawingId: Id;
  columnHeight?: number | null;
  perRow?: number | null;
}>({
  name: 'sheet.scheduleLayout',
  label: 'Lomení výkazu na výkrese',
  description:
    'Jak se výkaz na výkrese láme: columnHeight = nejvyšší sloupec tabulky (mm papíru), delší pokračuje vedle, null = ' +
    'neláme se; perRow = kolik karet je v řadě, null = výchozí počet. Levý horní roh výkazu zůstane na místě.',
  group: 'Výkresy',
  params: S.object(
    {
      sheetId: S.id,
      drawingId: S.id,
      columnHeight: {
        oneOf: [S.number('nejvyšší sloupec (mm papíru)', { minimum: 30, maximum: 2000 }), { type: 'null' }],
      },
      perRow: { oneOf: [S.number('karet v řadě', { minimum: 1, maximum: 20 }), { type: 'null' }] },
    },
    ['sheetId', 'drawingId'],
  ),
  examples: [{ sheetId: 'SHEET_ID', drawingId: 'DRAWING_ID', columnHeight: 180 }],
  run(model, p) {
    const sheet: Sheet = sheetOf(model, p.sheetId);
    const d = drawingOf(sheet, p.drawingId);
    if (d.source.kind !== 'schedule') fail('invalid', 'Lámat jde jen výkaz');
    const old = d.source.layout;
    if (old?.area && placedParts(model, old).length > 1)
      fail(
        'invalid',
        'Výkaz pokračuje na dalších listech – lomení se mění novým umístěním výkazu na výkresy',
      );
    // Ruční lomení nahradí rozložení podle místa na listu.
    const height = p.columnHeight === undefined ? old?.columnHeight : p.columnHeight;
    const count = p.perRow === undefined ? old?.perRow : p.perRow;
    const layout = {
      ...(height && { columnHeight: height }),
      ...(count && { perRow: Math.round(count) }),
    };
    return { model: putSheet(model, withDrawing(sheet, relaid(model, d, layout))) };
  },
});

export const SHEET_SCHEDULE_COMMANDS = [
  sheetPlaceSchedule,
  sheetContinueSchedule,
  sheetScheduleLayout,
] as const;
