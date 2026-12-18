// Doplňky stolu v kování (navrh-jednotny-predmet J3, Rozhodl Code J3 5): průchodka, blok zásuvek, zásuvka pod
// deskou a kabelový žlab jsou předměty uložené na dílcích skříně / stolu (IfcDiscreteAccessory, IfcOutlet).
// Seznam kování je dál ukazuje řádkem „název + velikost“ jako dřív doplňky (A4) – stejné sečtené. Spotřebiče
// a nábytek na dílci (tiskárna na stole) kování nejsou.
import type { Id } from '../ids/index.ts';
import { faceOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';

const FITTING_CLASSES = new Set(['IfcDiscreteAccessory', 'IfcOutlet']);

/** Kusy uložené na ploše některého dílce skříně / stolu `cabinetId`. */
export const itemsOnCabinet = (m: Model, cabinetId: Id): Item[] =>
  Object.values(m.items ?? {}).filter((it) => {
    const h = faceOf(it)?.host;
    return !!h && 'board' in h && h.board[0] === cabinetId;
  });

/** Doplňky stolu / skříně: kování a el. přístroje na jejích dílcích (panel Doplňky desky, výpis kování). */
export const tableAccessories = (m: Model, cabinetId: Id): Item[] =>
  itemsOnCabinet(m, cabinetId).filter((it) => FITTING_CLASSES.has(it.ifcClass));

export interface ItemFittingRow {
  readonly name: string;
  readonly kind: 'accessory';
  readonly length: number;
  readonly count: number;
}

/** Řádky kování z doplňků na dílcích skříně: průchodka „ø průměr“, ostatní „šířka × hloubka“ (mm). */
export function itemFittingRows(m: Model | undefined, cabinetId: Id): ItemFittingRow[] {
  if (!m) return [];
  const rows = new Map<string, ItemFittingRow>();
  for (const it of tableAccessories(m, cabinetId)) {
    const t = m.itemTypes[it.typeId];
    if (!t) continue;
    const p = { ...t.params, ...it.params };
    const d = typeof p.diameter === 'number' ? p.diameter : undefined;
    const size = d !== undefined ? `ø ${d}` : `${p.width} × ${p.depth}`;
    const name = `${t.name} ${size} mm`;
    const length = d ?? (Number(p.width) || 0);
    rows.set(name, { name, kind: 'accessory', length, count: (rows.get(name)?.count ?? 0) + 1 });
  }
  return [...rows.values()];
}
