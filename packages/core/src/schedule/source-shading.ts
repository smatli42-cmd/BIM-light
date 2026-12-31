// Výpis stínění (docs/navrh-venkovni-zaluzie.md, příklad 9 a Výpis oken): řádek = okno se žaluzií, roletou nebo screenem.
// Míry jsou objednací – šířka mezi ostěním a výška i se svazkem; stejné kusy výpis sečte. Sloupec Stínění mají i okna.
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { shadingOf, SHADING_CONTROL_NAMES, SHADING_KIND_NAMES } from '../window/shading/describe.ts';
import { SHADING_MOUNT_NAMES, SHADING_RAIL_NAMES } from '../window/shading/describe.ts';
import type { ShadingBox } from '../window/shading/box.ts';
import { allTags } from '../window/tags.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { groupNameOf } from './source-groups.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import { ELEMENT_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

const mm = Math.round;
export const shadingSizeText = (b: ShadingBox) => `${mm(b.size.width)} × ${mm(b.size.height)}`;

/** Sloupec Stínění ve výpisu oken a dveří: „žaluzie Z-90“, prázdné = bez stínění. */
export function shadingCell(m: Model, o: Opening): string {
  const b = shadingOf(m, o);
  return b ? SHADING_KIND_NAMES[b.values.kind] : '';
}

function filtered(m: Model, def: ScheduleDef): Opening[] {
  const f = def.filter;
  return Object.values(m.openings).filter(
    (o) =>
      (!f.storeyIds.length || f.storeyIds.includes(o.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(o.status)) &&
      (f.variants === 'all' || o.variant.kind === 'main'),
  );
}

function row(m: Model, o: Opening, b: ShadingBox, tag: string): ScheduleRow {
  const v = b.values;
  const deep = b.depth[1] - b.depth[0];
  const { width, height } = b.size;
  return {
    [ELEMENT_CELL]: o.id,
    mark: (o.fill && m.windowTypes[o.fill.typeId]?.mark) ?? '',
    tag,
    kind: SHADING_KIND_NAMES[v.kind],
    size: shadingSizeText(b),
    width,
    height,
    area: (width * height) / 1e6,
    box: `${mm(b.length[1] - b.length[0])} × ${mm(b.height)} × ${mm(deep)}`,
    mount: SHADING_MOUNT_NAMES[b.mount],
    rails: SHADING_RAIL_NAMES[v.rails],
    color: v.colorRef,
    control: SHADING_CONTROL_NAMES[v.control],
    behind: (v.materialId && m.materials[v.materialId]?.name) || (b.cuts ? 'jako stěna' : ''),
    storey: m.storeys[o.storeyId]?.name ?? '',
    count: 1,
    group: groupNameOf(m, o.id),
    status: STATUS_LABELS[o.status],
    variant: variantLabel(m, o),
  };
}

export const SHADING_SOURCE: ScheduleSourceDef = {
  label: 'Stínění oken',
  fields: [
    text('mark', 'Značka okna'),
    text('tag', 'Označení'),
    text('kind', 'Druh'),
    text('size', 'Šířka × výška'),
    num('width', 'Šířka', 'mm', 0, false),
    num('height', 'Výška', 'mm', 0, false),
    num('area', 'Plocha', 'm²', 2),
    text('box', 'Kastlík d × v × h'),
    text('mount', 'Provedení'),
    text('rails', 'Vodicí lišty'),
    text('color', 'Barva'),
    text('control', 'Ovládání'),
    text('behind', 'Izolace za kastlíkem'),
    text('storey', 'Podlaží'),
    num('count', 'Počet', 'ks', 0),
    text('group', 'Skupina'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  defaultFields: ['mark', 'kind', 'size', 'area', 'box', 'mount', 'rails', 'color', 'control', 'count'],
  defaultGroupBy: ['mark', 'kind', 'size', 'box', 'mount', 'rails', 'color', 'control'],
  defaultSortBy: 'mark',
  rows: (m, def) => {
    const tags = allTags(m);
    return filtered(m, def).flatMap((o) => {
      const b = shadingOf(m, o);
      return b ? [row(m, o, b, tags.get(o.id) ?? '')] : [];
    });
  },
};
