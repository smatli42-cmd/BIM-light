// Kresba uvnitř definice (blok 2D, vlastní razítko): není to prvek podlaží ani výkresu, patří ke své definici
// a chodí s ní – do šablony i při kopii mezi projekty (revize 2026-12-24, RD-5).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { DraftItem } from './types.ts';

/** Části modelu, jejichž záznamy mají vlastní kresbu. */
export const DRAWN_PARTS = ['blocks', 'titleBlocks'] as const;
export type DrawnPart = (typeof DRAWN_PARTS)[number];

/** Definice, do které kresba patří; null = kresba podlaží, řezu nebo výkresu. */
export function draftDefinition(d: DraftItem): { part: DrawnPart; id: Id } | null {
  if (d.owner.kind === 'block') return { part: 'blocks', id: d.owner.blockId };
  if (d.owner.kind === 'titleBlock') return { part: 'titleBlocks', id: d.owner.titleBlockId };
  return null;
}

/** Kresby, které patří definicím modelu `m` (výchozí = všem definicím, které kresbu mají). */
export function definitionDrafts(from: Model, m: Model = from): Record<Id, DraftItem> {
  return Object.fromEntries(
    Object.entries(from.drafts).filter(([, d]) => {
      const def = draftDefinition(d);
      return def && m[def.part]?.[def.id];
    }),
  );
}
