// Styly tabulek projektu: uložit vzhled výkazu do stylu (projeví se ve všech výkazech, které ho mají), založit nový,
// přejmenovat, upravit, smazat. Smazaný styl vzhled výkazů nezmění: nesou si ho dál jako odchylku.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { changedStyle, forSource, type TableChange } from '../../table-style/change.ts';
import { DEFAULT_TABLE_STYLE } from '../../table-style/presets.ts';
import {
  isOwnStyle,
  scheduleBaseStyle,
  schedulesWithStyle,
  scheduleStyle,
  tableStyles,
  withoutOwnStyle,
  withScheduleLook,
} from '../../table-style/resolve.ts';
import type { TableStyle } from '../../table-style/types.ts';
import { SCHEDULE_SOURCES, type ScheduleSource } from '../../schedule/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putSchedule, scheduleOf, styleOf } from './look.ts';
import { checkedColumns, COLUMNS_PARAM, LOOK_PARAMS } from './schema.ts';

const GROUP = 'Výkazy';
const NAME = { type: 'string', minLength: 1, maxLength: 60, description: 'název stylu' } as const;

const putStyle = (m: Model, s: TableStyle): Model => ({ ...m, tableStyles: { ...m.tableStyles, [s.id]: s } });

/** Název, který v projektu ani v programu jiný styl nemá. */
function checkedName(m: Model, name: string, own?: Id): string {
  const clean = name.trim();
  const key = (s: string) => s.toLocaleLowerCase('cs');
  if (tableStyles(m).some((s) => s.id !== own && key(s.name) === key(clean)))
    fail('invalid', 'Styl s tímto názvem už je, zvol jiný');
  return clean;
}

/** Výchozí vzhled se řídí grafikou listu a mají ho všechny výkazy bez stylu, proto se nemění. */
const notDefault = (id: Id) =>
  id === DEFAULT_TABLE_STYLE &&
  fail('invalid', 'Výchozí vzhled se nemění – ulož tabulku jako nový styl (tableStyle.create)');

export const tableStyleSave = defineCommand<{ scheduleId: Id }>({
  name: 'tableStyle.save',
  label: 'Uložit do stylu',
  description:
    'Uloží odchylky výkazu do jeho stylu: projeví se ve všech výkazech, které styl mají (kromě jejich vlastních ' +
    'odchylek). Šířky sloupců se ve stylu pamatují zvlášť pro každý druh výkazu.',
  group: GROUP,
  params: S.object({ scheduleId: S.id }, ['scheduleId']),
  examples: [{ scheduleId: 'schedule-rooms' }],
  run(model, p) {
    const def = scheduleOf(model, p.scheduleId);
    const base = scheduleBaseStyle(model, def);
    notDefault(base.id);
    const style = { ...scheduleStyle(model, def), id: base.id, name: base.name };
    return { model: putSchedule(putStyle(model, style), withScheduleLook(def, { styleId: base.id })) };
  },
});

export const tableStyleCreate = defineCommand<{ name: string; scheduleId?: Id; fromStyleId?: Id }>({
  name: 'tableStyle.create',
  label: 'Nový styl tabulky',
  description:
    'Založí styl ze vzhledu výkazu scheduleId (výkaz ho rovnou dostane), nebo jako kopii stylu fromStyleId. ' +
    'Vrátí id stylu.',
  group: GROUP,
  params: S.object({ name: NAME, scheduleId: S.id, fromStyleId: S.id }, ['name']),
  examples: [{ name: 'Kancelář', scheduleId: 'schedule-rooms' }],
  run(model, p, ctx) {
    if (!p.scheduleId === !p.fromStyleId)
      fail('invalid-params', 'Zadej právě jedno: scheduleId, nebo fromStyleId');
    const def = p.scheduleId ? scheduleOf(model, p.scheduleId) : null;
    const from = def ? scheduleStyle(model, def) : styleOf(model, p.fromStyleId ?? '');
    const style = { ...from, id: ctx.newId(), name: checkedName(model, p.name) };
    const m = putStyle(model, style);
    return {
      model: def ? putSchedule(m, withScheduleLook(def, { styleId: style.id })) : m,
      created: [style.id],
    };
  },
});

export const tableStyleUpdate = defineCommand<
  TableChange & { styleId: Id; name?: string; source?: ScheduleSource }
>({
  name: 'tableStyle.update',
  label: 'Upravit styl tabulky',
  description:
    'Přejmenuje styl (name, jen vlastní) nebo změní jeho vzhled ve všech výkazech, které ho mají; hodnoty jako ' +
    'schedule.setLook. columns platí pro druh výkazu source.',
  group: GROUP,
  params: S.object(
    {
      styleId: S.id,
      name: NAME,
      ...LOOK_PARAMS,
      source: S.enumOf(SCHEDULE_SOURCES, 'druh výkazu, kterému patří columns'),
      columns: COLUMNS_PARAM,
    },
    ['styleId'],
  ),
  examples: [
    { styleId: 'STYLE_ID', name: 'Kancelář 2027' },
    { styleId: 'tabulka-technicky', parts: { head: { font: 'Calibri' } } },
  ],
  run(model, { styleId, name, source, columns, ...change }) {
    notDefault(styleId);
    const style = styleOf(model, styleId);
    if (name !== undefined && !isOwnStyle(styleId))
      fail('invalid', 'Styl z programu přejmenovat nejde – založ z něj nový (tableStyle.create)');
    if (columns && !source) return fail('invalid-params', 'columns: chybí druh výkazu source');
    const own = source && columns ? (forSource(source, checkedColumns(source, columns)) ?? {}) : {};
    const next = changedStyle(style, { ...change, columns: own });
    return {
      model: putStyle(model, {
        ...next,
        name: name === undefined ? style.name : checkedName(model, name, styleId),
      }),
    };
  },
});

export const tableStyleDelete = defineCommand<{ styleId: Id }>({
  name: 'tableStyle.delete',
  label: 'Smazat styl tabulky',
  description:
    'Smaže vlastní styl. Výkazy, které ho měly, vypadají dál stejně, jen už na stylu nezávisí. U změněného stylu ' +
    'z programu vrátí jeho původní podobu (výkazy s ním se změní).',
  group: GROUP,
  params: S.object({ styleId: S.id }, ['styleId']),
  examples: [{ styleId: 'STYLE_ID' }],
  run(model, p) {
    notDefault(p.styleId);
    styleOf(model, p.styleId);
    if (!model.tableStyles[p.styleId]) fail('invalid', 'Styl z programu smazat nejde');
    const kept = isOwnStyle(p.styleId)
      ? schedulesWithStyle(model, p.styleId).reduce(
          (m, d) => putSchedule(m, withoutOwnStyle(model, d)),
          model,
        )
      : model;
    return { model: { ...kept, tableStyles: omitIds(model.tableStyles, [p.styleId]) } };
  },
});
