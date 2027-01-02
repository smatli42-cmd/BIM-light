// Výpočet tabulky výkazu (základ 8): stejný postup pro všechny zdroje – filtr, zaokrouhlení, řazení,
// seskupení, součty. Hodnoty se zaokrouhlí už na řádku, takže součet sedí s ručním přepočtem řádků.
import { pushAll } from '../geometry/index.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import { withoutExcludedParts } from '../group/excluded.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { conditionsOf, conditionsText, filteredRows, FILTERED_NOTE } from './conditions.ts';
import { countsDemolished, DEMOLISHED_NOTE } from './demolished.ts';
import { formatCell, roundDecimals, type ScheduleField, type ScheduleSourceDef } from './fields.ts';
import { LAYERS_SOURCE } from './source-layers.ts';
import { TYPES_SOURCE } from './source-types.ts';
import { WALLS_SOURCE } from './source-walls.ts';
import { SLABS_SOURCE } from './source-slabs.ts';
import { ROOMS_SOURCE } from './source-rooms.ts';
import { COVERINGS_SOURCE } from './source-coverings.ts';
import { TILES_SOURCE } from './source-tiles.ts';
import { RING_BEAMS_SOURCE } from './source-ring-beams.ts';
import { BEAMS_SOURCE } from './source-beams.ts';
import { GROUPS_SOURCE } from './source-groups.ts';
import { SHADING_SOURCE } from './source-shading.ts';
import { DOORS_SOURCE, ROOF_WINDOWS_SOURCE, WINDOWS_SOURCE } from './source-windows.ts';
import { STAIR_PARTS_SOURCE, STAIRS_SOURCE } from './source-stairs.ts';
import { CABINET_PARTS_SOURCE } from './source-cabinets.ts';
import { FURNITURE_SOURCE } from './source-furniture.ts';
import { DRAINS_SOURCE } from './source-drains.ts';
import { FOOTINGS_SOURCE } from './source-footings.ts';
import { APPLIANCES_SOURCE } from './source-appliances.ts';
import { SANITARY_SOURCE } from './source-sanitary.ts';
import { SHEETS_SOURCE } from './source-sheets.ts';
import { ELECTRO_LEGEND_SOURCE } from './source-electro-legend.ts';
import { PLOTS_SOURCE } from './source-plots.ts';
import { SITE_LEGEND_SOURCE } from './source-site-legend.ts';
import { CEILING_LEGEND_SOURCE, CEILINGS_SOURCE } from './source-ceilings.ts';
import { SITE_LIMITS_SOURCE } from './source-site-limits.ts';
import { ROOF_LINES_SOURCE, ROOF_PLANES_SOURCE } from './source-roofs.ts';
import { pictureLabel, pictureSettings } from './picture.ts';
import { columnLook, scheduleStyle } from '../table-style/resolve.ts';
import type { TableStyle } from '../table-style/types.ts';
import {
  ELEMENT_CELL,
  RANK_CELL,
  TOTAL_CELL,
  type CellValue,
  type ScheduleDef,
  type ScheduleRow,
  type ScheduleSource,
} from './types.ts';

export const SCHEDULE_SOURCE_DEFS: Readonly<Record<ScheduleSource, ScheduleSourceDef>> = {
  walls: WALLS_SOURCE,
  'wall-layers': LAYERS_SOURCE,
  'ring-beams': RING_BEAMS_SOURCE,
  'wall-types': TYPES_SOURCE,
  slabs: SLABS_SOURCE,
  rooms: ROOMS_SOURCE,
  coverings: COVERINGS_SOURCE,
  tiles: TILES_SOURCE,
  beams: BEAMS_SOURCE,
  groups: GROUPS_SOURCE,
  windows: WINDOWS_SOURCE,
  doors: DOORS_SOURCE,
  'roof-windows': ROOF_WINDOWS_SOURCE,
  shading: SHADING_SOURCE,
  stairs: STAIRS_SOURCE,
  'stair-parts': STAIR_PARTS_SOURCE,
  'cabinet-parts': CABINET_PARTS_SOURCE,
  furniture: FURNITURE_SOURCE,
  appliances: APPLIANCES_SOURCE,
  sanitary: SANITARY_SOURCE,
  drains: DRAINS_SOURCE,
  footings: FOOTINGS_SOURCE,
  'roof-planes': ROOF_PLANES_SOURCE,
  'roof-lines': ROOF_LINES_SOURCE,
  sheets: SHEETS_SOURCE,
  'electro-legend': ELECTRO_LEGEND_SOURCE,
  plots: PLOTS_SOURCE,
  'site-legend': SITE_LEGEND_SOURCE,
  ceilings: CEILINGS_SOURCE,
  'ceiling-legend': CEILING_LEGEND_SOURCE,
  'site-limits': SITE_LIMITS_SOURCE,
};

export interface ScheduleTableRow {
  /** item = prvek nebo skupina se součty; group = záhlaví skupiny; subtotal = mezisoučet; total = celkem. */
  readonly kind: 'item' | 'group' | 'subtotal' | 'total';
  readonly cells: ScheduleRow;
  /** Text záhlaví skupiny, mezisoučtu a celkového součtu. */
  readonly label?: string;
  /** Prvek, jehož obrázek na řádek patří (jen při zapnutém obrázku). */
  readonly pictureOf?: Id;
}

export interface ScheduleTable {
  readonly id: string;
  readonly name: string;
  /** Dovětek k názvu: výkaz počítá i bourané prvky, má podmínky filtru; chybí = ani jedno. */
  readonly nameNote?: string;
  /** Podmínky filtru slovy; chybí = výkaz je nemá. */
  readonly conditions?: string;
  readonly columns: readonly ScheduleField[];
  readonly rows: readonly ScheduleTableRow[];
  /** Nadpis sloupce s obrázkem; chybí = výkaz je bez obrázku. */
  readonly picture?: string;
  /** Texty pod tabulkou (zdroje, upozornění); chybí = zdroj je nemá. */
  readonly notes?: readonly string[];
}

const cmp = (a: CellValue | undefined, b: CellValue | undefined) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''), 'cs', { numeric: true });

/** Podlaží se řadí podle výšky (suterén první), ne podle abecedy; neznámý název na konec. */
function storeyOrder(m: Model): (key: string, a: ScheduleRow, b: ScheduleRow) => number {
  const level = new Map(Object.values(m.storeys).map((s) => [s.name, s.elevation]));
  return (key, a, b) => {
    const at = (r: ScheduleRow) => (key === 'storey' ? (level.get(String(r[key])) ?? Infinity) : 0);
    return at(a) === at(b) ? cmp(a[key], b[key]) : at(a) - at(b);
  };
}

function rounded(row: ScheduleRow, fields: readonly ScheduleField[]): ScheduleRow {
  const out: Record<string, CellValue> = { ...row };
  for (const f of fields) {
    const v = row[f.key];
    if (typeof v === 'number') out[f.key] = roundDecimals(v, f.decimals);
  }
  return out;
}

const total = (rows: readonly ScheduleRow[], f: ScheduleField) =>
  roundDecimals(
    rows.reduce((s, r) => s + Number(r[f.key] ?? 0), 0),
    f.decimals,
  );

/** Součty sčítaných polí; ostatní pole jen, když mají všechny řádky stejnou hodnotu. */
function aggregate(
  rows: readonly ScheduleRow[],
  fields: readonly ScheduleField[],
  all: boolean,
): ScheduleRow {
  const out: Record<string, CellValue> = {};
  for (const f of fields) {
    if (f.sum && !all) out[f.key] = total(rows, f);
    else if (f.sum) {
      // Nadpis sestavy počet nemá – zůstane prázdný, ne 0.
      if (rows.some((r) => r[f.key] !== undefined)) out[f.key] = total(rows, f);
    } else if (all && rows.length && (f.first || rows.every((r) => r[f.key] === rows[0]?.[f.key]))) {
      const v = rows[0]?.[f.key];
      if (v !== undefined) out[f.key] = v;
    }
  }
  return out;
}

/** Jen buňky zobrazených sloupců. */
function only(r: ScheduleRow, cols: readonly ScheduleField[]): ScheduleRow {
  const out: Record<string, CellValue> = {};
  for (const c of cols) {
    const v = r[c.key];
    if (v !== undefined) out[c.key] = v;
  }
  return out;
}

const groupKey = (r: ScheduleRow, by: readonly string[]) => JSON.stringify(by.map((k) => r[k] ?? ''));

function groupsOf(rows: readonly ScheduleRow[], by: readonly string[]): ScheduleRow[][] {
  const map = new Map<string, ScheduleRow[]>();
  for (const r of rows) {
    const key = groupKey(r, by);
    const group = map.get(key);
    if (group) group.push(r);
    else map.set(key, [r]);
  }
  return [...map.values()];
}

/** Hodnota v záhlaví skupiny psaná jako v buňce; „ano“ bez názvu sloupce by nic neřeklo, prázdná = pomlčka. */
function groupTitle(f: ScheduleField | undefined, v: CellValue | undefined): string {
  const text = formatCell(f, v) || '–';
  return typeof v === 'boolean' && f ? `${f.label}: ${text}` : text;
}

/** Skrytá buňka: co je na obrázku vidět (zrcadlené šikmé okno nepatří na řádek s nezrcadleným). */
const LOOK_CELL = '@obrázek';

/** Doplní řádkům, co je na jejich obrázku vidět; bez obrázku beze změny. */
function withLook(m: Model, source: ScheduleSourceDef, on: boolean, rows: ScheduleRow[]): ScheduleRow[] {
  const pic = source.picture;
  if (!pic || !on) return rows;
  return rows.map((r) => ({ ...r, [LOOK_CELL]: pic.key(m, String(r[ELEMENT_CELL] ?? '')) }));
}

const pictureOf = (r: ScheduleRow | undefined, on: boolean): { pictureOf?: Id } =>
  on && r?.[ELEMENT_CELL] ? { pictureOf: String(r[ELEMENT_CELL]) } : {};

function missingNote(model: Model, m: Model): string[] {
  if (m === model) return [];
  const n = Object.keys(model.elements).length - Object.keys(m.elements).length;
  return [`Neúplné: ${n} × stěna, kterou nejde spočítat (chybí jí data), a její otvory ve výkazech nejsou.`];
}

/** Dovětek k názvu a podmínky filtru slovy; nic z toho = prázdné. */
function filterTexts(m: Model, source: ScheduleSourceDef, def: ScheduleDef) {
  const conditions = conditionsText(source, def);
  const nameNote = [
    ...(countsDemolished(m, source, def) ? [DEMOLISHED_NOTE] : []),
    ...(conditions ? [FILTERED_NOTE] : []),
  ].join(', ');
  return { ...(nameNote && { nameNote }), ...(conditions && { conditions }) };
}

/** Věta, které podmínce nic nevyhovuje; výkaz bez podmínek ji nemá. */
const noMatch = (source: ScheduleSourceDef, def: ScheduleDef): string[] =>
  conditionsOf(def).length ? [`Filtru nic nevyhovuje: ${conditionsText(source, def)}.`] : [];

/** Pole s desetinnými místy podle stylu tabulky; zaokrouhlí se už na řádku, součet tak sedí. */
const shownField = (s: TableStyle, def: ScheduleDef, f: ScheduleField): ScheduleField => ({
  ...f,
  decimals: columnLook(s, def.source, f.key).decimals ?? f.decimals,
});

/** Nadpis sloupce podle stylu tabulky, jinak podle zdroje. */
function labelled(s: TableStyle | undefined, def: ScheduleDef, f: ScheduleField): ScheduleField {
  const label = s && columnLook(s, def.source, f.key).label;
  return label ? { ...f, label } : f;
}

/** Pole zdroje (zaokrouhlení) a sloupce výkazu, obojí i podle stylu tabulky. */
function shownFields(m: Model, source: ScheduleSourceDef, def: ScheduleDef) {
  const style = def.look && scheduleStyle(m, def);
  const fields = style ? source.fields.map((f) => shownField(style, def, f)) : source.fields;
  const shown = new Map(fields.map((f) => [f.key, f]));
  const columns = def.fields
    .flatMap((k) => shown.get(k) ?? [])
    .map((f) => labelled(style, def, source.column?.(def, f) ?? f));
  return { fields, columns };
}

/** Spočítá tabulku výkazu z modelu. */
export function computeSchedule(model: Model, def: ScheduleDef): ScheduleTable {
  // Stěna, kterou nejde spočítat (vadný soubor), nesmí zrušit všechny výkazy (K6-1): vynechá se a tabulka to řekne.
  const m = usableModel(model);
  const source = SCHEDULE_SOURCE_DEFS[def.source];
  const { fields, columns } = shownFields(m, source, def);
  const known = new Map(fields.map((f) => [f.key, f]));
  const keys = [...def.groupBy, def.sortBy ?? columns[0]?.key ?? ''];
  const sortKeys = keys.flatMap((k) => (k === 'mark' ? [RANK_CELL, k] : [k]));
  // Prvek vyloučený z instance skupiny se nepočítá (skupiny-rozbor 8), sousedy ale tvaruje dál jako ve výkrese:
  // stěny, desky, střechy, trámy a schodiště proto vynechají až zdroje (`isExcluded`).
  const pic = pictureSettings(source, def);
  const on = !!pic?.on;
  const order = storeyOrder(m);
  const parts = withoutExcludedParts(m);
  const items = withLook(m, source, on, filteredRows(parts, source, def))
    .map((r) => rounded(r, fields))
    .sort((a, b) => sortKeys.reduce((c, k) => c || order(k, a, b), 0));
  const rows: ScheduleTableRow[] = [];
  const groups = groupsOf(items, on && !def.itemize ? [...def.groupBy, LOOK_CELL] : def.groupBy);
  for (const g of groups) {
    if (!def.itemize) {
      rows.push({ kind: 'item', cells: aggregate(g, columns, true), ...pictureOf(g[0], on) });
      continue;
    }
    if (def.groupBy.length) {
      const label = def.groupBy.map((k) => groupTitle(known.get(k), g[0]?.[k])).join(' · ');
      rows.push({ kind: 'group', cells: {}, label });
    }
    pushAll(
      rows,
      g.map((r) => ({
        kind: r[TOTAL_CELL] ? ('total' as const) : ('item' as const),
        cells: only(r, columns),
        ...pictureOf(r, on),
      })),
    );
    if (def.groupBy.length && columns.some((c) => c.sum))
      rows.push({ kind: 'subtotal', cells: aggregate(g, columns, false), label: 'Mezisoučet' });
  }
  if (items.length && columns.some((c) => c.sum))
    rows.push({ kind: 'total', cells: aggregate(items, columns, false), label: 'Celkem' });
  const notes = [
    ...(items.length ? [] : noMatch(source, def)),
    ...(source.notes?.(m, def) ?? []),
    ...missingNote(model, m),
  ];
  return {
    id: def.id,
    name: def.name,
    ...filterTexts(parts, source, def),
    columns,
    rows,
    ...(pic?.on && source.picture && { picture: pictureLabel(source.picture, pic) }),
    ...(notes.length && { notes }),
  };
}
