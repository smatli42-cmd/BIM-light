// Živá kontrola obrysu profilu v okně Editoru 2D (ED5, Rozhodl Code 50, 51): výsledek jádra pro panel bloku
// (✓ / hlášky) a červené značky v místě chyby; stejně obrys dílce skříně a dráha lišty (atyp A3b). Počítá se jednou na stav modelu (ne při každém pohybu myši).
import {
  outlineBlockCheck,
  pathBlockCheck,
  type PathResult,
  profileCheck,
  profileOfBlock,
  type ContourResult,
  type Id,
  type Model,
} from '@bim-light/core';

export type LiveCheck = ContourResult | PathResult;

const cache = new WeakMap<Model, Map<Id, LiveCheck | null>>();

/** Kontrola obrysu bloku profilu, obrysu dílce nebo dráhy lišty (A3b); null = blok není nic z toho. */
export function liveProfileCheck(m: Model, blockId: Id): LiveCheck | null {
  let byBlock = cache.get(m);
  if (!byBlock) cache.set(m, (byBlock = new Map()));
  if (byBlock.has(blockId)) return byBlock.get(blockId) ?? null;
  const p = profileOfBlock(m, blockId);
  const r = p ? profileCheck(m, p) : (outlineBlockCheck(m, blockId) ?? pathBlockCheck(m, blockId));
  byBlock.set(blockId, r);
  return r;
}
