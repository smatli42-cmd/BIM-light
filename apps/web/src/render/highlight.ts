// Grafika výběru a zvýraznění (standard ručního kreslení 2.14, pokyn uživatele 2026-12-15): „každá zvýrazněná
// čára nejenom změní barvu, ale o něco se ztlustí“. Jedno místo pro všechny plochy (půdorys, řez, výkres,
// razítko, Editor 2D): barva + ztluštění o pevný počet px obrazovky nad skutečnou tloušťkou – nemění se
// s měřítkem a platí i s vlasovými čarami. Kresba sama (tisk) se nemění.
import { SYMBOL_MASK_ROLE, type Primitive } from '@bim-light/core';
import { AUX, FLASH, SELECT } from './overlay.ts';
import { PAPER_BG } from './paper.ts';
import { drawPrimitive, type RenderContext } from './primitives.ts';

export type Mark = 'hover' | 'select' | 'flash';

/** Ztluštění v px obrazovky: pod kurzorem +2, vybraná +3. */
export const MARK_PX: Readonly<Record<Mark, number>> = { hover: 2, select: 3, flash: 3 };
export const MARK_COLOR: Readonly<Record<Mark, string>> = { hover: AUX, select: SELECT, flash: FLASH };

/** Úloha výplně šipky ve značce řezu (jádro section/draw). */
export const CUT_ARROW = 'šipka řezu';

/** Vykreslí primitivum jako zvýrazněné (pod kurzorem / vybrané / blikající kóta). */
export function drawMarked(r: RenderContext, p: Primitive, mark: Mark) {
  // Maska (kolečko popisky nábytku) zůstane v barvě papíru, zvýrazní se jen čára a text nad ní.
  if (p.kind === 'fill' && p.source.role === SYMBOL_MASK_ROLE)
    return drawPrimitive(r, { ...p, color: PAPER_BG[r.paper ?? 'light'] });
  // Šipka značky řezu je výplň s vlastní barvou: zvýrazní se s celou značkou.
  const q = p.kind === 'fill' && p.source.role === CUT_ARROW ? { ...p, color: MARK_COLOR[mark] } : p;
  drawPrimitive(r, q, MARK_COLOR[mark], MARK_PX[mark]);
}
