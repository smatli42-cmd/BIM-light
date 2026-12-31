// Zdroje výkazu „okna“ a „dveře“ (etapa 4, katalog okna-dveře 25, základ 8; zvlášť na pokyn uživatele
// 2026-12-26): jeden řádek = jedna instance (otvor s výplní). Výpis = zdroj seskupený podle značky typu. Mezi okna
// patří i střešní okna (source-roof-windows.ts) a balkonové dveře s HS portálem (window/describe.ts).
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { openingSillHeight } from '../dimension/opening-text.ts';
import type { Opening } from '../opening/types.ts';
import type { WindowType } from '../window/types.ts';
import { hardwareText } from '../window/hardware.ts';
import { allTags } from '../window/tags.ts';
import {
  doorFrameText,
  doorPassage,
  frameSize,
  handOf,
  isBalconyDoor,
  KIND_NAMES,
  operationCell,
  SHAPE_NAMES,
  thresholdText,
} from '../window/describe.ts';
import { long, num, text, type ScheduleSourceDef } from './fields.ts';
import { revealArea, revealAreas } from '../reveal/area.ts';
import { DOOR_PICTURE, WINDOW_PICTURE } from '../window/schedule-picture.ts';
import { groupNameOf } from './source-groups.ts';
import { shadingCell } from './source-shading.ts';
import { ROOF_FIELDS, roofWindowRows } from './source-roof-windows.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import { ELEMENT_CELL, RANK_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

/** Který výpis: okna (i balkonové dveře), nebo dveře. */
type List = 'windows' | 'doors';
const listOf = (t: WindowType): List => (t.kind === 'door' && !isBalconyDoor(t) ? 'doors' : 'windows');

function ofList(m: Model, o: Opening, list: List): boolean {
  const t = o.fill && m.windowTypes[o.fill.typeId];
  return !!t && listOf(t) === list;
}

function filtered(m: Model, def: ScheduleDef, list: List): Opening[] {
  const f = def.filter;
  return Object.values(m.openings).filter(
    (o) =>
      ofList(m, o, list) &&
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

/** Sloupce a seskupení výpisů (praxe viz STAV-okna-dvere, Výpis oken a výpis dveří). */
export const WINDOW_COLUMNS = [
  'mark',
  'type',
  'count',
  'hand',
  'size',
  'sill',
  'operation',
  'material',
  'glazing',
  'thermal',
  'hardware',
];
export const WINDOW_GROUPS = ['mark', 'type', 'size', 'sill', 'hand'];
export const DOOR_COLUMNS = [
  'mark',
  'type',
  'count',
  'hand',
  'size',
  'passage',
  'operation',
  'doorFrame',
  'threshold',
  'fire',
  'hardware',
];
export const DOOR_GROUPS = ['mark', 'type', 'size', 'hand'];

const HEAD = [
  text('mark', 'Značka'),
  text('tag', 'Označení'),
  text('kind', 'Druh'),
  long('type', 'Typ', 38),
  text('storey', 'Podlaží'),
  num('count', 'Počet', 'ks', 0),
  text('hand', 'L / P'),
  text('size', 'Otvor š × v'),
  text('frame', 'Rám š × v'),
  num('width', 'Šířka otvoru', 'mm', 0, false),
  num('height', 'Výška otvoru', 'mm', 0, false),
];
const TAIL = [
  text('security', 'Bezpečnost'),
  text('acoustic', 'Akustika'),
  text('lintel', 'Překlad'),
  text('shading', 'Stínění'),
  text('product', 'Výrobek'),
  long('note', 'Poznámka', 40),
  text('group', 'Skupina'),
  text('status', 'Stav'),
  text('variant', 'Varianta'),
  num('revealFinishExt', 'Povrch v ostění vně', 'm²', 2),
  num('revealFinishInt', 'Povrch v ostění uvnitř', 'm²', 2),
  num('revealInsulation', 'Zateplení v ostění', 'm²', 2),
];

export const WINDOWS_SOURCE: ScheduleSourceDef = {
  label: 'Okna',
  fields: [
    ...HEAD,
    num('sill', 'Parapet', 'mm', 0, false),
    text('shape', 'Tvar'),
    long('operation', 'Otevírání', 38),
    text('material', 'Materiál rámu'),
    text('color', 'Barva rámu'),
    long('glazing', 'Zasklení', 32),
    text('thermal', 'Uw'),
    long('hardware', 'Kování', 38),
    text('fire', 'Požární odolnost'),
    ...TAIL,
    ...ROOF_FIELDS,
  ],
  picture: WINDOW_PICTURE,
  defaultFields: WINDOW_COLUMNS,
  defaultGroupBy: WINDOW_GROUPS,
  defaultSortBy: 'mark',
  rows: (m, def) => [...wallRows(m, def, 'windows'), ...roofWindowRows(m, def)],
  values,
};

export const DOORS_SOURCE: ScheduleSourceDef = {
  label: 'Dveře',
  fields: [
    ...HEAD,
    num('passage', 'Průchod', 'mm', 0, false),
    num('sill', 'Parapet', 'mm', 0, false),
    text('shape', 'Tvar'),
    long('operation', 'Otevírání', 38),
    long('doorFrame', 'Zárubeň', 32),
    text('threshold', 'Práh'),
    text('material', 'Materiál rámu'),
    text('color', 'Barva rámu'),
    text('fire', 'Požární odolnost'),
    long('hardware', 'Kování', 38),
    long('glazing', 'Zasklení', 32),
    text('thermal', 'Ud'),
    ...TAIL,
  ],
  picture: DOOR_PICTURE,
  defaultFields: DOOR_COLUMNS,
  defaultGroupBy: DOOR_GROUPS,
  defaultSortBy: 'mark',
  rows: (m, def) => wallRows(m, def, 'doors'),
  values,
};

/** Jen střešní okna (předvolba Výpis střešních oken, návrh střešních oken 3.4). */
export const ROOF_WINDOWS_SOURCE: ScheduleSourceDef = {
  label: 'Střešní okna',
  fields: WINDOWS_SOURCE.fields,
  picture: WINDOW_PICTURE,
  rows: roofWindowRows,
};

function wallRows(m: Model, def: ScheduleDef, list: List): ScheduleRow[] {
  const all = values(m);
  return filtered(m, def, list).flatMap((o) => {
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
    [ELEMENT_CELL]: o.id,
    [RANK_CELL]: isBalconyDoor(t) ? 1 : 0,
    mark: t.mark,
    tag: tags.get(o.id) ?? '',
    kind: isBalconyDoor(t) ? 'balkonové dveře' : KIND_NAMES[t.kind],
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
    operation: operationCell(t),
    hand: handOf(t, fill),
    ...(t.kind === 'door' && { doorFrame: doorFrameText(t), threshold: thresholdText(t) }),
    material: t.frame.materialName,
    color: t.frame.color,
    product: t.props.product,
    hardware: hardwareText(t.hardware),
    lintel: t.props.lintel,
    shading: shadingCell(m, o),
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
