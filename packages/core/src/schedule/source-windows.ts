// Zdroj výkazu „okna a dveře“ (etapa 4, katalog okna-dveře 25, základ 8): jeden řádek = jedna instance
// (otvor s výplní), i střešní okno (source-roof-windows.ts). Výpis oken a dveří = tento zdroj seskupený
// podle značky typu.
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { openingSillHeight } from '../dimension/opening-text.ts';
import type { Opening } from '../opening/types.ts';
import { hardwareText } from '../window/hardware.ts';
import { allTags } from '../window/tags.ts';
import {
  doorPassage,
  frameSize,
  handOf,
  KIND_NAMES,
  operationText,
  SHAPE_NAMES,
} from '../window/describe.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { revealArea, revealAreas } from '../reveal/area.ts';
import { groupNameOf } from './source-groups.ts';
import { ROOF_FIELDS, roofWindowRows } from './source-roof-windows.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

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

/**
 * Hodnoty oken a dveří ve stěnách podle id: řádek výkazu i popiska čtou totéž. Počítají se až na dotaz, jednou
 * pro model – kresba podlaží nečeká na ostatní podlaží a vadný otvor nesebere popisky ostatním.
 */
const values = modelMemo(
  () => '',
  (m) => {
    const tags = allTags(m);
    const done = new Map<Id, ScheduleRow | undefined>();
    const get = (id: Id) => {
      if (!done.has(id)) done.set(id, rowOf(m, m.openings[id], tags));
      return done.get(id);
    };
    return { get };
  },
);

export const WINDOWS_SOURCE: ScheduleSourceDef = {
  label: 'Okna a dveře',
  fields: [
    text('mark', 'Značka'),
    text('tag', 'Označení'),
    text('kind', 'Druh'),
    text('type', 'Typ'),
    text('storey', 'Podlaží'),
    num('count', 'Počet', 'ks', 0),
    text('size', 'Otvor š × v'),
    text('frame', 'Rám š × v'),
    num('width', 'Šířka otvoru', 'mm', 0, false),
    num('height', 'Výška otvoru', 'mm', 0, false),
    num('passage', 'Průchod', 'mm', 0, false),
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
    num('revealFinishExt', 'Povrch v ostění vně', 'm²', 2),
    num('revealFinishInt', 'Povrch v ostění uvnitř', 'm²', 2),
    num('revealInsulation', 'Zateplení v ostění', 'm²', 2),
    ...ROOF_FIELDS,
  ],
  rows: (m, def) => [...wallRows(m, def), ...roofWindowRows(m, def)],
  values,
};

/** Jen střešní okna (předvolba Výpis střešních oken, návrh střešních oken 3.4). */
export const ROOF_WINDOWS_SOURCE: ScheduleSourceDef = {
  label: 'Střešní okna',
  fields: WINDOWS_SOURCE.fields,
  rows: roofWindowRows,
};

function wallRows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const all = values(m);
  return filtered(m, def).flatMap((o) => {
    const row = all.get(o.id);
    return row ? [row] : [];
  });
}

function rowOf(m: Model, o: Opening | undefined, tags: ReturnType<typeof allTags>): ScheduleRow | undefined {
  const fill = o?.fill;
  const t = fill && m.windowTypes[fill.typeId];
  if (!o || !t) return undefined;
  const fr = frameSize(t);
  const reveal = revealAreas(m, o);
  const m2 = (kind: 'finish' | 'insulation', side: 'exterior' | 'interior') =>
    revealArea(reveal, kind, side) / 1e6;
  return {
    mark: t.mark,
    tag: tags.get(o.id) ?? '',
    kind: KIND_NAMES[t.kind],
    type: t.name,
    storey: m.storeys[o.storeyId]?.name ?? '',
    count: 1,
    size: `${Math.round(o.width)} × ${Math.round(o.height)}`,
    frame: `${Math.round(fr.width)} × ${Math.round(fr.height)}`,
    width: o.width,
    height: o.height,
    passage: t.kind === 'door' ? doorPassage(o.width, t) : '',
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
    revealFinishExt: m2('finish', 'exterior'),
    revealFinishInt: m2('finish', 'interior'),
    revealInsulation: m2('insulation', 'exterior') + m2('insulation', 'interior'),
  };
}
