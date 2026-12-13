// Řádky zarovnání textů (připomínka uživatele 2026-12-13 k editoru razítka: srovnat písma různých velikostí):
// účaří, střed výšky a horní hrana každého textu kresby. Vložný bod textu leží uprostřed výšky (drafting/text.ts),
// takže vkládaný text výšky h se na účaří srovná vložným bodem o h/2 výš. Pro čáru (bez výšky) je posun 0.
import type { DraftItem } from '../drafting/types.ts';
import type { SnapRow } from './types.ts';

const LINES = [
  ['účaří', -0.5],
  ['střed textu', 0],
  ['horní hrana', 0.5],
] as const;

/** Řádky zarovnání pro bod kurzoru; `height` = výška vkládaného / taženého textu (chybí = bod čáry). */
export function textAlignRows(items: readonly DraftItem[], height?: number): SnapRow[] {
  const out: SnapRow[] = [];
  for (const d of items) {
    const s = d.shape;
    if (s.kind !== 'text') continue;
    for (const [label, k] of LINES) {
      const line = s.at.y + k * s.height;
      const y = height === undefined ? line : line - k * height;
      out.push({ y, line, from: { x: s.at.x, y: line }, label });
    }
  }
  return out;
}
