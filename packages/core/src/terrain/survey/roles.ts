// Význam hladin výkresu podle obsahu, ne podle jejich názvu (navrh-teren 3.2). Uživatel ho v okně změní.
import type { LayerRole } from '../survey-types.ts';
import type { ContentRow, DrawingContent } from './dxf-content.ts';
import { heightOf, indexed, ownTexts, voteAll, type Vote } from './vote.ts';

const MARKS = ['point', 'block', 'cross', 'circle'];
const isMark = (r: ContentRow) => MARKS.includes(r.kind);

/** Role hladin podle obsahu: výšky jsou desetinná čísla, která mají od bodů stejný posun. */
export function guess(c: DrawingContent): Record<string, LayerRole> {
  const roles: Record<string, LayerRole> = {};
  for (const r of c.rows) roles[r.key] = r.kind === 'lines' ? 'edges' : 'none';
  const markRows = c.rows.filter(isMark);
  const marks = indexed(c.marks, new Set(markRows.map((r) => r.key)));
  let best: { row: ContentRow; vote: Vote } | null = null;
  for (const row of c.rows) {
    if (row.kind !== 'dec' || row.count < 3) continue;
    const texts = indexed(c.texts, new Set([row.key]));
    const own = new Set(ownTexts(marks, texts).keys());
    const seen = voteAll(marks, texts, heightOf(texts));
    const vote = own.size > (seen?.marks.size ?? 0) ? { at: [0, 0] as const, anchor: 'start' as const, marks: own } : seen; // prettier-ignore
    if (vote && vote.marks.size >= 3 && (!best || vote.marks.size > best.vote.marks.size))
      best = { row, vote };
  }
  const hits = (r: ContentRow) =>
    [...(best?.vote.marks ?? [])].filter((i) => c.marks[i]?.row === r.key).length;
  const good = markRows.filter((r) => hits(r) >= r.count * 0.3);
  // Bez vzoru: body jsou POINT, jinak nejčetnější značka.
  const plain = markRows.filter((r) => r.kind === 'point');
  const most = [...markRows].sort((a, b) => b.count - a.count).slice(0, 1);
  for (const r of good.length ? good : plain.length ? plain : most) roles[r.key] = 'points';
  const decimals = c.rows.filter((r) => r.kind === 'dec').sort((a, b) => b.count - a.count);
  const heights = best?.row ?? decimals[0];
  if (heights) roles[heights.key] = 'heights';
  const numbers = numbersRow(c, roles);
  if (numbers) roles[numbers] = 'numbers';
  return roles;
}

/** Hladina s čísly bodů: celá čísla u většiny bodů, skoro žádné se neopakuje. */
function numbersRow(c: DrawingContent, roles: Record<string, LayerRole>): string | null {
  const marks = rowsOf(c.marks, roles, 'points');
  for (const row of c.rows) {
    if (row.kind !== 'int' || row.count < marks.length * 0.4) continue;
    const texts = indexed(c.texts, new Set([row.key]));
    const vote = voteAll(marks, texts, heightOf(texts));
    const unique = new Set(texts.map((t) => t.item.text)).size;
    const hits = Math.max(vote?.marks.size ?? 0, ownTexts(marks, texts).size);
    if (hits > marks.length * 0.5 && unique > texts.length * 0.9) return row.key;
  }
  return null;
}

export function rowsOf<T extends { readonly row: string }>(list: readonly T[], roles: Readonly<Record<string, LayerRole>>, role: LayerRole) {
  return indexed(list, new Set(Object.keys(roles).filter((k) => roles[k] === role)));
} // prettier-ignore
