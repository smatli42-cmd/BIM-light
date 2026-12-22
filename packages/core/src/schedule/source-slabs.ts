// Zdroj výkazu „desky“ (desky D4, základ 8): jeden řádek = jedna deska; plocha, plocha bez otvorů,
// obvod, tloušťka podle skladby typu a objem (plocha bez všech otvorů × tloušťka). Plocha bez otvorů
// bere mez odečtu otvorů výkazu (jako u stěn: otvory do meze se neodečítají, z objemu vždy). Ruční
// podlaha odečte půdorys stěn (`slabScheduleArea`).
import type { Model } from '../model/types.ts';
import { groupNameOf } from './source-groups.ts';
import { slabArea, slabPerimeter, slabThickness } from '../slab/geometry.ts';
import { slabScheduleArea } from '../slab/floor-area.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { openingAreaIn, openingsAreaIn, slabNetArea, slabOpeningsOf } from '../slab-opening/geometry.ts';
import { overlapArea, slabCutsByWalls } from '../junction/slab-wall.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef } from './types.ts';
import { ceilingMeasures } from '../slab-roof/solids.ts';
import { slabCompositionText } from '../flat-roof/layer-ranges.ts';

const FUNCTION_LABELS: Readonly<Record<Slab['slabFunction'], string>> = {
  structure: 'nosná deska',
  floor: 'skladba podlahy',
  ceiling: 'strop podkroví',
  roof: 'plochá střecha',
};

/** Desky, které projdou filtrem definice (stejný filtr jako u stěn). */
export function filteredSlabs(m: Model, def: ScheduleDef): Slab[] {
  const f = def.filter;
  return allSlabs(m).filter(
    (s) =>
      (!f.storeyIds.length || f.storeyIds.includes(s.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(s.status)) &&
      (f.variants === 'all' || s.variant.kind === 'main'),
  );
}

export const SLABS_SOURCE: ScheduleSourceDef = {
  label: 'Desky',
  fields: [
    text('mark', 'Značka'),
    text('type', 'Typ'),
    text('storey', 'Podlaží'),
    text('group', 'Skupina'),
    text('function', 'Funkce'),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
    num('thickness', 'Tloušťka', 'mm', 0, false),
    // Skladba odspodu s rozsahem proměnných vrstev (plocha-strecha P4, akceptační list 6).
    text('composition', 'Skladba'),
    num('area', 'Plocha', 'm²', 2),
    num('netArea', 'Plocha bez otvorů', 'm²', 2),
    num('perimeter', 'Obvod', 'm', 2),
    num('volume', 'Objem', 'm³', 3),
    num('openings', 'Počet otvorů', 'ks', 0),
    num('count', 'Počet', 'ks', 0),
  ],
  rows: (m, def) =>
    filteredSlabs(m, def).map((s) => {
      const t = m.slabTypes[s.typeId];
      const thickness = slabThickness(m, s.typeId);
      // Ruční podlaha přes více místností: bez půdorysu stěn (Revit, k potvrzení).
      const area = slabScheduleArea(m, s);
      const walls = slabArea(s) - area;
      const holes = slabOpeningsOf(m, s.id);
      const minHole = def.minOpeningArea * 1e6;
      const counted = holes.filter((o) => openingAreaIn(s, o) > minHole);
      const net = Math.max(0, area - openingsAreaIn(s, counted));
      // Uložení stropu: vrstvy stěn s předností (zateplení přes čelo) desku ořízly (junction/slab-wall.ts).
      const byWalls = slabCutsByWalls(m, s.id).reduce((a, c) => a + overlapArea([s.outline], c.footprint), 0);
      const solid = Math.max(0, slabNetArea(m, s) - walls - (s.slabFunction === 'structure' ? byWalls : 0));
      // Strop napojený na střechu: plocha podhledu a objem vrstev po pokosu (slab-roof/solids.ts).
      const joined = ceilingMeasures(m, s);
      return {
        mark: t?.mark ?? '',
        type: t?.name ?? '',
        storey: m.storeys[s.storeyId]?.name ?? '',
        group: groupNameOf(m, s.id),
        function: FUNCTION_LABELS[s.slabFunction],
        status: STATUS_LABELS[s.status],
        variant: variantLabel(m, s),
        thickness,
        composition: slabCompositionText(m, s),
        area: (joined?.area ?? area) / 1e6,
        netArea: (joined ? Math.max(0, joined.area - (area - net)) : net) / 1e6,
        perimeter: slabPerimeter(s) / 1000,
        // Otvory (půdní schody) z objemu napojeného stropu vždy, přes celou tloušťku.
        volume: joined
          ? Math.max(0, joined.volume - (area - slabNetArea(m, s)) * thickness) / 1e9
          : (solid * thickness) / 1e9,
        openings: holes.length,
        count: 1,
      };
    }),
};
