// Posun textu od bodu, který se u bodů nejčastěji opakuje (navrh-teren 3.2): společné pro výšky, čísla i kódy.
import type { TextAnchor } from '../survey-types.ts';
import { TEXT_ANCHORS } from '../survey-types.ts';
import { median } from './coords.ts';
import type { DrawText, Mark } from './dxf-content.ts';
import { PlaneHash } from './hash.ts';

export interface Offset {
  readonly at: readonly [right: number, up: number];
  readonly anchor: TextAnchor;
}
/** Kam až (v násobcích výšky písma) se text u bodu hledá, a jak přesně má posun sedět. */
export const [REACH, NEAR, CLOSE] = [6, 3.6, 0.45];
/** Šířka znaku v násobku výšky písma. */
export const WIDTH = 0.85;

const SHIFT = { left: 0, center: -0.5, right: -1 } as const;

/** Posun kotvy textu od bodu ve směru textu, v násobcích výšky písma. */
export function offsetOf(m: Mark, t: DrawText, anchor: TextAnchor): [number, number] {
  const a = (-t.deg * Math.PI) / 180;
  const [dx, dy] = [(t.x - m.x) / t.h, (t.y - m.y) / t.h];
  const length = t.text.length * WIDTH;
  const dot = t.text.search(/[.,]/);
  const along = { start: 0, mid: 0.5, end: 1, dot: dot < 0 ? 0.5 : (dot + 0.5) / t.text.length }[anchor];
  const right = dx * Math.cos(a) - dy * Math.sin(a) + (SHIFT[t.align] + along) * length;
  return [right, dx * Math.sin(a) + dy * Math.cos(a)];
}

export const gap = (a: readonly [number, number], b: readonly [number, number]) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

export interface Vote extends Offset {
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

export interface Indexed<T> {
  readonly item: T;
  readonly i: number;
}
export const indexed = <T extends { readonly row: string }>(list: readonly T[], rows: ReadonlySet<string>) =>
  list.flatMap((item, i): Indexed<T>[] => (rows.has(item.row) ? [{ item, i }] : []));

export function voteAll(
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
export function ownTexts(
  marks: readonly Indexed<Mark>[],
  texts: readonly Indexed<DrawText>[],
): Map<number, number> {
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

export const heightOf = (texts: readonly Indexed<DrawText>[]) => median(texts.map((t) => t.item.h));
