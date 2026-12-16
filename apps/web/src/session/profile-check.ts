// Živá kontrola obrysu profilu v okně Editoru 2D (ED5, Rozhodl Code 46, 47): výsledek jádra pro panel bloku
// (✓ / hlášky) a červené značky v místě chyby. Počítá se jednou na stav modelu (ne při každém pohybu myši).
import { profileCheck, profileOfBlock, type ContourResult, type Id, type Model } from '@bim-light/core';

const cache = new WeakMap<Model, Map<Id, ContourResult | null>>();

/** Kontrola obrysu bloku profilu; null = blok není profil. */
export function liveProfileCheck(m: Model, blockId: Id): ContourResult | null {
  let byBlock = cache.get(m);
  if (!byBlock) cache.set(m, (byBlock = new Map()));
  if (byBlock.has(blockId)) return byBlock.get(blockId) ?? null;
  const p = profileOfBlock(m, blockId);
  const r = p ? profileCheck(m, p) : null;
  byBlock.set(blockId, r);
  return r;
}
