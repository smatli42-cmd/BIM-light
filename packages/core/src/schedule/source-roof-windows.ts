// Střešní okna ve výpisu oken (návrh střešních oken 3.4, E3): řádek = střešní okno (otvor ve střeše s výplní).
// Druh „střešní“, SH a HH nad podlažím, kód, ovládání, lemování a sklon střechy. Zdroj „Střešní okna“
// (předvolba Výpis střešních oken) bere jen je, zdroj „Okna a dveře“ je přidá k oknům ve stěně.
import type { Model } from '../model/types.ts';
import { roofWindowHead } from '../roof-window/checks.ts';
import { roofWindowFrame } from '../roof-window/frame.ts';
import { allSlabOpenings } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { hardwareText } from '../window/hardware.ts';
import { frameSize, handOf, operationCell, SHAPE_NAMES } from '../window/describe.ts';
import type { WindowType } from '../window/types.ts';
import { num, text } from './fields.ts';
import { groupNameOf } from './source-groups.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import { ELEMENT_CELL, RANK_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

export const ROOF_FIELDS = [
  text('code', 'Kód'),
  text('control', 'Ovládání'),
  text('flashing', 'Lemování'),
  num('slope', 'Sklon střechy', '°', 0, false),
  num('head', 'Horní hrana', 'mm', 0, false),
];

const CONTROL = { top: 'madlo nahoře', bottom: 'klika dole' } as const;
const FLASHING = { profiled: 'profilované', flat: 'ploché', none: 'bez' } as const;

function filtered(m: Model, def: ScheduleDef): SlabOpening[] {
  const f = def.filter;
  return allSlabOpenings(m).filter(
    (o) =>
      !!o.roofPlace &&
      !!o.fill &&
      !!m.windowTypes[o.fill.typeId]?.roof &&
      (!f.storeyIds.length || f.storeyIds.includes(o.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(o.status)) &&
      (f.variants === 'all' || o.variant.kind === 'main'),
  );
}

/** Údaje typu společné s okny ve stěně (rám, otevírání, vlastnosti). */
function typeCells(t: WindowType, mirror: boolean): ScheduleRow {
  const fr = frameSize(t);
  return {
    mark: t.mark,
    type: t.name,
    frame: `${Math.round(fr.width)} × ${Math.round(fr.height)}`,
    shape: SHAPE_NAMES[t.shape.kind],
    operation: operationCell(t),
    hand: handOf(t, { mirror }),
    material: t.frame.materialName,
    color: t.frame.color,
    product: t.props.product,
    hardware: hardwareText(t.hardware),
    glazing: t.props.glazing,
    thermal: t.props.thermal,
    note: t.props.note,
  };
}

function row(m: Model, o: SlabOpening): ScheduleRow[] {
  const p = o.roofPlace;
  const f = roofWindowFrame(m, o);
  const t = o.fill ? m.windowTypes[o.fill.typeId] : undefined;
  if (!p || !f || !t?.roof || !o.fill) return [];
  return [
    {
      [ELEMENT_CELL]: o.id,
      [RANK_CELL]: 0,
      ...typeCells(t, o.fill.mirror),
      tag: o.fill.tag ?? '',
      kind: 'střešní',
      storey: m.storeys[o.storeyId]?.name ?? '',
      count: 1,
      size: `${Math.round(p.width)} × ${Math.round(p.height)}`,
      width: p.width,
      height: p.height,
      sill: p.sill,
      code: t.roof.code,
      control: CONTROL[t.roof.control],
      flashing: FLASHING[t.roof.flashing],
      slope: f.roof.edges[p.edge]?.slope ?? 0,
      head: roofWindowHead(m, f, o, p),
      group: groupNameOf(m, o.id),
      status: STATUS_LABELS[o.status],
      variant: variantLabel(m, o),
    },
  ];
}

export const roofWindowRows = (m: Model, def: ScheduleDef): ScheduleRow[] =>
  filtered(m, def).flatMap((o) => row(m, o));
