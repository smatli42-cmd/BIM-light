// Pomocné čáry úprav 2D kresby (ED1) pro všechny plochy: okno výběru a Protáhnout, gumová čára od bodu,
// a kresba, kterou úprava změní (porovnání náhledu z jádra s modelem).
import type { DraftItem, Model, Vec2 } from '@bim-light/core';
import type { DraftEditEngine } from './engine.ts';
import { rectLines } from './select-phase.ts';

/**
 * Úsečky náhledu: okno výběru, rámeček okna Protáhnout a gumová čára od posledního zadaného bodu (ne od
 * kliknuté položky – výběr se ukazuje zvýrazněním, ne čárou; pokyn uživatele 2026-12-15).
 */
export function editLines(e: DraftEditEngine): [Vec2, Vec2][] {
  const cur = e.cur;
  if (!cur) return [];
  if (e.selecting) return e.pick.lines(cur);
  const pts = e.inputs.map((i) => i.point);
  if (e.kind === 'draftStretch' && pts.length < 2) return pts[0] ? rectLines(pts[0], cur) : [];
  const last = e.lastPoint();
  return last && e.step?.kind === 'point' && e.kind !== 'draftBreak' ? [[last, cur]] : [];
}

/** Položky kresby, které náhled změnil nebo přidal (kreslí se barvou náhledu na ploše bez previewModel). */
export function changedDrafts(before: Model, after: Model | null): DraftItem[] {
  if (!after) return [];
  return Object.values(after.drafts).filter((d) => before.drafts[d.id] !== d);
}
