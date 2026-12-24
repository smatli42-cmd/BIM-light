// Legenda situace (navrh-situace 6.7): řádky podle toho, co je právě vidět v pohledu Situace z filtru `viewId`. Na
// výkres jde s barevnými vzorky a uvedením zdroje (sheet/legend-drawing.ts).
import type { Model } from '../model/types.ts';
import { siteLegend } from '../site-plan/legend.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

/** Pohled, ke kterému legenda patří; bez filtru první situace projektu. */
export function legendView(m: Model, def: Pick<ScheduleDef, 'filter'>) {
  const id = def.filter.viewId;
  const v = id ? m.views[id] : Object.values(m.views).find((x) => x.kind === 'site');
  return v?.kind === 'site' ? v : null;
}

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const v = legendView(m, def);
  return v ? siteLegend(m, v).map((r, order) => ({ label: r.label, order })) : [];
}

export const SITE_LEGEND_SOURCE: ScheduleSourceDef = {
  label: 'Legenda situace',
  fields: [text('label', 'Význam'), num('order', 'Pořadí', '', 0, false)],
  defaultFields: ['label'],
  defaultSortBy: 'order',
  rows,
};
