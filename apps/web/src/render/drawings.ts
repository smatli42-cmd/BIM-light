// Kresba pohledu a řezu pro plátna oken: jediné místo, kudy si aplikace bere kresbu z jádra při překreslení
// (revize 54-1, 61-2). Hotová kresba je v mezipaměti jádra (draw-cache) podle modelu, pohledu a voleb okna;
// pohyb myši, posun a zoom ji jen vykreslí. Počet sestavení hlídá test výkonu (render/redraw-perf.test.ts).
import { DrawingCache, type Drawing, type DrawingCacheStats, type Id, type Model } from '@bim-light/core';
import { drawOptionsOf } from '../session/screen.ts';
import type { Session } from '../session/session.ts';

const CACHES = new WeakMap<Session, DrawingCache>();

/** Mezipaměť kreseb tohoto sezení (společná pro všechna jeho okna). */
export function drawings(s: Session): DrawingCache {
  let c = CACHES.get(s);
  if (!c) CACHES.set(s, (c = new DrawingCache()));
  return c;
}

/** Kolikrát se kresba počítala z modelu (ne kolikrát se vykreslila na plátno). */
export const drawStats = (s: Session): DrawingCacheStats => drawings(s).stats;

/**
 * Kresba pohledu `viewId` s volbami okna (průchozí materiál, konstrukční zobrazení). Jiný model než model
 * sezení je zkušební model rozdělaného nástroje (náhled): má vlastní malou přihrádku mezipaměti.
 */
export function viewDrawing(s: Session, model: Model, viewId: Id): Drawing {
  return drawings(s).view(model, viewId, drawOptionsOf(s.screen), model !== s.model);
}

/** Kresba řezu / pohledu `sectionId`; zkušební model nástroje (náhled) jde do přihrádky náhledů. */
export function sectionDrawing(s: Session, model: Model, sectionId: Id): Drawing {
  return drawings(s).section(model, sectionId, model !== s.model);
}
