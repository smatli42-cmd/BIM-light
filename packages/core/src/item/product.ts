// Výrobek typu předmětu (docs/navrh-zarizovaci-predmety.md kap. 7, Z6): výrobce, kód a popis do výpisu. Spotřebič má
// výrobce a kód ve svých údajích (`appliance`), aby nebyly v typu dvakrát; ostatní předměty v `product`.
import type { ItemProduct, ItemType } from './types.ts';

export interface ProductText {
  readonly maker: string;
  readonly code: string;
  /** Popis do výpisu; '' = složí se z druhu a měr. */
  readonly description: string;
}

export function productOf(t: Pick<ItemType, 'product' | 'appliance'> | undefined): ProductText {
  const own = t?.appliance ?? t?.product;
  return {
    maker: own?.maker?.trim() ?? '',
    code: own?.code?.trim() ?? '',
    description: t?.product?.description?.trim() ?? '',
  };
}

/** Typ se změněným výrobkem; prázdný údaj se neukládá. */
export function withProduct(t: ItemType, change: ItemProduct): ItemType {
  const next = { ...productOf(t), ...change };
  const { product: _old, ...rest } = t;
  const own = t.appliance ? { description: next.description } : next;
  const kept = Object.entries(own).flatMap(([k, v]) => (v.trim() ? [[k, v.trim()] as const] : []));
  return {
    ...rest,
    ...(kept.length && { product: Object.fromEntries(kept) }),
    ...(t.appliance && {
      appliance: { ...t.appliance, maker: next.maker.trim(), code: next.code.trim() },
    }),
  };
}
