// Zdroj výkazu „okna a dveře“ (etapa 4, katalog okna-dveře 25, základ 8): jeden řádek = jedna instance
// (otvor s výplní), i střešní okno (source-roof-windows.ts). Výpis oken a dveří = tento zdroj seskupený
// podle značky typu.
import type { Model } from '../model/types.ts';
import { openingSillHeight } from '../dimension/opening-text.ts';
import type { Opening } from '../opening/types.ts';
import { hardwareText } from '../window/hardware.ts';
import { frameSize, handOf, KIND_NAMES, operationText, SHAPE_NAMES } from '../window/describe.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { groupNameOf } from './source-groups.ts';
import { ROOF_FIELDS, roofWindowRows } from './source-roof-windows.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef } from './types.ts';

function filtered(m: Model, def: ScheduleDef): Opening[] {
  const f = def.filter;
  return Object.values(m.openings).filter(
    (o) =>
      !!o.fill &&
      !!m.windowTypes[o.fill.typeId] &&
      (!f.storeyIds.length || f.storeyIds.includes(o.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(o.status)) &&
      (f.variants === 'all' || o.variant.kind === 'main'),
  );
}

export const WINDOWS_SOURCE: ScheduleSourceDef = {
  label: 'Okna a dveře',
  fields: [
    text('mark', 'Značka'),
    text('kind', 'Druh'),
    text('type', 'Typ'),
    text('storey', 'Podlaží'),
    num('count', 'Počet', 'ks', 0),
    text('size', 'Otvor š × v'),
    text('frame', 'Rám š × v'),
    num('width', 'Šířka otvoru', 'mm', 0, false),
    num('height', 'Výška otvoru', 'mm', 0, false),
    num('sill', 'Parapet', 'mm', 0, false),
    text('shape', 'Tvar'),
    text('operation', 'Otevírání'),
    text('hand', 'L / P'),
    text('material', 'Materiál rámu'),
    text('color', 'Barva rámu'),
    text('product', 'Výrobek'),
    text('hardware', 'Kování'),
    text('lintel', 'Překlad'),
    text('glazing', 'Zasklení'),
    text('thermal', 'Uw'),
    text('fire', 'Požární odolnost'),
    text('security', 'Bezpečnost'),
    text('acoustic', 'Akustika'),
    text('note', 'Poznámka'),
    text('group', 'Skupina'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    ...ROOF_FIELDS,
  ],
  rows: (m, def) => [...wallRows(m, def), ...roofWindowRows(m, def)],
};

/** Jen střešní okna (předvolba Výpis střešních oken, návrh střešních oken 3.4). */
export const ROOF_WINDOWS_SOURCE: ScheduleSourceDef = {
  label: 'Střešní okna',
  fields: WINDOWS_SOURCE.fields,
  rows: roofWindowRows,
};

function wallRows(m: Model, def: ScheduleDef) {
  return filtered(m, def).map((o) => {
    const fill = o.fill as NonNullable<Opening['fill']>;
    const t = m.windowTypes[fill.typeId] as NonNullable<Model['windowTypes'][string]>;
    const fr = frameSize(t);
    return {
      mark: t.mark,
      kind: KIND_NAMES[t.kind],
      type: t.name,
      storey: m.storeys[o.storeyId]?.name ?? '',
      count: 1,
      size: `${Math.round(o.width)} × ${Math.round(o.height)}`,
      frame: `${Math.round(fr.width)} × ${Math.round(fr.height)}`,
      width: o.width,
      height: o.height,
      sill: Math.round(openingSillHeight(m, o) * 10) / 10,
      shape: SHAPE_NAMES[t.shape.kind],
      operation: operationText(t),
      hand: handOf(t, fill),
      material: t.frame.materialName,
      color: t.frame.color,
      product: t.props.product,
      hardware: hardwareText(t.hardware),
      lintel: t.props.lintel,
      glazing: t.props.glazing,
      thermal: t.props.thermal,
      fire: t.props.fire,
      security: t.props.security,
      acoustic: t.props.acoustic,
      note: t.props.note,
      group: groupNameOf(m, o.id),
      status: STATUS_LABELS[o.status],
      variant: variantLabel(m, o),
    };
  });
}
