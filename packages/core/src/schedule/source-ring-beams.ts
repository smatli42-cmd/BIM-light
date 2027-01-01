// Zdroj výkazu „věnce“ (navrh-podkrovi-detaily 5): jeden řádek = věnec jedné zdi; průřez, délka a objem. Zdivo ve výkazu
// zdí a materiálů je o něj menší, aby se beton nepočítal dvakrát.
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { wallQuantities } from './quantities.ts';
import { filteredWalls, wallLabels } from './source-walls.ts';

const mm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export const RING_BEAMS_SOURCE: ScheduleSourceDef = {
  label: 'Věnce na zdech',
  fields: [
    text('name', 'Prvek'),
    text('section', 'Průřez (mm)'),
    text('material', 'Materiál'),
    text('mark', 'Značka zdi'),
    text('type', 'Typ zdi'),
    text('storey', 'Podlaží'),
    text('group', 'Skupina'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    num('length', 'Délka', 'm', 2),
    num('volume', 'Objem', 'm³', 3),
    num('count', 'Počet zdí', 'ks', 0),
  ],
  defaultFields: ['name', 'section', 'material', 'storey', 'length', 'volume'],
  defaultGroupBy: ['name', 'section', 'material', 'storey'],
  rows: (m, def) =>
    filteredWalls(m, def).flatMap((w) => {
      const r = w.ringBeam && wallQuantities(m, w, 0).layers.find((l) => l.part === 'ring');
      if (!r?.ring) return [];
      return [
        {
          ...wallLabels(m, w),
          name: 'Věnec',
          section: `${mm(r.ring.width)} × ${mm(r.ring.height)}`,
          material: m.materials[r.span.layer.materialId]?.name ?? '',
          length: r.ring.length,
          volume: r.volume,
          count: 1,
        },
      ];
    }),
};
