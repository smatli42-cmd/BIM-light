// Význam hladin výkresu podle obsahu, ne podle jejich názvu (navrh-teren 3.2). Uživatel ho v okně změní.
import type { LayerRole } from '../survey-types.ts';
import type { ContentRow, DrawingContent, DrawLine } from './dxf-content.ts';
import { isCadastreLayer } from './codes.ts';
import { EdgeWalls } from './edge-cross.ts';
import { joinedLines, SHORTEST } from './edge-lines.ts';
import { heightOf, indexed, ownTexts, voteAll, type Vote } from './vote.ts';

const MARKS = ['point', 'block', 'cross', 'circle'];
const isMark = (r: ContentRow) => MARKS.includes(r.kind);

/** Role hladin podle obsahu: výšky jsou desetinná čísla, která mají od bodů stejný posun. */
export function guess(c: DrawingContent): Record<string, LayerRole> {
  const roles: Record<string, LayerRole> = {};
  for (const r of c.rows) roles[r.key] = r.kind === 'lines' && !isCadastreLayer(r.layer) ? 'edges' : 'none';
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
  const codes = codesRow(c, roles);
  if (codes) roles[codes] = 'codes';
  for (const key of strayLines(c, roles)) roles[key] = 'none';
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

/** Hladina s kódy bodů: slova u většiny bodů, vždy na stejném místě. */
function codesRow(c: DrawingContent, roles: Record<string, LayerRole>): string | null {
  const marks = rowsOf(c.marks, roles, 'points');
  let best: { key: string; hits: number } | null = null;
  for (const row of c.rows) {
    if (row.kind !== 'text' || row.count < marks.length * 0.4) continue;
    const texts = indexed(c.texts, new Set([row.key]));
    if (texts.filter((t) => /^\p{L}/u.test(t.item.text)).length < texts.length * 0.8) continue;
    const hits = Math.max(
      voteAll(marks, texts, heightOf(texts))?.marks.size ?? 0,
      ownTexts(marks, texts).size,
    );
    if (hits > marks.length * 0.5 && hits > (best?.hits ?? 0)) best = { key: row.key, hits };
  }
  return best?.key ?? null;
}

/** Od kolika čar se podle bodů pozná, že hladina k zaměření nepatří, a jaký podíl čar aspoň nějaký bod má mít. */
const [MANY, TOUCHED] = [10, 0.02];

const isLong = (l: DrawLine) =>
  l.points.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - (l.points[i]?.x ?? p.x), p.y - (l.points[i]?.y ?? p.y)), 0) >= SHORTEST; // prettier-ignore

/** Hladiny s mnoha čarami, na kterých skoro žádný bod neleží (mapa, šrafy, kresba domu), a křížky značek bodů. */
function strayLines(c: DrawingContent, roles: Record<string, LayerRole>): string[] {
  const rows = c.rows.filter((r) => roles[r.key] === 'edges' && r.count >= MANY);
  const marks = rowsOf(c.marks, roles, 'points');
  if (!marks.length) return [];
  return rows.flatMap(({ key }) => {
    const lines = c.lines.filter((l) => l.row === key);
    if (lines.some((l) => l.zs)) return [];
    if (lines.every((l) => l.points.length === 2) && !joinedLines(lines).some(isLong)) return [key];
    const walls = new EdgeWalls(lines.map((l) => l.points.map((p) => ({ e: p.x, n: p.y }))));
    const hit = new Set(marks.flatMap((m) => [...walls.on([m.item.x, m.item.y])]));
    return hit.size < lines.length * TOUCHED ? [key] : [];
  });
}

export function rowsOf<T extends { readonly row: string }>(list: readonly T[], roles: Readonly<Record<string, LayerRole>>, role: LayerRole) {
  return indexed(list, new Set(Object.keys(roles).filter((k) => roles[k] === role)));
} // prettier-ignore
