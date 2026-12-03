// Kresba pohledu a řezu pro plátna oken: jediné místo, kudy si sandbox bere kresbu z jádra při překreslení
// (revize 54-1, 61-2). Počítadlo sestavení hlídá test výkonu (render/redraw-perf.test.ts).
import { drawSection, drawView, type Drawing, type Id, type Model } from '@bim-light/core';
import { drawOptionsOf } from '../session/screen.ts';
import type { Session } from '../session/session.ts';

/** Kolikrát se kresba počítala z modelu (ne kolikrát se vykreslila na plátno). */
export interface DrawStats {
  view: number;
  section: number;
}

const STATS = new WeakMap<Session, DrawStats>();

/** Počítadla sestavení kresby tohoto sezení. */
export function drawStats(s: Session): DrawStats {
  let st = STATS.get(s);
  if (!st) STATS.set(s, (st = { view: 0, section: 0 }));
  return st;
}

/** Kresba pohledu `viewId` z modelu `model` s volbami okna (průchozí materiál, konstrukční zobrazení). */
export function viewDrawing(s: Session, model: Model, viewId: Id): Drawing {
  drawStats(s).view++;
  return drawView(model, viewId, drawOptionsOf(s.screen));
}

/** Kresba řezu / pohledu `sectionId` z modelu `model`. */
export function sectionDrawing(s: Session, model: Model, sectionId: Id): Drawing {
  drawStats(s).section++;
  return drawSection(model, sectionId);
}
