// Výchozí výkazy nového projektu (plán stěn Z8): výkaz stěn, výkaz materiálů stěn, legenda skladeb
// výkaz desek (D4), výkaz střech a klempířské prvky (STAV-strechy P3).
// Jsou to obyčejná data – uživatel (i AI) je upraví, smaže nebo přidá další stejným mechanismem.
import { hasStatusFilter } from './source-scope.ts';
import { DEFAULT_FILTER, NEW_FILTER, type ScheduleDef } from './types.ts';
import { CUT_LIST_SCHEDULE, TIMBER_SECTIONS_SCHEDULE } from './cut-list.ts';
import { FOOTINGS_SOURCE } from './source-footings.ts';
import { DOOR_COLUMNS, DOOR_GROUPS, WINDOW_COLUMNS, WINDOW_GROUPS } from './source-windows.ts';
import { DOOR_PICTURE, WINDOW_PICTURE } from '../window/schedule-picture.ts';
import { ROOF_LINES_SCHEDULE, ROOF_PLANES_SCHEDULE } from './source-roofs.ts';

/** Výkaz desek (D4): po typech se součty ploch, obvodu a objemu. */
export const SLABS_SCHEDULE: ScheduleDef = {
  id: 'schedule-slabs',
  name: 'Výkaz desek',
  source: 'slabs',
  fields: ['mark', 'type', 'storey', 'thickness', 'count', 'area', 'netArea', 'perimeter', 'volume'],
  groupBy: ['mark', 'type', 'storey'],
  itemize: false,
  sortBy: null,
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/** Výpis místností (prvky stavby 9): každá místnost na řádku, řazení podle čísla, součet ploch. */
export const ROOMS_SCHEDULE: ScheduleDef = {
  id: 'schedule-rooms',
  name: 'Výpis místností',
  source: 'rooms',
  fields: ['number', 'name', 'area', 'perimeter', 'height', 'volume', 'check'],
  groupBy: ['storey'],
  itemize: true,
  sortBy: 'number',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/**
 * Výpis povrchových úprav místností (rozhodnutí uživatele 2026-12-08; česká DPS: skladby zvlášť, úpravy po
 * místnostech zvlášť): zdroj „místnosti“, řádek = místnost s podlahou (skladba, nášlapná vrstva, úprava),
 * soklem, stěnami po zónách, výškou obkladu, stropem, odstínem a upozorněním skladba × úprava.
 */
export const ROOM_FINISHES_SCHEDULE: ScheduleDef = {
  id: 'schedule-room-finishes',
  name: 'Výpis povrchových úprav',
  source: 'rooms',
  fields: [
    'number',
    'name',
    'floorBuildup',
    'floorTop',
    'floorFinish',
    'skirting',
    'wallZones',
    'tileHeight',
    'ceilingFinish',
    'shade',
    'product',
    'finishCheck',
  ],
  groupBy: ['storey'],
  itemize: true,
  sortBy: 'number',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/**
 * Výkaz povrchů (prvky stavby 9): m² po místnostech a typech úprav, délky soklů. Rozpočtová praxe:
 * otvory do 4 m² se neodečítají a jejich ostění se nepřičítá; větší se odečtou a ostění přičte.
 */
export const COVERINGS_SCHEDULE: ScheduleDef = {
  id: 'schedule-coverings',
  name: 'Výkaz povrchů',
  source: 'coverings',
  fields: ['room', 'place', 'type', 'area', 'length'],
  groupBy: ['room', 'place', 'type'],
  itemize: false,
  sortBy: null,
  filter: DEFAULT_FILTER,
  minOpeningArea: 4,
  jambRule: 'deducted',
};

/** Výkaz dlaždic (prvky stavby 9, spárořez): po místnostech a typech celé, řezané a celkem s prořezem 10 %. */
export const TILES_SCHEDULE: ScheduleDef = {
  id: 'schedule-tiles',
  name: 'Výkaz dlaždic',
  source: 'tiles',
  fields: ['room', 'type', 'format', 'area', 'whole', 'cut', 'total', 'totalWithWaste'],
  groupBy: ['room', 'type'],
  itemize: false,
  sortBy: null,
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
  wastePercent: 10,
};

/** Výkaz trámů krovu (S4a): po rolích a typech počet, délka a objem; kusovník s označením je S4d. */
export const BEAMS_SCHEDULE: ScheduleDef = {
  id: 'schedule-beams',
  name: 'Výkaz trámů',
  source: 'beams',
  fields: ['role', 'mark', 'type', 'count', 'length', 'volume'],
  groupBy: ['role', 'mark', 'type'],
  itemize: false,
  sortBy: null,
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/** Výpis oken (i střešních a balkonových dveří): po značkách typu a mírách, se schématem zvenku. */
export const WINDOWS_SCHEDULE: ScheduleDef = {
  id: 'schedule-windows',
  name: 'Výpis oken',
  source: 'windows',
  fields: WINDOW_COLUMNS,
  groupBy: WINDOW_GROUPS,
  itemize: false,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
  picture: WINDOW_PICTURE.defaults,
};

/** Výpis dveří: po značkách typu, mírách a straně, se schématem ze strany otevírání. */
export const DOORS_SCHEDULE: ScheduleDef = {
  id: 'schedule-doors',
  name: 'Výpis dveří',
  source: 'doors',
  fields: DOOR_COLUMNS,
  groupBy: DOOR_GROUPS,
  itemize: false,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
  picture: DOOR_PICTURE.defaults,
};

/** Výpis střešních oken (návrh střešních oken 3.4): kód, SH / HH, ovládání, lemování, sklon. */
export const ROOF_WINDOWS_SCHEDULE: ScheduleDef = {
  id: 'schedule-roof-windows',
  name: 'Výpis střešních oken',
  source: 'roof-windows',
  fields: [
    'mark',
    'type',
    'count',
    'code',
    'size',
    'sill',
    'head',
    'operation',
    'control',
    'flashing',
    'slope',
  ],
  groupBy: ['mark', 'type', 'sill'],
  itemize: false,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/** Výpis vpustí (plochá střecha P3): typy vpustí – značka, druh, DN, počet. */
export const DRAINS_SCHEDULE: ScheduleDef = {
  id: 'schedule-drains',
  name: 'Výpis vpustí',
  source: 'drains',
  fields: ['mark', 'kind', 'diameter', 'count'],
  groupBy: ['mark', 'kind', 'diameter'],
  itemize: false,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

/** Výkaz základů (pasy, patky, podkladní vrstvy, výkop): po označeních a rozměrech, bez základů prázdný. */
export const FOOTINGS_SCHEDULE: ScheduleDef = {
  id: 'schedule-footings',
  name: 'Výkaz základů',
  source: 'footings',
  fields: FOOTINGS_SOURCE.defaultFields ?? [],
  groupBy: FOOTINGS_SOURCE.defaultGroupBy ?? [],
  itemize: false,
  sortBy: 'mark',
  filter: DEFAULT_FILTER,
  minOpeningArea: 0,
};

export const DEFAULT_SCHEDULES: readonly ScheduleDef[] = [
  {
    id: 'schedule-walls',
    name: 'Výkaz stěn',
    source: 'walls',
    fields: ['mark', 'type', 'thickness', 'count', 'length', 'grossArea', 'openingArea', 'netArea', 'volume'],
    groupBy: ['mark', 'type'],
    itemize: false,
    sortBy: null,
    filter: DEFAULT_FILTER,
    minOpeningArea: 0,
  },
  {
    id: 'schedule-materials',
    name: 'Výkaz materiálů stěn',
    source: 'wall-layers',
    fields: ['material', 'count', 'area', 'volume'],
    groupBy: ['material'],
    itemize: false,
    sortBy: null,
    filter: DEFAULT_FILTER,
    minOpeningArea: 0,
  },
  {
    id: 'schedule-legend',
    name: 'Legenda skladeb',
    source: 'wall-types',
    fields: ['mark', 'type', 'thickness', 'composition', 'function', 'loadBearing', 'fireRating'],
    groupBy: [],
    itemize: true,
    sortBy: 'mark',
    filter: DEFAULT_FILTER,
    minOpeningArea: 0,
  },
  SLABS_SCHEDULE,
  FOOTINGS_SCHEDULE,
  ROOMS_SCHEDULE,
  ROOM_FINISHES_SCHEDULE,
  COVERINGS_SCHEDULE,
  TILES_SCHEDULE,
  BEAMS_SCHEDULE,
  CUT_LIST_SCHEDULE,
  TIMBER_SECTIONS_SCHEDULE,
  WINDOWS_SCHEDULE,
  DOORS_SCHEDULE,
  ROOF_WINDOWS_SCHEDULE,
  DRAINS_SCHEDULE,
  ROOF_PLANES_SCHEDULE,
  ROOF_LINES_SCHEDULE,
];

/** Výkazy nového projektu: bez bouraných. Převody starších souborů berou definice výš, kde se počítá všechno. */
export const defaultSchedules = (): Record<string, ScheduleDef> =>
  Object.fromEntries(
    DEFAULT_SCHEDULES.map((s) => [s.id, hasStatusFilter(s.source) ? { ...s, filter: NEW_FILTER } : s]),
  );
