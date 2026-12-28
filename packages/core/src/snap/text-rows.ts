// Řádky zarovnání textů (připomínka uživatele 2026-12-13 k editoru razítka: srovnat písma různých velikostí):
// účaří, střed výšky a horní hrana každého textu kresby. Vložný bod textu leží uprostřed výšky (drafting/text.ts),
// takže vkládaný text výšky h se na účaří srovná vložným bodem o h/2 výš. Pro čáru (bez výšky) je posun 0.
// Výška písma je v mm papíru: v půdorysu se násobí měřítkem pohledu (`scale`), na papíře je 1.
import type { DraftItem } from '../drafting/types.ts';
import type { Path } from '../geometry/index.ts';
import { TEXT_DESCENT, TEXT_PAD } from '../sheet/text-place.ts';
import type { SnapRow } from './types.ts';

const LINES = [
  ['účaří', -0.5],
  ['střed textu', 0],
  ['horní hrana', 0.5],
] as const;

/** Řádky zarovnání pro bod kurzoru; `height` = výška vkládaného / taženého textu (chybí = bod čáry). */
export function textAlignRows(items: readonly DraftItem[], height?: number, scale = 1): SnapRow[] {
  const out: SnapRow[] = [];
  for (const d of items) {
    const s = d.shape;
    if (s.kind !== 'text') continue;
    for (const [label, k] of LINES) {
      const line = s.at.y + k * s.height * scale;
      const y = height === undefined ? line : line - k * height * scale;
      out.push({ y, line, from: { x: s.at.x, y: line }, label });
    }
  }
  return out;
}

/** O kolik je účaří textu nad čarou, když drží odsazení výkresu (sheet/text-place.ts); mm modelu. */
export const aboveLineShift = (scale: number, height: number) => (TEXT_PAD + TEXT_DESCENT * height) * scale;

/**
 * Účaří na vodorovné čáře nebo hraně (standard ručního kreslení 2.9) a text nad čarou s odsazením výkresu.
 * Bere jen úseky, nad kterými bod `x` leží (s přesahem `reach`).
 */
export function baselineRows(
  segments: readonly Path[],
  x: number,
  reach: number,
  height: number,
  scale: number,
): SnapRow[] {
  return segments.flatMap((s): SnapRow[] => {
    if (s.kind !== 'line' || Math.abs(s.start.y - s.end.y) > 0.5) return [];
    const [x0, x1] = [Math.min(s.start.x, s.end.x), Math.max(s.start.x, s.end.x)];
    if (x1 - x0 < 1 || x < x0 - reach || x > x1 + reach) return [];
    const line = s.start.y;
    const from = { x: Math.min(Math.max(x, x0), x1), y: line };
    const base = line + (height * scale) / 2;
    return [
      { y: base, line, from, label: 'účaří na čáře' },
      { y: base + aboveLineShift(scale, height), line, from, label: 'nad čarou s odsazením' },
    ];
  });
}
