// Spojení bodu s textem výšky (navrh-teren 3.2): text je u všech bodů posunutý stejně, takže stačí najít posun,
// který se nejčastěji opakuje – v násobcích výšky písma a ve směru textu. Co vzoru neodpovídá, čeká na uživatele.
import type { LayerRole } from '../survey-types.ts';
import { TEXT_ANCHORS } from '../survey-types.ts';
import type { DrawingContent, DrawText, Mark } from './dxf-content.ts';
import { PlaneHash } from './hash.ts';
import { guess, rowsOf } from './roles.ts';
import { CLOSE, gap, heightOf, NEAR, offsetOf, ownTexts, REACH, voteAll, WIDTH, type Indexed, type Offset, type Vote } from './vote.ts'; // prettier-ignore

/** Bod a jeho text; `how` = podle vzoru, nebo nejbližší volný. */
export interface Link {
  readonly mark: number;
  readonly text: number | null;
  readonly how: 'pattern' | 'near' | null;
  /** Další text na místě, kde výška bývá. */
  readonly other?: number;
  /** Text s číslem bodu a s jeho kódem. */
  readonly no?: number;
  readonly code?: number;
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

/** Číslo nebo kód ke každému bodu; `loose` = zbylé texty i kousek odsunuté (v násobcích výšky písma). */
function labelsFor(marks: readonly Indexed<Mark>[], texts: readonly Indexed<DrawText>[], loose = 0.8): Map<number, number> {
  const h = heightOf(texts);
  const out = ownTexts(marks, texts);
  const vote = voteAll(marks, texts, h);
  if (!vote) return out;
  const hash = new PlaneHash(texts, h * REACH, (t) => [t.item.x, t.item.y]);
  assign(within(marks, hash, h * REACH, (m, t) => gap(offsetOf(m, t, vote.anchor), vote.at), loose), out, new Set(out.values()));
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
  const numbers = labelsFor(marks, rowsOf(c.texts, roles, 'numbers'));
  const codes = labelsFor(marks, rowsOf(c.texts, roles, 'codes'), 2.5);
  const number = (i: number) => {
    const [no, code] = [numbers.get(i), codes.get(i)];
    return { ...(no !== undefined && { no }), ...(code !== undefined && { code }) };
  };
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
