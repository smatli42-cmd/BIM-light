// Vynechání skrytých čar z hotové kresby (jedno místo pro obrazovku, listy i PDF). Z čáry zmizí jen uložený úsek
// prvku, kterému patří; výplně, šrafy, texty a čáry jiných prvků zůstanou, i když leží na stejném místě.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { segsOf, shared, type Seg } from '../section/hidden-once.ts';
import {
  CRUMB,
  isEdgeLine,
  mergeSpans,
  ownedParts,
  pathSegs,
  pointAt,
  segLength,
  type Line,
  type Span,
} from './edges.ts';
import type { HiddenLine, HiddenLinePart } from './types.ts';

type ByElement = ReadonlyMap<Id, readonly Seg[]>;

/** Nejdelší souvislý kus dílu, který prvek v kresbě kreslí (posunutý díl mohl přesáhnout za souseda). */
function longestRun(part: HiddenLinePart, lines: readonly Line[]): Seg[] {
  const path = pathSegs(part.points);
  let start = 0;
  const starts = path.map((s) => (start += segLength(s)) - segLength(s));
  const drawn = lines.flatMap((p) => {
    const segs = segsOf(p);
    return ownedParts(p)
      .filter((o) => o.elementIds.includes(part.elementId))
      .map((o): Seg => {
        const seg = segs[o.index] as Seg;
        return [pointAt(seg, o.span[0]), pointAt(seg, o.span[1])];
      });
  });
  const spans = path.flatMap((s, i) =>
    drawn.flatMap((e): Span[] => {
      const on = shared(s, e);
      return on ? [[(starts[i] as number) + on[0], (starts[i] as number) + on[1]]] : [];
    }),
  );
  const [first, ...more] = mergeSpans(spans);
  if (!first) return path;
  const [from, to] = more.reduce((best, x) => (x[1] - x[0] > best[1] - best[0] ? x : best), first);
  return path.flatMap((s, i): Seg[] => {
    const at = starts[i] as number;
    const [a, b] = [Math.max(0, from - at), Math.min(segLength(s), to - at)];
    return b > a ? [[pointAt(s, a), pointAt(s, b)]] : [];
  });
}

function hiddenSegs(hidden: readonly HiddenLine[], d: Drawing): ByElement {
  const lines = hidden.some((h) => h.parts.some((p) => p.slid)) ? d.primitives.filter(isEdgeLine) : [];
  const out = new Map<Id, Seg[]>();
  for (const part of hidden.flatMap((h) => h.parts)) {
    const list = out.get(part.elementId) ?? [];
    list.push(...(part.slid ? longestRun(part, lines) : pathSegs(part.points)));
    out.set(part.elementId, list);
  }
  return out;
}

/** Kde na úsečce leží skryté úseky prvku. */
const spansUnder = (seg: Seg, hidden: readonly Seg[] | undefined): Span[] =>
  mergeSpans((hidden ?? []).map((h) => shared(seg, h)).filter((s) => s !== null));

/** Společná část dvou seznamů rozsahů. */
const common = (a: readonly Span[], b: readonly Span[]): Span[] =>
  a.flatMap((x) =>
    b.flatMap((y): Span[] => {
      const [from, to] = [Math.max(x[0], y[0]), Math.min(x[1], y[1])];
      return to > from ? [[from, to]] : [];
    }),
  );

/**
 * Skryté rozsahy po úsečkách čáry; null = na čáře nic skrytého není. Spára dvou prvků zmizí jen tam, kde je skrytá
 * u obou – k hraně skryté dřív přistavěná stěna svou čáru kreslí dál.
 */
function hiddenSpans(p: Line, segs: readonly Seg[], hidden: ByElement): Map<number, Span[]> | null {
  const out = new Map<number, Span[]>();
  for (const own of ownedParts(p)) {
    if (!own.elementIds.every((id) => hidden.has(id))) continue;
    const seg = segs[own.index] as Seg;
    const spans = own.elementIds.reduce<Span[]>(
      (left, id) => common(left, spansUnder(seg, hidden.get(id))),
      [own.span],
    );
    if (spans.length) out.set(own.index, [...(out.get(own.index) ?? []), ...spans]);
  }
  return out.size ? out : null;
}

/** Viditelné zbytky úsečky. */
function restOf(seg: Seg, hidden: readonly Span[] | undefined): Seg[] {
  if (!hidden) return [seg];
  const len = segLength(seg);
  const out: Seg[] = [];
  let done = 0;
  for (const [from, to] of [...mergeSpans(hidden), [len, len] as const]) {
    if (from - done > CRUMB) out.push([pointAt(seg, done), pointAt(seg, from)]);
    done = Math.max(done, to);
  }
  return out;
}

/** Navazující zbytky v jedné lomené čáře (roh zůstane ostrý); u smyčky i přes její začátek. */
function chained(segs: readonly Seg[]): Vec2[][] {
  const out: Vec2[][] = [];
  for (const [a, b] of segs) {
    const last = out.at(-1);
    if (last?.at(-1) === a) last.push(b);
    else out.push([a, b]);
  }
  const [first, last] = [out[0], out.at(-1)];
  if (first && last && first !== last && last.at(-1) === first[0]) {
    out.pop();
    out[0] = [...last, ...first.slice(1)];
  }
  return out;
}

function withoutSpans(p: Primitive, hidden: ByElement): Primitive[] {
  if (!isEdgeLine(p)) return [p];
  const segs = segsOf(p);
  const spans = hiddenSpans(p, segs, hidden);
  if (!spans) return [p];
  return chained(segs.flatMap((s, i) => restOf(s, spans.get(i)))).map((points) => ({
    ...p,
    points,
    closed: false,
  }));
}

const FULL = new WeakMap<Drawing, Drawing>();

/** Kresba se všemi čarami, i skrytými: rozsah kresby, konce úrovní a zobrazení skrytých se skrytím nemění. */
export const fullDrawing = (d: Drawing): Drawing => FULL.get(d) ?? d;

/** Kresba bez skrytých čar výkresu; bez nich tatáž kresba. */
export function withoutHiddenLines(d: Drawing, hidden: readonly HiddenLine[] | undefined): Drawing {
  if (!hidden?.length) return d;
  const segs = hiddenSegs(hidden, d);
  const out = { ...d, primitives: d.primitives.flatMap((p) => withoutSpans(p, segs)) };
  FULL.set(out, d);
  return out;
}
