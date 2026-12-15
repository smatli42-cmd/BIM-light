// Grafika výběru a zvýraznění (standard ručního kreslení 2.14, pokyn uživatele 2026-12-15): „každá zvýrazněná
// čára nejenom změní barvu, ale o něco se ztlustí“. Jedno místo pro všechny plochy (půdorys, řez, výkres,
// razítko, Editor 2D): barva + ztluštění o pevný počet px obrazovky nad skutečnou tloušťkou – nemění se
// s měřítkem a platí i s vlasovými čarami. Kresba sama (tisk) se nemění.
import type { Primitive } from '@bim-light/core';
import { AUX, FLASH, SELECT } from './overlay.ts';
import { drawPrimitive, type RenderContext } from './primitives.ts';

export type Mark = 'hover' | 'select' | 'flash';

/** Ztluštění v px obrazovky: pod kurzorem +2, vybraná +3. */
export const MARK_PX: Readonly<Record<Mark, number>> = { hover: 2, select: 3, flash: 3 };
export const MARK_COLOR: Readonly<Record<Mark, string>> = { hover: AUX, select: SELECT, flash: FLASH };

/** Vykreslí primitivum jako zvýrazněné (pod kurzorem / vybrané / blikající kóta). */
export function drawMarked(r: RenderContext, p: Primitive, mark: Mark) {
  drawPrimitive(r, p, MARK_COLOR[mark], MARK_PX[mark]);
}
