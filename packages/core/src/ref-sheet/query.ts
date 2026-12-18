// Dotaz na položky listu (navrh-pdf-podklad 5, pdf_query): filtr podle oblasti, hladin, barev, druhů a obdélníku,
// odpověď v mm papíru zaokrouhlená na 0,001 mm, stránkovaná (cursor) a držená pod ~30 kB. S rámcem (frame, PM2)
// jsou souřadnice odpovědi ve skutečných mm pohledu nebo podlaží; filtry zůstávají v mm papíru.
import { segOf } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/vec.ts';
import { itemBox, overlaps } from './bbox.ts';
import { frameError, frameItem, type RefFrame } from './frame.ts';
import { regionHas, type RefRegion } from './regions.ts';
import type { RefItem, RefItemKind, RefSheet, RefRect } from './types.ts';

export interface RefQuery {
  readonly region?: string;
  readonly layers?: readonly string[];
  readonly colors?: readonly string[];
  readonly kinds?: readonly RefItemKind[];
  readonly bbox?: RefRect;
  readonly limit?: number;
  readonly cursor?: string;
  /** Rámec pohledu: odpověď ve skutečných mm (měřítko, počátek, natočení, umístění). */
  readonly frame?: RefFrame;
}

export interface RefQueryResult {
  readonly total: number;
  readonly from: number;
  readonly items: readonly Record<string, unknown>[];
  /** Další stránka; chybí = konec. */
  readonly cursor?: string;
}

/** Chyba dotazu s nápovědou (neznámá oblast, hladina, druh). */
export class RefQueryError extends Error {}

export const QUERY_LIMIT = 200;
/** Rozpočet znaků položek jedné odpovědi (celá odpověď < 30 kB). */
export const QUERY_BUDGET = 24_000;

const KINDS: readonly RefItemKind[] = ['line', 'arc', 'circle', 'polyline', 'curve', 'fill', 'text'];
const r = (x: number) => Math.round(x * 1000) / 1000;
const p = (v: Vec2) => [r(v.x), r(v.y)];

/** Tvar položky do odpovědi: body jako [x, y], krátké klíče. */
function shapeOut(it: RefItem): Record<string, unknown> {
  switch (it.kind) {
    case 'line':
      return { a: p(it.a), b: p(it.b) };
    case 'arc':
      return { c: p(it.c), r: r(it.r), a: p(it.a), b: p(it.b), sweep: r(it.sweep) };
    case 'circle':
      return { c: p(it.c), r: r(it.r) };
    case 'polyline': {
      const n = it.points.length;
      const arcs = it.bulges.flatMap((k, i) => {
        const s = segOf(it.points[i] as Vec2, it.points[(i + 1) % n] as Vec2, k);
        return s.arc ? [{ seg: i, c: p(s.arc.center), r: r(s.arc.radius) }] : [];
      });
      return {
        points: it.points.map(p),
        bulges: it.bulges.map((k) => Math.round(k * 1e6) / 1e6),
        closed: it.closed,
        ...(arcs.length ? { arcs } : {}),
      };
    }
    case 'curve':
      return { a: p(it.a), c1: p(it.c1), c2: p(it.c2), b: p(it.b) };
    case 'fill':
      return { points: it.points.map(p) };
    case 'text':
      return { str: it.str, at: p(it.at), angle: r(it.angle), height: r(it.height), length: r(it.textWidth) };
  }
}

/** Položka do odpovědi. */
export function itemOut(it: RefItem): Record<string, unknown> {
  const style =
    it.kind === 'text' ? {} : { width: r(it.width), ...(it.dash ? { dash: it.dash.map(r) } : {}) };
  return { id: it.id, kind: it.kind, layer: it.layer, color: it.color, ...style, ...shapeOut(it) };
}

/** Obdélník v mm papíru: čtyři konečná čísla, jinak chyba dotazu (ne tichý prázdný výsledek). */
export function checkRect(rect: unknown, what = 'bbox'): RefRect {
  const o = (rect ?? {}) as Record<string, unknown>;
  const keys = ['x0', 'y0', 'x1', 'y1'];
  if (!keys.every((k) => typeof o[k] === 'number' && Number.isFinite(o[k])))
    throw new RefQueryError(`${what} musí mít čísla x0, y0, x1, y1 v mm papíru.`);
  return rect as RefRect;
}

/** Tvar vstupů: seznamy řetězců, konečný limit, cursor jen číslice. */
function checkShape(q: RefQuery): void {
  for (const [name, list] of [
    ['layers', q.layers],
    ['colors', q.colors],
    ['kinds', q.kinds],
  ] as const)
    if (list !== undefined && !(Array.isArray(list) && list.every((x) => typeof x === 'string')))
      throw new RefQueryError(`${name} musí být seznam textů.`);
  if (q.bbox !== undefined) checkRect(q.bbox);
  if (q.limit !== undefined && !Number.isFinite(q.limit)) throw new RefQueryError('limit musí být číslo.');
  if (q.cursor !== undefined && !/^\d+$/.test(q.cursor))
    throw new RefQueryError(`Neplatný cursor ${q.cursor}.`);
  const fe = q.frame === undefined ? null : frameError(q.frame);
  if (fe) throw new RefQueryError(fe);
}

function check(q: RefQuery, sheet: RefSheet, regions: readonly RefRegion[]) {
  checkShape(q);
  const region = q.region === undefined ? null : regions.find((x) => x.id === q.region);
  if (region === undefined)
    throw new RefQueryError(
      `Oblast ${q.region} neexistuje, list má ${regions.map((x) => x.id).join(', ') || 'žádné oblasti'}.`,
    );
  const names = new Set(sheet.layers.map((l) => l.name));
  const bad = (q.layers ?? []).filter((l) => !names.has(l));
  if (bad.length)
    throw new RefQueryError(`Hladina ${bad.join(', ')} neexistuje; hladiny: ${[...names].join(', ')}.`);
  const badKind = (q.kinds ?? []).filter((k) => !KINDS.includes(k));
  if (badKind.length)
    throw new RefQueryError(`Druh ${badKind.join(', ')} neexistuje; druhy: ${KINDS.join(', ')}.`);
  return region;
}

/** Položky listu podle filtru. */
export function filterItems(sheet: RefSheet, regions: readonly RefRegion[], q: RefQuery): RefItem[] {
  const region = check(q, sheet, regions);
  const layers = q.layers?.length ? new Set(q.layers) : null;
  const colors = q.colors?.length ? new Set(q.colors.map((c) => c.toLowerCase())) : null;
  const kinds = q.kinds?.length ? new Set(q.kinds) : null;
  return sheet.items.filter(
    (it) =>
      (!layers || layers.has(it.layer)) &&
      (!colors || colors.has(it.color.toLowerCase())) &&
      (!kinds || kinds.has(it.kind)) &&
      (!region || regionHas(region, it)) &&
      (!q.bbox || overlaps(itemBox(it), q.bbox)),
  );
}

/** Dotaz se stránkováním: nejvýš limit položek a rozpočet znaků; cursor = pořadí první položky další stránky. */
export function queryItems(sheet: RefSheet, regions: readonly RefRegion[], q: RefQuery): RefQueryResult {
  const all = filterItems(sheet, regions, q);
  const from = q.cursor ? Number.parseInt(q.cursor, 10) : 0;
  if (!Number.isInteger(from) || from < 0 || from > all.length)
    throw new RefQueryError(`Neplatný cursor ${q.cursor}.`);
  const limit = Math.max(1, Math.min(q.limit ?? QUERY_LIMIT, QUERY_LIMIT));
  const items: Record<string, unknown>[] = [];
  let size = 0;
  let i = from;
  while (i < all.length && items.length < limit) {
    const it = all[i] as RefItem;
    const out = itemOut(q.frame ? frameItem(q.frame, it) : it);
    const len = JSON.stringify(out).length + 1;
    if (items.length > 0 && size + len > QUERY_BUDGET) break;
    items.push(out);
    size += len;
    i++;
  }
  return { total: all.length, from, items, ...(i < all.length ? { cursor: String(i) } : {}) };
}
