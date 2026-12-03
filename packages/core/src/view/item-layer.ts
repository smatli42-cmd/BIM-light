// Vrstva prvku podle registru druhů (revize 63-1): jedno místo pro „na které vrstvě prvek leží“ – kartu prvku
// i rychlé volby vrstev v rozhraní. Vrstvu určuje kategorie druhu, u anotací jejich skupina anotací (základ 28).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { itemOf, type ModelItem } from '../rules/items.ts';
import { layerForCategory } from './effective.ts';

/** Vrstva kategorie prvku, u anotace její skupina anotací; null = druh bez vrstvy (skupina, krov, vikýř). */
export function itemLayerId(m: Model, it: ModelItem): Id | null {
  const r = rulesFor(it.kind);
  if (r.annotation) return (it.record as { annotationLayerId?: Id }).annotationLayerId ?? null;
  return (r.category && layerForCategory(m.display, r.category)?.id) || null;
}

/** Vrstva prvku podle id; neznámé id = null. */
export function layerIdOf(m: Model, id: Id): Id | null {
  const it = itemOf(m, id);
  return it ? itemLayerId(m, it) : null;
}
