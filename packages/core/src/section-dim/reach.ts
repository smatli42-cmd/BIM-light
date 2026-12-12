// Dosah kótovaného dílce napříč kótou (pokyn uživatele 2026-12-12 „u kot musi fungovat odkazove cary jako
// u normalnich kot“): odkazová čára kóty v řezu vede od okraje dílce (s mezerou) ke kótovací čáře. U svislé
// kóty (úrovně) je to rozsah dílce po výkrese (u), u vodorovné (boky) rozsah výškový (z). Jen dílce skříní;
// u ostatních odkazů zůstává krátká odkazová čára napříč kótovací čarou.
import { boardSpan } from '../cabinet/board-refs.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import type { SectionDimRef } from './types.ts';

/** Rozsah prvku napříč kótou [od, do]; null = neznámý (krátká odkazová čára). */
export function sectionRefReach(model: Model, s: Section, ref: SectionDimRef): [number, number] | null {
  if (ref.kind === 'board') {
    const b = boardSpan(model, s, ref.cabinetId, ref.boardId);
    return b ? [b.u0, b.u1] : null;
  }
  if (ref.kind === 'side' && ref.boardId) {
    const b = boardSpan(model, s, ref.elementId, ref.boardId);
    return b ? [b.z0, b.z1] : null;
  }
  return null;
}
