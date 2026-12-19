// Výkaz Legenda elektro (navrh-jednotny-predmet J4, Rozhodl Code 3; základ 8): řádek = symbol legendy (skupina
// × elektro typ) s výškami, umístěním (stěna / nábytek + označení kusu) a počtem kusů. Přístroje jsou elektro
// prvky i předměty s elektro typem (blok zásuvek v desce stolu) – každý jednou. Filtr podlaží, stavu, varianty.
import { legendDevices, legendRows } from '../electro/legend-rows.ts';
import type { Model } from '../model/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const f = def.filter;
  const devices = legendDevices(m).filter(
    (d) =>
      (!f.storeyIds.length || f.storeyIds.includes(d.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(d.status)) &&
      (f.variants === 'all' || d.main),
  );
  return legendRows(m, devices).map((r) => ({
    group: r.group,
    description: r.description,
    height: r.heights,
    location: r.location,
    count: r.count,
    inFurniture: r.inFurniture,
    order: r.order,
  }));
}

export const ELECTRO_LEGEND_SOURCE: ScheduleSourceDef = {
  label: 'Legenda elektro',
  fields: [
    text('group', 'Skupina'),
    text('description', 'Popis'),
    text('height', 'Výška'),
    text('location', 'Umístění'),
    num('count', 'Ks', 'ks', 0),
    num('inFurniture', 'Z toho v nábytku', 'ks', 0),
    num('order', 'Pořadí', '', 0, false),
  ],
  defaultFields: ['group', 'description', 'height', 'location', 'count'],
  defaultSortBy: 'order',
  rows,
};
