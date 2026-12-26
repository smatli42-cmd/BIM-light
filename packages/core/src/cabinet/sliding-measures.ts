// Míry posuvných dveří (docs/navrh-posuvne-dvere.md 4): jediné místo, ze kterého počítají křídla, vnitřek skříně,
// kolejnice, kontroly, výpis i obrázek v panelu. Ručně zadaná míra platí, ostatní se jí přizpůsobí: užší kolejnice
// stáhne křídla k sobě, větší mezera kolejnici rozšíří. Lokální soustava skříně, y od čela dozadu.
import { onTopEdge, slidingSpec, type SlidingSpec } from './sliding-systems.ts';
import type { SlidingDoors } from './types.ts';

/** Hloubka rámu křídla: svislý profil rámového systému (Slido 45), tenký rám ostatních. */
export const FRAME_DEPTH = 32;
export const SLIM_FRAME_DEPTH = 19;
/** O kolik křídlo zajíždí do horní kolejnice (deska 40 − 28, rám 35 − 33). */
const TOP_ENTRY = { board: 12, frame: 2 } as const;
/** Spára křídla nad spodní kolejnicí (deska, rám). */
const OVER_RAIL = { board: 4.5, frame: 3 } as const;
/** Malá skříňka: spára křídla ode dna a stropu, kování za zadním křídlem. */
const SMALL_CLEAR = 4.5;
const BEHIND = 3;
/** Naložené koleje malé skříňky: od přední hrany a mezi sebou; křídlo nad stropem a pod dnem. */
const EDGE = 8;
const BETWEEN = 10;
/** Okraj zapuštěného profilu na povrchu desky (sokl stojí až za ním). */
const LIP = 3;
const SMALL_OVER = 15;
const SMALL_UNDER = 10;

const r1 = (v: number) => Math.round(v * 10) / 10;

export interface RailMeasure {
  readonly width: number;
  readonly height: number;
}

export interface SlideMeasures {
  /** Hloubka křídla (deska, nebo rám). */
  readonly leaf: number;
  readonly gap: number;
  readonly pitch: number;
  readonly setback: number;
  readonly top: RailMeasure;
  readonly bottom: RailMeasure;
  /** Líc korpusu od čela skříně (0 u dveří mezi boky). */
  readonly body: number;
  /** Odkud začíná vnitřek (police, příčky, zásuvky). */
  readonly inner: number;
  /** Líc stropu (za pojezdem) a nejmenší odstup soklu od čela skříně (za vodítkem). */
  readonly topFace: number;
  readonly plinthFace: number;
}

/** Hloubka křídla podle výplně: deska čel, nebo hliníkový rám. */
export const leafDepth = (sl: SlidingDoors, door: number): number =>
  sl.fill === 'board' ? door : sl.system === 'frame' ? FRAME_DEPTH : SLIM_FRAME_DEPTH;

/** Rozteč kolejí: z ruční mezery, z ruční šířky společné kolejnice, jinak podle kování. */
function pitchOf(sl: SlidingDoors, k: SlidingSpec, leaf: number): number {
  if (sl.gap !== undefined) return leaf + sl.gap;
  if (k.pitch === undefined) return leaf + (k.gap ?? k.minGap);
  if (sl.topRailWidth !== undefined) return r1((sl.topRailWidth - (k.top.extra ?? 0)) / sl.tracks);
  if (sl.bottomRailWidth !== undefined)
    return r1((sl.bottomRailWidth - (k.bottom.extra ?? 0)) / Math.max(1, sl.tracks - 1));
  return Math.max(k.pitch, leaf + k.minGap);
}

/** Líc korpusu dveří před korpusem; mezi boky 0. */
const bodyOf = (sl: SlidingDoors, k: SlidingSpec, leaf: number, pitch: number, setback: number) =>
  k.mount === 'front' ? (sl.tracks - 1) * pitch + leaf + setback : 0;

/** Hloubka vodítek pod dnem od líce korpusu. */
const guideDepth = (sl: SlidingDoors, k: SlidingSpec, w: number) =>
  k.joint.bottom ? w : EDGE + sl.tracks * w + (sl.tracks - 1) * BETWEEN + LIP;

export function slideMeasures(sl: SlidingDoors, door: number): SlideMeasures {
  const k = slidingSpec(sl);
  const leaf = leafDepth(sl, door);
  const pitch = pitchOf(sl, k, leaf);
  const gap = r1(pitch - leaf);
  // Horní profil lícuje s přední hranou boku: křídlo je uprostřed své koleje.
  const flush = Math.max(k.minSetback, Math.ceil(gap / 2 + (k.top.extra ?? 0) / 2));
  const setback = sl.setback ?? k.setback ?? flush;
  const top = {
    width: sl.topRailWidth ?? k.top.width ?? r1(pitch * sl.tracks + (k.top.extra ?? 0)),
    height: sl.topRailHeight ?? k.top.height,
  };
  const bottom = {
    width: sl.bottomRailWidth ?? k.bottom.width ?? r1(pitch * (sl.tracks - 1) + (k.bottom.extra ?? 0)),
    height: sl.bottomRailHeight ?? k.bottom.height,
  };
  const body = bodyOf(sl, k, leaf, pitch, setback);
  const m = { leaf, gap, pitch, setback, top, bottom, body, inner: body, topFace: body, plinthFace: body };
  if (k.mount === 'front') {
    const edge = onTopEdge(sl) ? top.width : 0;
    return {
      ...m,
      inner: Math.ceil(body + edge),
      topFace: body + edge,
      plinthFace: body + guideDepth(sl, k, bottom.width),
    };
  }
  const rear = leafFront(sl, m, 0) + leaf + BEHIND;
  const rails = k.joint.top ? [...railYs(sl, m, 'top'), ...railYs(sl, m, 'bottom')] : [];
  return { ...m, inner: Math.ceil(Math.max(rear, ...rails.map(([, y1]) => y1))) };
}

/** Přední plocha křídla na koleji `k` (0 = zadní). */
export const leafFront = (
  sl: SlidingDoors,
  m: Pick<SlideMeasures, 'setback' | 'pitch' | 'body'>,
  k: number,
): number => (m.body > 0 ? 0 : m.setback) + (sl.tracks - 1 - k) * m.pitch;

type Base = Pick<SlideMeasures, 'leaf' | 'setback' | 'pitch' | 'body' | 'top' | 'bottom'>;

/** Osa vozíku na koleji `k`: pojezd je v zadní polovině křídla (Laguna, Slido 45, SlideLine 55). */
export function wheelAxis(sl: SlidingDoors, m: Base, k: number): number {
  const mid = leafFront(sl, m, k) + m.leaf / 2;
  return mid + (sl.system === 'small' ? m.leaf / 2 - 5 : 7);
}

/** Rozsahy profilů kolejnice v hloubce [od, do], odpředu; společný profil je jeden. */
export function railYs(sl: SlidingDoors, m: Base, where: 'top' | 'bottom'): [number, number][] {
  const k = slidingSpec(sl);
  const { width } = m[where];
  if (k.mount === 'front') {
    if (k.joint[where]) return [[m.body, m.body + width]];
    return Array.from({ length: sl.tracks }, (_, i) => {
      const y = m.body + EDGE + i * (width + BETWEEN);
      return [y, y + width];
    });
  }
  const order = Array.from({ length: sl.tracks }, (_, i) => sl.tracks - 1 - i);
  if (!k.joint[where])
    return order.map((t) => {
      const y = Math.max(0, wheelAxis(sl, m, t) - width / 2);
      return [y, y + width];
    });
  const mid =
    where === 'top'
      ? (leafFront(sl, m, sl.tracks - 1) + leafFront(sl, m, 0) + m.leaf) / 2
      : (wheelAxis(sl, m, sl.tracks - 1) + wheelAxis(sl, m, 0)) / 2;
  const y = Math.max(0, mid - width / 2);
  return [[y, y + width]];
}

/** Odpočet výšky křídla ode dna nahoru a od stropu dolů; záporný = křídlo korpus přesahuje. */
export function leafClear(
  sl: SlidingDoors,
  m: Pick<SlideMeasures, 'top' | 'bottom'>,
): { readonly bottom: number; readonly top: number } {
  if (sl.system === 'small') return { bottom: SMALL_CLEAR, top: SMALL_CLEAR };
  // Před korpusem se měří od spodní plochy dna a horní plochy stropu.
  if (sl.system === 'front') return { bottom: -m.bottom.height, top: 0 };
  if (sl.system === 'smallFront') return { bottom: -SMALL_UNDER, top: -SMALL_OVER };
  const f = sl.system === 'frame' ? 'frame' : 'board';
  return { bottom: m.bottom.height + OVER_RAIL[f], top: m.top.height - TOP_ENTRY[f] };
}
