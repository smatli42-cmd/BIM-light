// Šikmé střechy ve výkazu (STAV-strechy P3, akceptační list 1–4): roviny s plochou nad stavbou, přesahem
// a podbitím (předvolba „Výkaz střech“) a hrany s délkou a klempířským prvkem (předvolba „Klempířské
// prvky“, součty podle druhu). Výpočet v roof-edge/report.ts.
import { isExcluded } from '../group/excluded.ts';
import type { Model } from '../model/types.ts';
import { roofCoveringAreas } from '../roof-edge/covering-area.ts';
import { copingShape } from '../parapet/coping.ts';
import type { Vec3 } from '../covering/frame.ts';
import { roofEdgeSolids, type EdgeProfileSolid } from '../roof-edge/profiles.ts';
import { ROOF_LINE_NAMES, roofLineLengths, roofPlaneAreas } from '../roof-edge/report.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { roofScheduleMark } from './dormer-roof-label.ts';
import { usedFields } from './conditions.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';
import { filteredWalls, STATUS_LABELS, variantLabel } from './source-walls.ts';
import { DEFAULT_FILTER, type ScheduleDef, type ScheduleRow } from './types.ts';

function filtered(m: Model, def: ScheduleDef): Roof[] {
  const f = def.filter;
  return allRoofs(m).filter(
    (r) =>
      !isExcluded(m, r.id) &&
      (!f.storeyIds.length || f.storeyIds.includes(r.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(r.status)) &&
      (f.variants === 'all' || r.variant.kind === 'main'),
  );
}

const common = (m: Model, r: Roof) => ({
  mark: roofScheduleMark(m, r),
  storey: m.storeys[r.storeyId]?.name ?? '',
  status: STATUS_LABELS[r.status],
  variant: variantLabel(m, r),
});

const COMMON_FIELDS = [text('storey', 'Podlaží'), text('status', 'Stav'), text('variant', 'Varianta')];

export const ROOF_PLANES_SOURCE: ScheduleSourceDef = {
  label: 'Roviny střech',
  fields: [
    text('mark', 'Značka'),
    num('plane', 'Rovina', '', 0, false),
    num('slope', 'Sklon', '°', 1, false),
    num('count', 'Počet', 'ks', 0),
    num('area', 'Plocha', 'm²', 2),
    num('covering', 'Plocha krytiny', 'm²', 2),
    num('main', 'Nad stavbou', 'm²', 2),
    num('overhang', 'Přesah', 'm²', 2),
    num('soffitEave', 'Podbití okapu', 'm²', 2),
    num('soffitGable', 'Podbití štítu', 'm²', 2),
    ...COMMON_FIELDS,
  ],
  defaultFields: ['mark', 'plane', 'slope', 'area', 'main', 'overhang', 'soffitEave', 'soffitGable'],
  rows: (m, def) =>
    filtered(m, def).flatMap((r) => {
      // Krytina se počítá z těles, proto jen když ji výkaz ukazuje.
      const covering = usedFields(def).has('covering') ? roofCoveringAreas(m, r) : null;
      return roofPlaneAreas(m, r).map((p): ScheduleRow => ({
        ...common(m, r),
        ...p,
        ...(covering && { covering: covering.get(p.plane) ?? 0 }),
        plane: p.plane + 1,
        count: 1,
      }));
    }),
};

/** Oplechování atiky: řádek za každou stěnu, která ho má a umí (návrhy 12-30, A12). */
const copingRows = (m: Model, def: ScheduleDef): ScheduleRow[] =>
  filteredWalls(m, def).flatMap((w) => {
    const shape = copingShape(m, w);
    if (!shape) return [];
    return [
      {
        mark: m.wallTypes[w.typeId]?.mark ?? '',
        storey: m.storeys[w.storeyId]?.name ?? '',
        status: STATUS_LABELS[w.status],
        variant: variantLabel(m, w),
        kind: 'atika',
        element: 'Oplechování atiky',
        length: shape.length / 1000,
        count: 1,
      },
    ];
  });

/** Kusy prkna na téže straně střechy: vnější přímka hrany v půdorysu. */
function sideKey({ bottom, top }: EdgeProfileSolid): string {
  const [a, b] = [bottom[0], top[0]] as [Vec3, Vec3];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const n = { x: (b.y - a.y) / l, y: (a.x - b.x) / l };
  return [n.x * 100, n.y * 100, n.x * a.x + n.y * a.y].map(Math.round).join('|');
}

/**
 * Čelo dutého bedněného okapu s rozvinutou šířkou podle výšky (navrh-podkrovi-detaily 3): řádek za okap a jeden
 * řádek za boky stejné šířky a materiálu (počet = boky, délka = součet; kus dělený v modelu je jedno prkno).
 */
function hollowRows(m: Model, r: Roof): ScheduleRow[] {
  const boards = roofEdgeSolids(m, r).filter((s) => s.girth);
  const groups = new Map<string, EdgeProfileSolid[]>();
  boards.forEach((s, i) => {
    const key = [s.edge, s.girth, s.materialId, s.edge === 'eave' ? i : ''].join('|');
    groups.set(key, [...(groups.get(key) ?? []), s]);
  });
  return [...groups.values()].map((list) => {
    const s = list[0] as EdgeProfileSolid;
    return {
      ...common(m, r),
      kind: ROOF_LINE_NAMES[s.edge],
      element: `Čelo okapu, rozvinutá šířka ${s.girth}`,
      length: list.reduce((sum, x) => sum + x.length, 0) / 1000,
      count: new Set(list.map(sideKey)).size,
    };
  });
}

export const ROOF_LINES_SOURCE: ScheduleSourceDef = {
  label: 'Hrany střech',
  fields: [
    text('mark', 'Značka'),
    text('kind', 'Hrana'),
    text('element', 'Klempířský prvek'),
    num('count', 'Počet', 'ks', 0),
    num('length', 'Délka', 'm', 2),
    ...COMMON_FIELDS,
  ],
  defaultFields: ['kind', 'element', 'count', 'length'],
  defaultSortBy: 'kind',
  rows: (m, def) => [
    ...filtered(m, def).flatMap((r) =>
      roofLineLengths(m, r).map((l): ScheduleRow => ({
        ...common(m, r),
        ...l,
        kind: ROOF_LINE_NAMES[l.kind],
        count: 1,
      })),
    ),
    ...filtered(m, def).flatMap((r) => hollowRows(m, r)),
    ...copingRows(m, def),
  ],
};

/** Výkaz střech (P3): roviny po typech s plochami po zónách a podbitím. */
export const ROOF_PLANES_SCHEDULE: ScheduleDef = {
  id: 'schedule-roof-planes',
  name: 'Výkaz střech',
  source: 'roof-planes',
  fields: ['mark', 'plane', 'slope', 'area', 'main', 'overhang', 'soffitEave', 'soffitGable'],
  groupBy: [],
  itemize: true,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/** Klempířské prvky (P3): součty délek podle druhu hrany a prvku. */
export const ROOF_LINES_SCHEDULE: ScheduleDef = {
  id: 'schedule-roof-lines',
  name: 'Klempířské prvky',
  source: 'roof-lines',
  fields: ['kind', 'element', 'count', 'length'],
  groupBy: ['kind', 'element'],
  itemize: false,
  sortBy: 'kind',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};
