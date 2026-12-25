// Výkres situace (navrh-situace 6.7): list s pohledem přes celé pole, legenda nad razítkem a v ní uvedení zdroje.
import { DEFAULT_FILTER, type ScheduleDef } from '../../schedule/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { folderPreset, sheetNumber } from '../../sheet/folders.ts';
import type { Sheet } from '../../sheet/types.ts';
import { planOf } from '../../site-plan/backdrops.ts';
import { siteSheetOf } from '../../site-plan/sheets.ts';
import type { View } from '../../view/types.ts';
import { S } from '../schema.ts';
import { putSheet } from '../sheet/common.ts';
import { sheetFolderCreate } from '../sheet/folder.ts';
import { newSheet } from '../sheet/sheet.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { laidOut } from './refit.ts';
import { GROUP, siteViewOf } from './view.ts';

/** Složka Situační výkresy (C): první taková v projektu, jinak nová. */
export function situationFolder(m: Model, ctx: CommandContext): { model: Model; id: Id } {
  const prefix = folderPreset('situace')?.prefix;
  const own = Object.values(m.sheetFolders).find((f) => f.prefix === prefix);
  if (own) return { model: m, id: own.id };
  const { model, created } = sheetFolderCreate.run(m, { preset: 'situace' }, ctx);
  return { model, id: created?.[0] as Id };
}

/** Legenda pohledu: už založená, nebo nová. */
function legendFor(m: Model, view: View, ctx: CommandContext): { model: Model; id: Id } {
  const own = Object.values(m.schedules).find(
    (d) => d.source === 'site-legend' && d.filter.viewId === view.id,
  );
  if (own) return { model: m, id: own.id };
  const def: ScheduleDef = {
    id: ctx.newId(),
    name: `Legenda – ${view.name}`,
    source: 'site-legend',
    fields: ['label'],
    groupBy: [],
    itemize: true,
    sortBy: 'order',
    filter: { ...DEFAULT_FILTER, viewId: view.id },
    minOpeningArea: 0,
  };
  return { model: { ...m, schedules: { ...m.schedules, [def.id]: def } }, id: def.id };
}

const NOWHERE = { anchor: { x: 0, y: 0 }, at: { x: 0, y: 0 }, showTitle: false };

export const situaceCreateSheet = defineCommand<{ viewId: Id }>({
  name: 'situace.createSheet',
  label: 'Výkres situace',
  description:
    'Založí výkres podle předvolby pohledu Situace (situace.applyPreset): list C.1 nebo C.2 formátu A3, C.3 formátu A2 ' +
    've složce Situační výkresy, pohled přes celé pole a nad razítkem legenda viditelných podkladů s uvedením zdroje.',
  group: GROUP,
  params: S.object({ viewId: S.id }, ['viewId']),
  run(model, p, ctx) {
    const view = siteViewOf(model, p.viewId);
    const key = planOf(view).preset ?? fail('invalid', 'Pohled nemá předvolbu výkresu (situace.applyPreset)');
    const kind = siteSheetOf(key);
    const folder = situationFolder(model, ctx);
    const legend = legendFor(folder.model, view, ctx);
    const m = legend.model;
    const taken = Object.values(m.sheets).some((s) => sheetNumber(m, s) === kind.mark);
    const sheet: Sheet = {
      ...newSheet(m, ctx.newId(), folder.id, kind.format, kind.title),
      ...(!taken && { number: kind.mark }),
    };
    const drawings = [
      { id: ctx.newId(), source: { kind: 'view' as const, id: view.id }, ...NOWHERE },
      { id: ctx.newId(), source: { kind: 'schedule' as const, id: legend.id }, ...NOWHERE },
    ];
    const done = laidOut(m, { ...sheet, drawings }, view);
    const created = [sheet.id, ...drawings.map((d) => d.id), ...(m.schedules === model.schedules ? [] : [legend.id])]; // prettier-ignore
    return { model: putSheet(m, done), created };
  },
});
