// Zdroje výkazu „schodiště“ a „díly schodiště“ (K5b, navrh-schodiste-2 část 5.1 „výpis schodišť“; základ 8;
// fronta 40-3): výpis schodišť – značka a typ, podlaží, počet výšek, h, b, sklon, šířka, konstrukční výška,
// popis n × h × b; výpis dílů – díly skladby každého schodiště (druh, materiál, počet těles, objem, délka
// pásu schodnice po sklonu). Obsah se počítá z modelu jako ostatní výkazy (filtr, seskupení, součty).
import { isExcluded } from '../group/excluded.ts';
import { convexVolume } from '../beam/vec3.ts';
import type { Model } from '../model/types.ts';
import { stairGeometryOf, allStairs } from '../stair/geometry.ts';
import { STAIR_PART_KIND_NAMES } from '../stair/parts/types.ts';
import { flightLabel } from '../stair/plan-labels.ts';
import { stairSolids } from '../stair/solids.ts';
import type { Stair } from '../stair/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

function filteredStairs(m: Model, def: ScheduleDef): Stair[] {
  const f = def.filter;
  return allStairs(m).filter(
    (s) =>
      !isExcluded(m, s.id) &&
      (!f.storeyIds.length || f.storeyIds.includes(s.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(s.status)) &&
      (f.variants === 'all' || s.variant.kind === 'main'),
  );
}

const common = (m: Model, s: Stair) => {
  const t = m.stairTypes[s.typeId];
  return {
    mark: t?.mark ?? '',
    type: t?.name ?? '',
    storey: m.storeys[s.storeyId]?.name ?? '',
    status: STATUS_LABELS[s.status],
    variant: variantLabel(m, s),
  };
};

export const STAIRS_SOURCE: ScheduleSourceDef = {
  label: 'Schodiště',
  fields: [
    text('mark', 'Značka'),
    text('type', 'Typ'),
    text('storey', 'Podlaží'),
    text('label', 'Stupně'),
    num('risers', 'Výšek', 'ks', 0, false),
    num('riser', 'h', 'mm', 1, false),
    num('tread', 'b', 'mm', 0, false),
    num('slope', 'Sklon', '°', 1, false),
    num('width', 'Šířka ramene', 'mm', 0, false),
    num('height', 'Výška', 'm', 3, false),
    num('flights', 'Ramen', 'ks', 0, false),
    num('landings', 'Podest', 'ks', 0, false),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    num('count', 'Počet', 'ks', 0),
  ],
  rows: (m, def) =>
    filteredStairs(m, def).flatMap((s): ScheduleRow[] => {
      const g = stairGeometryOf(m, s);
      if (typeof g === 'string') return [];
      const st = g.steps;
      return [
        {
          ...common(m, s),
          label: flightLabel(st.risers, st.riser, st.tread),
          risers: st.risers,
          riser: st.riser,
          tread: st.tread,
          slope: st.slope,
          width: s.width,
          height: st.height / 1000,
          flights: g.layout.runs.length,
          landings: g.layout.landings.length,
          count: 1,
        },
      ];
    }),
};

export const STAIR_PARTS_SOURCE: ScheduleSourceDef = {
  label: 'Díly schodiště',
  fields: [
    text('mark', 'Značka'),
    text('type', 'Typ'),
    text('storey', 'Podlaží'),
    text('part', 'Díl'),
    text('kind', 'Druh'),
    text('material', 'Materiál'),
    num('pieces', 'Kusů', 'ks', 0),
    num('volume', 'Objem', 'm³', 3),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  rows: (m, def) =>
    filteredStairs(m, def).flatMap((s): ScheduleRow[] => {
      const g = stairGeometryOf(m, s);
      const type = m.stairTypes[s.typeId];
      const parts = type?.assembly?.parts ?? [];
      if (typeof g === 'string' || !parts.length) return [];
      const solids = stairSolids(g);
      return parts.map((p) => {
        const own = solids.filter((x) => x.partId === p.id);
        return {
          ...common(m, s),
          part: p.name,
          kind: STAIR_PART_KIND_NAMES[p.kind],
          material: m.materials[p.materialId ?? type?.materialId ?? '']?.name ?? '',
          pieces: own.length,
          volume: own.reduce((a, x) => a + convexVolume(x.faces), 0) / 1e9,
        };
      });
    }),
};
