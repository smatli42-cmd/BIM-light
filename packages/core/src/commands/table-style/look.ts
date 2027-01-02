// Vzhled jednoho výkazu (maketa „Vzhled výkazu“): úprava se zapíše jako odchylka od stylu, kterou jde vrátit, nebo
// uložit do stylu (style.ts). Tažení hrany v náhledu = jedno volání na konci tahu, tedy jeden krok Zpět.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { ScheduleDef } from '../../schedule/types.ts';
import { scheduleTable } from '../../schedule/table.ts';
import { widthsForTotal } from '../../sheet/schedule-width.ts';
import { changedStyle, forSource, type TableChange } from '../../table-style/change.ts';
import {
  lookFor,
  scheduleBaseStyle,
  scheduleStyle,
  tableStyleOf,
  withScheduleLook,
} from '../../table-style/resolve.ts';
import {
  PICTURE_COLUMN,
  type TableColumnLook,
  type TablePatch,
  type TableStyle,
} from '../../table-style/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkedColumns, COLUMNS_PARAM, LOOK_LIMITS, LOOK_PARAMS } from './schema.ts';

const GROUP = 'Výkazy';

export const scheduleOf = (m: Model, id: Id): ScheduleDef =>
  m.schedules[id] ?? fail('not-found', `Výkaz ${id} neexistuje`);

export const styleOf = (m: Model, id: Id): TableStyle =>
  tableStyleOf(m, id) ?? fail('not-found', `Styl tabulky ${id} neexistuje (tableStyle.list)`);

export const putSchedule = (m: Model, def: ScheduleDef): Model => ({
  ...m,
  schedules: { ...m.schedules, [def.id]: def },
});

/** Výkaz `def` se vzhledem `style` (odchylka od stylu, který má). */
const styled = (m: Model, def: ScheduleDef, style: TableStyle): Model =>
  putSchedule(m, withScheduleLook(def, lookFor(scheduleBaseStyle(m, def), style)));

interface LookParams extends TableChange {
  scheduleId: Id;
  totalWidth?: number;
  fitText?: boolean;
}

/** Šířky všech sloupců: podle textu, nebo na celkovou šířku. */
function allWidths(m: Model, def: ScheduleDef, p: LookParams): TablePatch['columns'] {
  if (!p.fitText && p.totalWidth === undefined) return undefined;
  const keys = [...def.fields, ...(scheduleTable(m, def.id)?.picture ? [PICTURE_COLUMN] : [])];
  if (p.fitText) return Object.fromEntries(keys.map((k) => [k, { width: null }]));
  const widths = widthsForTotal(m, def.id, p.totalWidth ?? 0);
  if (!widths) return fail('invalid', 'Celkovou šířku má jen výkaz v podobě tabulky');
  return Object.fromEntries(Object.entries(widths).map(([k, width]) => [k, { width }]));
}

export const scheduleSetLook = defineCommand<LookParams>({
  name: 'schedule.setLook',
  label: 'Vzhled výkazu',
  description:
    'Změní vzhled jednoho výkazu (jen zadané): písmo částí (parts: title, head, side = první sloupec, row, group, ' +
    'total), čáry (lines: outer obrys, head pod záhlavím, side vedle prvního sloupce, col, row, total nad součtem), výšky řádků, šířky sloupců ' +
    '(columns, totalWidth = celková šířka, fitText = všechny podle textu), okraj, podbarvení, název. Delší text se zalomí a řádek naroste. ' +
    'Zapíše se jako odchylka od stylu výkazu; styl pro víc výkazů změní tableStyle.save nebo tableStyle.update.',
  group: GROUP,
  params: S.object(
    {
      scheduleId: S.id,
      ...LOOK_PARAMS,
      columns: COLUMNS_PARAM,
      totalWidth: S.number('celková šířka tabulky (mm); 180 = jako razítko', LOOK_LIMITS.total),
      fitText: { type: 'boolean', description: 'šířky všech sloupců podle textu' },
    },
    ['scheduleId'],
  ),
  examples: [
    { scheduleId: 'schedule-rooms', parts: { head: { fill: '#dde3e8', bold: true } } },
    { scheduleId: 'schedule-rooms', linePreset: 'horizontal', columns: { name: { width: 40 } } },
    { scheduleId: 'schedule-doors', totalWidth: 180 },
  ],
  run(model, p) {
    const { scheduleId, totalWidth, fitText, columns, ...change } = p;
    const def = scheduleOf(model, scheduleId);
    if (Object.keys(change).length === 0 && !columns && !fitText && totalWidth === undefined)
      fail('invalid-params', 'Zadej, co se má na vzhledu změnit');
    const own = checkedColumns(def.source, columns);
    // Celková šířka se počítá až z tabulky po ostatních změnách (jiné písmo = jiné šířky).
    const next = changedStyle(scheduleStyle(model, def), {
      ...change,
      columns: forSource(def.source, own) ?? {},
    });
    const m = styled(model, def, next);
    const widths = allWidths(m, scheduleOf(m, def.id), p);
    if (!widths) return { model: m };
    return { model: styled(m, def, changedStyle(next, { columns: forSource(def.source, widths) ?? {} })) };
  },
});

/** Nadpisy a desetinná místa patří obsahu výkazu: jiný styl je nezahodí. */
function content(style: TableStyle, source: string): TablePatch['columns'] {
  const own = ([k, c]: [string, TableColumnLook]) => {
    const kept = {
      ...(c.label !== null && { label: c.label }),
      ...(c.decimals !== null && { decimals: c.decimals }),
    };
    return k.startsWith(`${source}:`) && Object.keys(kept).length ? [[k, kept] as const] : [];
  };
  return Object.fromEntries(Object.entries(style.columns).flatMap(own));
}

export const scheduleSetStyle = defineCommand<{ scheduleIds: Id[]; styleId: Id }>({
  name: 'schedule.setStyle',
  label: 'Použít styl tabulky',
  description:
    'Dá výkazům styl tabulky (tableStyle.list). Dosavadní odchylky vzhledu zmizí, vlastní nadpisy a desetinná ' +
    'místa sloupců zůstanou. Styl „tabulka-vychozi“ = vzhled bez stylu.',
  group: GROUP,
  params: S.object(
    { scheduleIds: { type: 'array', items: S.id, minItems: 1, description: 'výkazy' }, styleId: S.id },
    ['scheduleIds', 'styleId'],
  ),
  examples: [{ scheduleIds: ['schedule-rooms', 'schedule-doors'], styleId: 'tabulka-tmave-zahlavi' }],
  run(model, p) {
    const base = styleOf(model, p.styleId);
    const set = (m: Model, id: Id) => {
      const def = scheduleOf(m, id);
      const columns = content(scheduleStyle(m, def), def.source) ?? {};
      return putSchedule(m, withScheduleLook(def, lookFor(base, changedStyle(base, { columns }))));
    };
    return { model: p.scheduleIds.reduce(set, model) };
  },
});

export const scheduleResetLook = defineCommand<{ scheduleId: Id }>({
  name: 'schedule.resetLook',
  label: 'Vrátit vzhled podle stylu',
  description: 'Zahodí odchylky výkazu, tabulka zase vypadá přesně podle svého stylu.',
  group: GROUP,
  params: S.object({ scheduleId: S.id }, ['scheduleId']),
  examples: [{ scheduleId: 'schedule-rooms' }],
  run(model, p) {
    const def = scheduleOf(model, p.scheduleId);
    return { model: styled(model, def, scheduleBaseStyle(model, def)) };
  },
});
