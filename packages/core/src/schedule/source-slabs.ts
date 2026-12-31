// Zdroj výkazu „desky“ (desky D4, základ 8): jeden řádek = jedna deska; plocha, plocha bez otvorů,
// obvod, tloušťka podle skladby typu a objem (plocha bez všech otvorů × tloušťka). Plocha bez otvorů
// bere mez odečtu otvorů výkazu (jako u stěn: otvory do meze se neodečítají, z objemu vždy). Ruční
// podlaha odečte půdorys stěn (`slabScheduleArea`).
import { isExcluded } from '../group/excluded.ts';
import { difference, planePolygon, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { footingVolumeInSlab } from '../footing/slab-cuts.ts';
import { roomInfo } from '../room/queries.ts';
import { groupNameOf } from './source-groups.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { slabOwnThickness, slabPerimeter } from '../slab/geometry.ts';
import { slabScheduleArea, slabWallShapes } from '../slab/floor-area.ts';
import { slabPlan } from '../slab/plan.ts';
import { allSlabs } from '../slab/queries.ts';
import { isStructural, type Slab } from '../slab/types.ts';
import { openingAreaIn, slabOpeningsOf } from '../slab-opening/geometry.ts';
import { slabCutLevels } from '../junction/slab-cut-levels.ts';
import { slabCutsByWalls } from '../junction/slab-wall.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef } from './types.ts';
import { ceilingMeasures } from '../slab-roof/solids.ts';
import { slabCompositionText } from '../flat-roof/layer-ranges.ts';
import { slabWedgeVolume } from '../flat-roof/report.ts';

const FUNCTION_LABELS: Readonly<Record<Slab['slabFunction'], string>> = {
  structure: 'nosná deska',
  floor: 'skladba podlahy',
  ceiling: 'strop podkroví',
  roof: 'plochá střecha',
  base: 'základová deska',
};

/** Podlaha nadbytečné místnosti leží na podlaze té platné – počítá se jen jednou, jako plocha ve výpisu místností. */
const doubledFloor = (m: Model, s: Slab): boolean => {
  const room = s.link?.kind === 'room' ? m.rooms[s.link.roomId] : undefined;
  if (!room || roomInfo(m, room).state !== 'redundant') return false;
  return allSlabs(m).some((o) => {
    const twin = o.id !== s.id && o.link?.kind === 'room' ? m.rooms[o.link.roomId] : undefined;
    return (
      !!twin &&
      o.storeyId === s.storeyId &&
      roomInfo(m, twin).state === 'ok' &&
      pointInPolygon(room.seed, o.outline)
    );
  });
};

/** Desky, které projdou filtrem definice (stejný filtr jako u stěn). */
export function filteredSlabs(m: Model, def: ScheduleDef): Slab[] {
  const f = def.filter;
  return allSlabs(m).filter(
    (s) =>
      !isExcluded(m, s.id) &&
      !doubledFloor(m, s) &&
      (!f.storeyIds.length || f.storeyIds.includes(s.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(s.status)) &&
      (f.variants === 'all' || s.variant.kind === 'main'),
  );
}

const cutArea = (from: readonly PlanePolygon[], cuts: readonly (readonly Vec2[])[]): number =>
  polygonsArea(cuts.length ? difference(from, cuts) : from);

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
      const thickness = slabOwnThickness(m, s);
      // Ruční podlaha přes více místností: bez půdorysu stěn (Revit, k potvrzení).
      const walls = slabWallShapes(m, s);
      const area = slabScheduleArea(m, s, walls);
      const holes = slabOpeningsOf(m, s.id);
      const rings = (list: typeof holes) => list.flatMap((o) => (o.outline.length >= 3 ? [o.outline] : []));
      const minHole = def.minOpeningArea * 1e6;
      // Strop napojený na střechu: plocha podhledu a objem vrstev po pokosu (slab-roof/solids.ts). Otvory (půdní
      // schody) platí i pro část prodlouženou ke střeše; z objemu vždy, přes celou tloušťku.
      const joined = ceilingMeasures(m, s);
      const holeArea = (o: (typeof holes)[number]) =>
        joined ? joined.area - (ceilingMeasures(m, s, rings([o]))?.area ?? 0) : openingAreaIn(s, o);
      const counted = holes.filter((o) => holeArea(o) > minHole);
      // Všechny výřezy najednou: kde se otvor kryje se stěnou nebo zateplením, ubere se plocha jen jednou.
      const net = cutArea(planePolygon(s.outline), [...(s.holes ?? []), ...walls, ...rings(counted)]);
      // Stěny s předností (zateplení přes čelo stropu, zdivo, kterým prochází lehký strop podkroví) desku ořízly
      // stejně jako ve 3D a IFC; skladba podlahy stěny odečítá výš, plochá střecha jde přes ně (junction/slab-wall.ts).
      const byWalls = slabCutLevels(
        m,
        s,
        (c) => (isStructural(s) || s.slabFunction === 'ceiling') && !isExcluded(m, c.by),
      );
      const plan = slabPlan(m, s);
      const cutBy = joined ? slabCutsByWalls(m, s.id).filter((c) => !isExcluded(m, c.by)) : [];
      const body = byWalls.reduce((v, l) => {
        const cuts = [...walls, ...l.footprints];
        const left = cuts.length ? difference(plan, cuts) : plan;
        const range = { bottom: l.z0, top: l.z1 };
        // Jeden úsek = celá tloušťka skladby.
        const dz = byWalls.length > 1 ? l.z1 - l.z0 : thickness;
        return v + polygonsArea(left) * dz - footingVolumeInSlab(m, s, left, range);
      }, 0);
      const opened = joined && ceilingMeasures(m, s, rings(counted));
      const wallArea = cutArea(planePolygon(s.outline), [...(s.holes ?? []), ...rings(counted)]) - net;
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
        netArea: (opened ? Math.max(0, opened.area - wallArea) : net) / 1e6,
        perimeter: slabPerimeter(s) / 1000,
        volume: joined
          ? (ceilingMeasures(m, s, rings(holes), cutBy)?.volume ?? 0) / 1e9
          : (body + slabWedgeVolume(m, s, plan)) / 1e9,
        openings: holes.length,
        count: 1,
      };
    }),
};
