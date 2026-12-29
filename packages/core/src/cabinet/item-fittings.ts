// Doplňky stolu v kování (navrh-jednotny-predmet J3, Rozhodl Code J3 5): průchodka, blok zásuvek, zásuvka pod
// deskou a kabelový žlab jsou předměty uložené na dílcích skříně / stolu (funkce hardware a electrical, J4).
// Seznam kování je dál ukazuje řádkem „název + velikost“ jako dřív doplňky (A4) – stejné sečtené. Spotřebiče
// a nábytek na dílci (tiskárna na stole) kování nejsou.
import type { Id } from '../ids/index.ts';
import { isFitting } from '../item/functions.ts';
import { itemShape } from '../item/frame.ts';
import { faceOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';

/** Kusy uložené na ploše některého dílce skříně / stolu `cabinetId`. */
export const itemsOnCabinet = (m: Model, cabinetId: Id): Item[] =>
  Object.values(m.items ?? {}).filter((it) => {
    const h = faceOf(it)?.host;
    return !!h && 'board' in h && h.board[0] === cabinetId;
  });

/** Doplňky stolu / skříně: kování a el. přístroje na jejích dílcích (panel Doplňky desky, výpis kování). */
export const tableAccessories = (m: Model, cabinetId: Id): Item[] =>
  itemsOnCabinet(m, cabinetId).filter((it) => isFitting(m.itemTypes[it.typeId]));

export interface ItemFittingRow {
  readonly name: string;
  readonly kind: 'accessory';
  readonly length: number;
  readonly count: number;
}

/** Velikost doplňku do názvu řádku a jeho délka; vlastní díl bez šířky a hloubky v parametrech = míry tvaru. */
function sizeOf(m: Model, it: Item, p: Readonly<Record<string, unknown>>): { size: string; length: number } {
  if (typeof p.diameter === 'number') return { size: ` ø ${p.diameter} mm`, length: p.diameter };
  if (typeof p.width === 'number' && typeof p.depth === 'number')
    return { size: ` ${p.width} × ${p.depth} mm`, length: p.width };
  const s = itemShape(m, it);
  if (!s) return { size: '', length: 0 };
  const [w, d, h] = [s.width, s.depth, s.height].map(Math.round) as [number, number, number];
  return { size: ` ${w} × ${d} × ${h} mm`, length: w };
}

/**
 * Řádky kování z doplňků na dílcích skříně: průchodka „ø průměr“, ostatní „šířka × hloubka“, vlastní díl
 * „šířka × hloubka × výška“ (mm).
 */
export function itemFittingRows(m: Model | undefined, cabinetId: Id): ItemFittingRow[] {
  if (!m) return [];
  const rows = new Map<string, ItemFittingRow>();
  for (const it of tableAccessories(m, cabinetId)) {
    const t = m.itemTypes[it.typeId];
    if (!t) continue;
    const p = { ...t.params, ...it.params };
    const { size, length } = sizeOf(m, it, p);
    const name = `${t.name}${size}`;
    rows.set(name, { name, kind: 'accessory', length, count: (rows.get(name)?.count ?? 0) + 1 });
  }
  return [...rows.values()];
}
