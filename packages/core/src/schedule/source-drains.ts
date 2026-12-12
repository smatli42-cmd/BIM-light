// Vpusti plochých střech ve výkazu (STAV-plocha-strecha P3, akceptační list 1): řádek = vpusť se značkou
// typu, druhem a DN; předvolba „Výpis vpustí“ je seskupí podle typu a sečte kusy. Vpusť bez typu má
// značku „bez typu“ a své DN.
import { drainDiameter } from '../flat-roof/check.ts';
import { DRAIN_KIND_NAMES, type Drain } from '../flat-roof/types.ts';
import type { Model } from '../model/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

function filtered(m: Model, def: ScheduleDef): Drain[] {
  const f = def.filter;
  return Object.values(m.drains).filter(
    (d) =>
      (!f.storeyIds.length || f.storeyIds.includes(d.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(d.status)) &&
      (f.variants === 'all' || d.variant.kind === 'main'),
  );
}

function row(m: Model, d: Drain): ScheduleRow {
  const t = d.typeId ? m.drainTypes[d.typeId] : undefined;
  return {
    mark: t?.name ?? 'bez typu',
    kind: t ? DRAIN_KIND_NAMES[t.kind] : '',
    diameter: drainDiameter(m, d),
    storey: m.storeys[d.storeyId]?.name ?? '',
    count: 1,
    status: STATUS_LABELS[d.status],
    variant: variantLabel(m, d),
  };
}

export const DRAINS_SOURCE: ScheduleSourceDef = {
  label: 'Vpusti',
  fields: [
    text('mark', 'Značka'),
    text('kind', 'Druh'),
    num('diameter', 'DN', 'mm', 0, false),
    text('storey', 'Podlaží'),
    num('count', 'Počet', 'ks', 0),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  rows: (m, def) => filtered(m, def).map((d) => row(m, d)),
};
