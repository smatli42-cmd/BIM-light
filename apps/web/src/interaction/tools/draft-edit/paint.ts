// Pomocné čáry úprav 2D kresby (ED1) pro všechny plochy: okno Protáhnout, gumová čára od posledního bodu,
// a kresba, kterou úprava změní (porovnání náhledu z jádra s modelem).
import type { DraftItem, Model, Vec2 } from '@bim-light/core';
import type { DraftEditEngine } from './engine.ts';

/** Úsečky náhledu: rámeček okna (Protáhnout první dva body) a čára od posledního bodu ke kurzoru. */
export function editLines(e: DraftEditEngine): [Vec2, Vec2][] {
  const pts = e.inputs.map((i) => i.point);
  const cur = e.cur;
  const out: [Vec2, Vec2][] = [];
  if (!cur || e.selecting) return out;
  if (e.kind === 'draftStretch' && pts.length < 2) {
    const a = pts[0];
    if (!a) return out;
    const c1 = { x: cur.x, y: a.y };
    const c2 = { x: a.x, y: cur.y };
    return [
      [a, c1],
      [c1, cur],
      [cur, c2],
      [c2, a],
    ];
  }
  const last = pts.at(-1);
  if (last && e.kind !== 'draftBreak') out.push([last, cur]);
  return out;
}

/** Položky kresby, které náhled změnil nebo přidal (kreslí se barvou náhledu na ploše bez previewModel). */
export function changedDrafts(before: Model, after: Model | null): DraftItem[] {
  if (!after) return [];
  return Object.values(after.drafts).filter((d) => before.drafts[d.id] !== d);
}
