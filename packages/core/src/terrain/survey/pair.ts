// Spojení bodu s textem výšky (navrh-teren 3.2): text je u všech bodů posunutý stejně, takže stačí najít posun,
// který se nejčastěji opakuje – v násobcích výšky písma a ve směru textu. Co vzoru neodpovídá, čeká na uživatele.
import type { LayerRole, TextAnchor } from '../survey-types.ts';
import { TEXT_ANCHORS } from '../survey-types.ts';
import { median } from './coords.ts';
import type { ContentRow, DrawingContent, DrawText, Mark } from './dxf-content.ts';
import { PlaneHash } from './hash.ts';

export interface Offset {
  readonly at: readonly [right: number, up: number];
  readonly anchor: TextAnchor;
}
/** Bod a jeho text; `how` = podle vzoru, nebo nejbližší volný. */
export interface Link {
  readonly mark: number;
  readonly text: number | null;
  readonly how: 'pattern' | 'near' | null;
  /** Další text na místě, kde výška bývá. */
  readonly other?: number;
  /** Text s číslem bodu. */
  readonly no?: number;
}
export interface Pairing {
  readonly roles: Readonly<Record<string, LayerRole>>;
  readonly links: readonly Link[];
  readonly offset: Offset | null;
  /** Podíl bodů, u kterých posun platí. */
  readonly score: number;
  /** Obvyklá výška písma (m). */
  readonly height: number;
  /** Výšky bez bodu. */
  readonly orphans: readonly number[];
}
export interface PairOptions {
  readonly layers?: Readonly<Record<string, LayerRole>> | undefined;
  readonly offset?: Offset | undefined;
  /** Ukázaný bod a jeho text, když se vzor nenajde. */
  readonly hint?: { readonly mark: number; readonly text: number } | undefined;
}

/** Vzor platí, když sedí aspoň u takového podílu bodů. */
export const ENOUGH = 0.6;
/** Kam až (v násobcích výšky písma) se text u bodu hledá, a jak přesně má posun sedět. */
const [REACH, NEAR, CLOSE] = [6, 3.6, 0.45];
/** Šířka znaku v násobku výšky písma. */
const WIDTH = 0.85;

const SHIFT = { left: 0, center: -0.5, right: -1 } as const;

/** Posun kotvy textu od bodu ve směru textu, v násobcích výšky písma. */
function offsetOf(m: Mark, t: DrawText, anchor: TextAnchor): [number, number] {
  const a = (-t.deg * Math.PI) / 180;
  const [dx, dy] = [(t.x - m.x) / t.h, (t.y - m.y) / t.h];
  const length = t.text.length * WIDTH;
  const dot = t.text.search(/[.,]/);
  const along = { start: 0, mid: 0.5, end: 1, dot: dot < 0 ? 0.5 : (dot + 0.5) / t.text.length }[anchor];
  const right = dx * Math.cos(a) - dy * Math.sin(a) + (SHIFT[t.align] + along) * length;
  return [right, dx * Math.sin(a) + dy * Math.cos(a)];
}

const gap = (a: readonly [number, number], b: readonly [number, number]) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

interface Vote extends Offset {
  /** Indexy bodů, u kterých posun platí. */
  readonly marks: ReadonlySet<number>;
}

/** Nejčastější posun textů od bodů pro jednu kotvu. */
function voteFor(marks: readonly Indexed<Mark>[], hash: PlaneHash<Indexed<DrawText>>, h: number, anchor: TextAnchor): Vote | null {
  const all: { v: [number, number]; mark: number }[] = [];
  for (const m of marks)
    for (const t of hash.near(m.item.x, m.item.y, h * REACH)) all.push({ v: offsetOf(m.item, t.item, anchor), mark: m.i }); // prettier-ignore
  if (!all.length) return null;
  const bins = new Map<string, number>();
  const cell = (v: number) => Math.round(v / 0.3);
  for (const { v } of all) {
    const key = `${cell(v[0])} ${cell(v[1])}`;
    bins.set(key, (bins.get(key) ?? 0) + 1);
  }
  let [top, best] = [0, [0, 0] as [number, number]];
  for (const key of bins.keys()) {
    const [i, j] = key.split(' ').map(Number) as [number, number];
    let sum = 0;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) sum += bins.get(`${i + a} ${j + b}`) ?? 0;
    if (sum > top) [top, best] = [sum, [i * 0.3, j * 0.3]];
  }
  const inside = all.filter((x) => gap(x.v, best) < CLOSE * 1.3);
  const at = [median(inside.map((x) => x.v[0])), median(inside.map((x) => x.v[1]))] as const;
  return { at, anchor, marks: new Set(all.filter((x) => gap(x.v, at) < CLOSE).map((x) => x.mark)) };
} // prettier-ignore

interface Indexed<T> {
  readonly item: T;
  readonly i: number;
}
const indexed = <T extends { readonly row: string }>(list: readonly T[], rows: ReadonlySet<string>) =>
  list.flatMap((item, i): Indexed<T>[] => (rows.has(item.row) ? [{ item, i }] : []));

function voteAll(
  marks: readonly Indexed<Mark>[],
  texts: readonly Indexed<DrawText>[],
  h: number,
): Vote | null {
  if (!marks.length || !texts.length || !(h > 0)) return null;
  const hash = new PlaneHash(texts, h * REACH, (t) => [t.item.x, t.item.y]);
  let best: Vote | null = null;
  for (const anchor of TEXT_ANCHORS) {
    const v = voteFor(marks, hash, h, anchor);
    if (v && (!best || v.marks.size > best.marks.size * 1.02)) best = v;
  }
  return best;
}

/** Atribut bloku patří své značce, ať u ní leží kdekoli: značka → text. */
function ownTexts(marks: readonly Indexed<Mark>[], texts: readonly Indexed<DrawText>[]): Map<number, number> {
  const at = new Map<number, number>();
  for (const { item, i } of texts)
    if (item.insert !== undefined && !at.has(item.insert)) at.set(item.insert, i);
  const out = new Map<number, number>();
  for (const { item, i } of marks) {
    const text = item.insert === undefined ? undefined : at.get(item.insert);
    if (text !== undefined) out.set(i, text);
  }
  return out;
}

const heightOf = (texts: readonly Indexed<DrawText>[]) => median(texts.map((t) => t.item.h));
const MARKS = ['point', 'block', 'cross', 'circle'];
const isMark = (r: ContentRow) => MARKS.includes(r.kind);

/** Role hladin podle obsahu: výšky jsou desetinná čísla, která mají od bodů stejný posun. */
function guess(c: DrawingContent): Record<string, LayerRole> {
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

function rowsOf<T extends { readonly row: string }>(list: readonly T[], roles: Readonly<Record<string, LayerRole>>, role: LayerRole) {
  return indexed(list, new Set(Object.keys(roles).filter((k) => roles[k] === role)));
} // prettier-ignore

/** Jeden k jednomu od nejlépe sedících dvojic. */
function assign(
  pairs: { d: number; mark: number; text: number }[],
  taken: Map<number, number>,
  used: Set<number>,
) {
  pairs.sort((a, b) => a.d - b.d || a.text - b.text);
  for (const p of pairs) {
    if (taken.has(p.mark) || used.has(p.text)) continue;
    taken.set(p.mark, p.text);
    used.add(p.text);
  }
}

function numbersFor(marks: readonly Indexed<Mark>[], texts: readonly Indexed<DrawText>[]): Map<number, number> {
  const h = heightOf(texts);
  const out = ownTexts(marks, texts);
  const vote = voteAll(marks, texts, h);
  if (!vote) return out;
  const hash = new PlaneHash(texts, h * REACH, (t) => [t.item.x, t.item.y]);
  assign(within(marks, hash, h * REACH, (m, t) => gap(offsetOf(m, t, vote.anchor), vote.at), 0.8), out, new Set(out.values()));
  return out;
} // prettier-ignore

function within(marks: readonly Indexed<Mark>[], hash: PlaneHash<Indexed<DrawText>>, r: number, d: (m: Mark, t: DrawText) => number, limit: number) {
  const out: { d: number; mark: number; text: number }[] = [];
  for (const m of marks)
    for (const t of hash.near(m.item.x, m.item.y, r)) {
      const v = d(m.item, t.item);
      if (v < limit) out.push({ d: v, mark: m.i, text: t.i });
    }
  return out;
} // prettier-ignore

/** Posun z ukázané dvojice: kotva, která sedí u nejvíc bodů. */
function hinted(marks: readonly Indexed<Mark>[], hash: PlaneHash<Indexed<DrawText>>, h: number, m: Mark, t: DrawText): Vote {
  let best: Vote | null = null;
  for (const anchor of TEXT_ANCHORS) {
    const at = offsetOf(m, t, anchor);
    const hit = within(marks, hash, h * (Math.hypot(...at) + 8), (a, b) => gap(offsetOf(a, b, anchor), at), CLOSE);
    const v = { at, anchor, marks: new Set(hit.map((x) => x.mark)) };
    if (!best || v.marks.size > best.marks.size) best = v;
  }
  return best as Vote;
} // prettier-ignore

export function pairDrawing(c: DrawingContent, o: PairOptions = {}): Pairing {
  const roles = { ...guess(c), ...o.layers };
  const marks = rowsOf(c.marks, roles, 'points');
  const texts = rowsOf(c.texts, roles, 'heights').filter((t) => /\d/.test(t.item.text));
  const h = heightOf(texts);
  const taken = ownTexts(marks, texts);
  const used = new Set(taken.values());
  const numbers = numbersFor(marks, rowsOf(c.texts, roles, 'numbers'));
  const number = (i: number) => (numbers.has(i) ? { no: numbers.get(i) as number } : {});
  const free = (): Pairing => ({ roles, links: marks.map((m) => ({ mark: m.i, text: taken.get(m.i) ?? null, how: taken.has(m.i) ? 'pattern' : null, ...number(m.i) })), offset: null, score: taken.size / (marks.length || 1), height: h || 1, orphans: texts.filter((t) => !used.has(t.i)).map((t) => t.i) }); // prettier-ignore
  if (!marks.length || !texts.length) return free();
  const hash = new PlaneHash(texts, h * REACH, (t) => [t.item.x, t.item.y]);
  const dist = (v: Offset) => (m: Mark, t: DrawText) => gap(offsetOf(m, t, v.anchor), v.at);
  const reach = (v: Offset) => h * (Math.hypot(...v.at) + 8);
  const rate = (v: Offset) => new Set(within(marks, hash, reach(v), dist(v), CLOSE).map((p) => p.mark)).size / marks.length; // prettier-ignore
  const [hm, ht] = [o.hint && c.marks[o.hint.mark], o.hint && c.texts[o.hint.text]];
  let offset: Offset | null = hm && ht ? hinted(marks, hash, h, hm, ht) : (o.offset ?? null);
  const found = offset && (hm || rate(offset) >= ENOUGH) ? null : voteAll(marks, texts, h);
  if (found && rate(found) >= ENOUGH) offset = found;
  if (!offset) return { ...free(), score: Math.max(found ? rate(found) : 0, free().score) };
  assign(within(marks, hash, reach(offset), dist(offset), CLOSE), taken, used);
  const sure = new Set(taken.keys());
  assign(within(marks.filter((m) => !sure.has(m.i)), hash, h * NEAR * 1.5, (m, t) => centre(m, t) / h, NEAR).filter((p) => !used.has(p.text)), taken, used); // prettier-ignore
  const extra = new Map<number, number>();
  assign(within(marks.filter((m) => sure.has(m.i)), hash, reach(offset), dist(offset), 1.4).filter((p) => !used.has(p.text)), extra, used); // prettier-ignore
  const links = marks.map(({ i }): Link => {
    const [text, other] = [taken.get(i) ?? null, extra.get(i)];
    return {
      mark: i,
      text,
      how: text === null ? null : sure.has(i) ? 'pattern' : 'near',
      ...(other !== undefined && { other }),
      ...number(i),
    };
  });
  const { at, anchor } = offset;
  return { roles, links, offset: { at, anchor }, score: sure.size / marks.length, height: h, orphans: texts.filter((t) => !used.has(t.i)).map((t) => t.i) }; // prettier-ignore
}

/** Vzdálenost bodu od nejbližšího místa textu. */
function centre(m: Mark, t: DrawText): number {
  const [right, up] = offsetOf(m, t, 'start');
  const width = t.text.length * WIDTH;
  return Math.hypot(Math.max(0, right, -right - width), Math.max(0, Math.abs(up) - 0.5)) * t.h;
}

/** Kde by bod textu bez bodu ležel. */
export function pointFor(t: DrawText, o: Offset): { x: number; y: number } {
  const [r0, u0] = offsetOf({ x: t.x, y: t.y, z: 0, row: '' }, t, o.anchor);
  const [right, up] = [(r0 - o.at[0]) * t.h, (u0 - o.at[1]) * t.h];
  const a = (t.deg * Math.PI) / 180;
  return { x: t.x + right * Math.cos(a) - up * Math.sin(a), y: t.y + right * Math.sin(a) + up * Math.cos(a) };
}
