// Živá kontrola obrysu profilu v okně Editoru 2D (ED5, Rozhodl Code 50, 51): výsledek jádra pro panel bloku
// (✓ / hlášky) a červené značky v místě chyby; stejně obrys dílce skříně (atyp A3b). Počítá se jednou na stav modelu (ne při každém pohybu myši).
import {
  outlineBlockCheck,
  profileCheck,
  profileOfBlock,
  type ContourResult,
  type Id,
  type Model,
} from '@bim-light/core';

const cache = new WeakMap<Model, Map<Id, ContourResult | null>>();

/** Kontrola obrysu bloku profilu nebo obrysu dílce (A3b); null = blok není ani jedno. */
export function liveProfileCheck(m: Model, blockId: Id): ContourResult | null {
  let byBlock = cache.get(m);
  if (!byBlock) cache.set(m, (byBlock = new Map()));
  if (byBlock.has(blockId)) return byBlock.get(blockId) ?? null;
  const p = profileOfBlock(m, blockId);
  const r = p ? profileCheck(m, p) : outlineBlockCheck(m, blockId);
  byBlock.set(blockId, r);
  return r;
}
