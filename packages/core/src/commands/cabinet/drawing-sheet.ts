// Výkres samotné skříně na listu (maketa-menu-nabytku, Kóty a výkres): půdorys, pohled A, řezy a legenda dílců vedle sebe na
// nejmenším formátu, kam se vejdou. Podruhé se list nezdvojí, jen se doplní pohledy, které na něm chybějí.
import { drawingSections, drawingSheetOf } from '../../cabinet/drawing-refs.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { drawingRect } from '../../sheet/layout.ts';
import type { SheetFormat, SheetSource } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand, type CommandContext } from '../types.ts';
import { putSheet, sheetOf } from '../sheet/common.ts';
import { sheetPlace } from '../sheet/place.ts';
import { sheetCreate } from '../sheet/sheet.ts';
import { cabinetCreateDrawingViews } from './drawing.ts';
import { cabinetOf, GROUP } from './shared.ts';

const FORMATS: readonly SheetFormat[] = (['A3', 'A2', 'A1', 'A0'] as const).map((key) => ({
  key,
  landscape: true,
}));

/** Pohledy výkresu skříně v pořadí na listu. */
function sources(m: Model, c: Cabinet): SheetSource[] {
  const d = c.drawing;
  const sections = drawingSections(m, c).map((id) => ({ kind: 'section' as const, id }));
  return [
    ...sections,
    ...(d?.planViewId && m.views[d.planViewId] ? [{ kind: 'view' as const, id: d.planViewId }] : []),
    ...(d?.legendId && m.schedules[d.legendId] ? [{ kind: 'schedule' as const, id: d.legendId }] : []),
  ];
}

/** Překrývají se na listu některé dvě kresby (volné místo se nenašlo)? */
function crowded(m: Model, sheetId: Id): boolean {
  const r = sheetOf(m, sheetId).drawings.map((d) => drawingRect(m, d));
  return r.some((a, i) =>
    r.slice(i + 1).some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h),
  );
}

function placeAll(m: Model, sheetId: Id, list: readonly SheetSource[], ctx: CommandContext) {
  const have = new Set(sheetOf(m, sheetId).drawings.map((d) => d.source.id));
  return list
    .filter((x) => !have.has(x.id))
    .reduce(
      (at, source) => {
        const r = sheetPlace.run(at.model, { sheetId, source }, ctx);
        return { model: r.model, created: [...at.created, ...(r.created ?? [])] };
      },
      { model: m, created: [] as Id[] },
    );
}

/** Nový list: nejmenší formát, na kterém se kresby nepřekryjí. */
function newDrawingSheet(m: Model, c: Cabinet, list: readonly SheetSource[], ctx: CommandContext) {
  const name = `${[c.mark, c.name].filter(Boolean).join(' ')} – výkres atypu`;
  const made = sheetCreate.run(m, { name, format: FORMATS[0] as SheetFormat }, ctx);
  const sheetId = made.created?.[0] as Id;
  let done = placeAll(made.model, sheetId, list, ctx);
  for (const format of FORMATS.slice(1)) {
    if (!crowded(done.model, sheetId)) break;
    done = placeAll(putSheet(made.model, { ...sheetOf(made.model, sheetId), format }), sheetId, list, ctx);
  }
  return { model: done.model, created: [sheetId, ...done.created] };
}

export const cabinetCreateDrawingSheet = defineCommand<{ cabinetId: Id }>({
  name: 'cabinet.createDrawingSheet',
  label: 'Výkres skříně na list',
  description:
    'Výkres jedné skříně na listu: založí chybějící pohledy (jako cabinet.createDrawingViews) a rozmístí pohled A, ' +
    'řezy, půdorys a legendu dílců na nový list nejmenšího formátu, kam se vejdou (A3 až A0). Když už list s pohledem ' +
    'A skříně existuje, jen na něj doplní, co chybí. Nový list je v created první; existující tam není, najde ho dotaz sheet.list.',
  group: GROUP,
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  examples: [{ cabinetId: 'cab1' }],
  run(model, { cabinetId }, ctx) {
    const views = cabinetCreateDrawingViews.run(model, { cabinetId }, ctx);
    const c = cabinetOf(views.model, cabinetId);
    const list = sources(views.model, c);
    const have = drawingSheetOf(views.model, c);
    const r = have ? placeAll(views.model, have, list, ctx) : newDrawingSheet(views.model, c, list, ctx);
    return { model: r.model, created: [...r.created, ...(views.created ?? [])] };
  },
});
