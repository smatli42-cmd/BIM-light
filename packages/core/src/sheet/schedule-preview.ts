// Náhled výkazu na papíře (okno Vzhled výkazu): tatáž kresba jako na výkrese i s názvem nahoře a k ní místa sloupců,
// řádků a názvu, aby šlo na tabulku klikat a táhnout hrany. Počátek je v levém horním rohu tabulky, řádky jdou dolů.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleTable } from '../schedule/compute.ts';
import { scheduleTable } from '../schedule/table.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { scheduleLook, styledLook } from '../table-style/resolve.ts';
import type { TableRowKind, TableStyle } from '../table-style/types.ts';
import { titlePrimitives } from './compose.ts';
import { envelope } from './envelope.ts';
import type { Rect } from './formats.ts';
import { sheetLook } from './look.ts';
import { drawScheduleTable } from './schedule-drawing.ts';
import { asCards } from './schedule-paging.ts';
import { drawTable, stripLines } from './schedule-table-drawing.ts';
import { layoutStyled, layoutTable, rowKind, wordWidths, type TableLayout } from './schedule-table-layout.ts';
import { scheduleTitle } from './title.ts';

export interface TableColumnPlace {
  /** Klíč pole, nebo `PICTURE_COLUMN`. */
  readonly key: string;
  readonly label: string;
  readonly x0: number;
  readonly x1: number;
  /** Užší sloupec být nemůže (obrázek). */
  readonly least?: number;
  /** Při této šířce a větší se žádné slovo sloupce nedělí; chybí u obrázku. */
  readonly word?: number;
  /** Desetinná místa; chybí = sloupec nemá čísla. */
  readonly decimals?: number;
}
export interface TableRowPlace {
  readonly kind: TableRowKind;
  readonly top: number;
  readonly bottom: number;
}
/** Kde na papíře co je (mm, osa y nahoru). */
export interface TablePlaces {
  readonly columns: readonly TableColumnPlace[];
  readonly rows: readonly TableRowPlace[];
  readonly width: number;
  readonly height: number;
}
export interface SchedulePreview {
  readonly drawing: Drawing;
  /** Rozsah kresby i s názvem. */
  readonly box: Rect;
  /** Obdélník názvu; chybí = tabulka název nemá. */
  readonly title?: Rect;
  /** Chybí u karet a legend, které nejsou tabulka. */
  readonly places?: TablePlaces;
}

/** Je v řádcích sloupce číslo? Jen u čísel mají smysl desetinná místa. */
const hasNumbers = (t: ScheduleTable, key: string) => t.rows.some((r) => typeof r.cells[key] === 'number');

function placesOf(l: TableLayout, t: ScheduleTable): TablePlaces {
  const { xs, ys, rows } = stripLines(l, { from: 0, to: l.rows.length }, 0);
  const words = wordWidths(l, t);
  return {
    columns: l.columns.map((c, i) => ({
      key: c.key,
      label: c.field?.label ?? t.picture ?? '',
      x0: xs[i] ?? 0,
      x1: xs[i + 1] ?? 0,
      ...(c.least > 0 && { least: c.least }),
      ...(typeof words[i] === 'number' && { word: Math.ceil(words[i] * 10) / 10 }),
      ...(c.field && hasNumbers(t, c.key) && { decimals: c.field.decimals }),
    })),
    rows: rows.map((r, k) => ({ kind: rowKind(r.kind), top: ys[k] ?? 0, bottom: ys[k + 1] ?? 0 })),
    width: l.width,
    height: -(ys.at(-1) ?? 0),
  };
}

/** Místa sloupců a řádků tabulky v jednom kuse; karty a legendy bez tabulky = null. */
export function tablePlaces(m: Model, id: Id): TablePlaces | null {
  const [def, t] = [m.schedules[id], scheduleTable(m, id)];
  if (!def || !t || isPlainLegend(def) || asCards(def, t)) return null;
  return placesOf(layoutTable(m, def, t, scheduleLook(m, def)), t);
}

/** Legenda, která se kreslí bez tabulky: ze stylu bere jen písmo, obrys a čáry. */
export const isPlainLegend = (def: ScheduleDef): boolean =>
  def.source === 'site-legend' || def.source === 'ceiling-legend';

const rectOf = (prims: readonly Primitive[]): Rect => {
  const b = envelope({ scale: 1, primitives: prims });
  return b
    ? { x: b.min.x, y: b.min.y, w: b.max.x - b.min.x, h: b.max.y - b.min.y }
    : { x: 0, y: 0, w: 0, h: 0 };
};

/** Náhled výkazu; výkaz chybí = null. */
export function schedulePreview(m: Model, id: Id): SchedulePreview | null {
  const def = m.schedules[id];
  const table = def && drawScheduleTable(m, id);
  if (!def || !table) return null;
  const places = tablePlaces(m, id);
  const body = rectOf(table.primitives);
  const place = places ? { x: 0, y: -places.height, w: places.width, h: places.height } : body;
  const title = scheduleTitle(m, def, place);
  const own = title ? titlePrimitives(title, sheetLook(m.display), id) : [];
  const primitives = [...own, ...table.primitives];
  return {
    drawing: { scale: 1, primitives },
    box: rectOf(primitives),
    ...(title && { title: title.back ?? { ...title.rect, w: Math.max(title.rect.w, place.w) } }),
    ...(places && { places }),
  };
}

/** Malá vymyšlená tabulka do galerie stylů. */
const SAMPLE: ScheduleTable = {
  id: 'ukazka',
  name: '',
  columns: [
    { key: 'number', label: 'Číslo', unit: '', decimals: 0, sum: false },
    { key: 'name', label: 'Název', unit: '', decimals: 0, sum: false },
    { key: 'area', label: 'Plocha', unit: '', decimals: 1, sum: true, right: true },
  ],
  rows: [
    { kind: 'item', cells: { number: '1.01', name: 'Zádveří', area: 5.8 } },
    { kind: 'item', cells: { number: '1.02', name: 'Kuchyň', area: 14.2 } },
    { kind: 'item', cells: { number: '1.03', name: 'Pokoj', area: 31.6 } },
    { kind: 'total', cells: { area: 51.6 }, label: 'Celkem' },
  ],
};

/** Ukázka stylu (galerie): malá tabulka bez šířek sloupců ze stylu. */
export function tableStyleSample(m: Model, style: TableStyle): { drawing: Drawing; box: Rect } {
  const look = styledLook(sheetLook(m.display), style);
  const l = layoutStyled({ ...style, columns: {} }, '', SAMPLE, look);
  const d = drawTable(l, style.id);
  return {
    drawing: { scale: 1, primitives: d.primitives },
    box: { x: 0, y: d.bottom, w: d.width, h: -d.bottom },
  };
}
