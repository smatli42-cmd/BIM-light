// Návaznost vrstev stěny do ostění otvoru (O1): které vrstvy se zalomí, jak hluboko do otvoru sahají a kde
// v tloušťce stěny jejich zalomený kousek leží. Jediné místo pravidla – z výsledku kreslí půdorys, řez,
// pohled, 3D i IFC a počítá výkaz (build.ts). Čistý výpočet nad vrstvami v offsetech stěny.
//
// Od jádra ven se tloušťky v ostění sčítají: vnější izolace (přetažení přes rám), na ní povrchy. Vrstva,
// která se nezalomí, končí na hraně toho, co je pod ní. Povrch zahne, když je u líce (před první vrstvou
// jiné funkce); s příznakem `reveal: 'wrap'` každá vrstva před jádrem (i proti typu stěny), s `'stop'` žádná.
import type { FrameLayer } from '../junction/frame.ts';
import type { SideTop } from '../opening/insulation-overlap.ts';
import type { LayerWrap } from '../wall-type/types.ts';

/** Vzdálenost od hrany stavebního otvoru dovnitř (mm): boky, nadpraží, spodní hrana. */
export interface Inset {
  readonly side: number;
  readonly top: number;
  readonly bottom: number;
}

export const NO_INSET: Inset = { side: 0, top: 0, bottom: 0 };

/** Zasahuje vrstva do otvoru na některé hraně? */
export const reaches = (i: Inset): boolean => i.side > 0 || i.top > 0 || i.bottom > 0;

export type RevealKind = 'finish' | 'insulation';

/** Zalomený kousek vrstvy v ostění: prstenec mezi `from` a `to`, v tloušťce stěny mezi offsety `lo` a `hi`. */
export interface RevealWrapPiece {
  readonly layer: number;
  readonly kind: RevealKind;
  readonly from: Inset;
  readonly to: Inset;
  readonly lo: number;
  readonly hi: number;
  /** Strana nižších offsetů. */
  readonly low: boolean;
}

export interface RevealStack {
  /** O kolik každá vrstva (pořadí vstupu) ve své tloušťce zasahuje do otvoru. */
  readonly own: readonly Inset[];
  readonly wraps: readonly RevealWrapPiece[];
}

/** Jedna strana stěny: −1 = nižší offsety, +1 = vyšší. */
type Dir = -1 | 1;

export interface RevealSide {
  /** Vrstvy se na této straně zalamují (napojení typu okna). */
  readonly on: boolean;
  /** Vnější strana okna: izolace se zalomí i bez příznaku. */
  readonly exterior: boolean;
  /** Přetažení zateplení přes rám na stranách a nahoře (mm), 0 = bez. */
  readonly overlap: SideTop;
  /** Nejmenší tloušťka zateplení v ostění, když rám leží hlouběji než izolace (mm). */
  readonly insulation: SideTop;
  /** Povrch zalomit i dole (otvor s parapetem bez parapetní desky). */
  readonly bottom: boolean;
  /** Povrch se nahoře nezalomí: nad oknem je kastlík stínění (window/shading), nebo otvor sahá k vršku stěny. */
  readonly flatTop?: boolean;
}

export interface RevealInput {
  readonly layers: readonly FrameLayer[];
  /** Nejvíc, kam vrstva dosáhne (polovina šířky otvoru). */
  readonly half: number;
  /** Offsety líců rámu (seřazené); chybí = prázdný otvor. */
  readonly frame?: readonly [number, number] | undefined;
  /** Zakončení povrchů u otvorů podle typu stěny. */
  readonly wrap?: LayerWrap | undefined;
  readonly low: RevealSide;
  readonly high: RevealSide;
}

/** Vrstvy strany od líce k jádru; jádro s příznakem „zalomit“ (lícová přizdívka) se počítá mezi ně. */
function outerLayers(sorted: readonly FrameLayer[], dir: Dir): readonly FrameLayer[] {
  const inward = dir < 0 ? sorted : [...sorted].reverse();
  const core = inward.findIndex((l) => l.core && l.reveal !== 'wrap');
  const end = core >= 0 ? core : inward.findIndex((l) => !l.finish);
  return end < 0 ? [] : inward.slice(0, end);
}

/** Zalomí se vrstva jako povrch? `atFace` = leží u líce před první vrstvou jiné funkce. */
const bends = (l: FrameLayer, atFace: boolean): boolean =>
  l.reveal ? l.reveal === 'wrap' : l.finish && atFace;

interface SidePlan {
  readonly dir: Dir;
  readonly side: RevealSide;
  /** Vrstvy od jádra k líci. */
  readonly outward: readonly FrameLayer[];
  /** Vrstvy, které se zalomí vlastní tloušťkou. */
  readonly bent: ReadonlySet<number>;
  /** Izolace s příznakem „zalomit“. */
  readonly lined: ReadonlySet<number>;
}

const indexes = (ls: readonly FrameLayer[]): ReadonlySet<number> => new Set(ls.map((l) => l.index));

function sidePlan(sorted: readonly FrameLayer[], dir: Dir, side: RevealSide, byWall: boolean): SidePlan {
  const outer = outerLayers(sorted, dir);
  const first = outer.findIndex((l) => !l.finish);
  const face = first < 0 ? outer.length : first;
  const bent = outer.filter(
    (l, i) => side.on && !l.insulation && (byWall || l.reveal === 'wrap') && bends(l, i < face),
  );
  const lined = outer.filter((l) => side.on && l.insulation && l.reveal === 'wrap');
  return { dir, side, outward: [...outer].reverse(), bent: indexes(bent), lined: indexes(lined) };
}

/** Kam zalomení strany dosáhne v tloušťce stěny: líc rámu, nebo u prázdného otvoru polovina těla. */
function limits(sorted: readonly FrameLayer[], low: SidePlan, high: SidePlan, frame: RevealInput['frame']) {
  // U prázdného otvoru není ani zalomená izolace „tělo“, přes které vrstvy z obou stran dojdou do poloviny.
  const goes = (p: SidePlan, l: FrameLayer) => p.bent.has(l.index) || (!frame && p.lined.has(l.index));
  const body = sorted.filter((l) => !goes(low, l) && !goes(high, l));
  const lo = Math.min(...body.map((l) => l.lo));
  const hi = Math.max(...body.map((l) => l.hi));
  if (frame) return { low: Math.min(frame[0], hi), high: Math.max(frame[1], lo) };
  const some = (p: SidePlan) => p.bent.size + p.lined.size > 0;
  const mid = !some(low) ? lo : !some(high) ? hi : (lo + hi) / 2;
  return { low: mid, high: mid };
}

/** Přidá vrstvy jedné strany: dosah ve vlastní tloušťce a zalomené kousky. */
function stackSide(
  p: SidePlan,
  limit: number,
  half: number,
  own: Map<number, Inset>,
  out: RevealWrapPiece[],
) {
  // Rám v líci izolace: jen přetažení. Rám hlouběji: izolace pokračuje v ostění aspoň zadanou tloušťkou.
  const thickness = (l: FrameLayer) => {
    const deeper = p.dir < 0 ? limit > l.hi + 1e-6 : limit < l.lo - 1e-6;
    const of = (k: keyof SideTop) =>
      Math.min(half, Math.max(0, p.side.overlap[k], deeper ? p.side.insulation[k] : 0));
    return { side: of('side'), top: of('top') };
  };
  const deepen = (by: SideTop, bottom: number): Inset => ({
    side: Math.min(half, depth.side + by.side),
    top: Math.min(half, depth.top + by.top),
    bottom,
  });
  let depth: Inset = NO_INSET;
  let insulated = false;
  const wrapTo = (l: FrameLayer, kind: RevealKind, to: Inset) => {
    const [lo, hi] = p.dir < 0 ? [l.hi, limit] : [limit, l.lo];
    if (hi - lo > 1e-6 && Math.max(to.side - depth.side, to.top - depth.top) > 1e-6)
      out.push({ layer: l.index, kind, from: depth, to, lo, hi, low: p.dir < 0 });
    depth = to;
  };
  for (const l of p.outward) {
    const insulates = l.insulation && p.side.on && (l.reveal ? l.reveal === 'wrap' : p.side.exterior);
    const thick = insulates && !insulated ? thickness(l) : { side: 0, top: 0 };
    if (thick.side > 0 || thick.top > 0) {
      insulated = true;
      wrapTo(l, 'insulation', deepen(thick, depth.bottom));
    } else if (p.bent.has(l.index)) {
      const a = l.hi - l.lo;
      const bottom = depth.bottom + (p.side.bottom ? a : 0);
      wrapTo(l, 'finish', deepen({ side: a, top: p.side.flatTop ? 0 : a }, bottom));
    }
    own.set(l.index, depth);
  }
}

/** Zahne povrch na této straně podle typu stěny? Vnitřní strana je u první vrstvy skladby. */
function wallWraps(sorted: readonly FrameLayer[], wrap: LayerWrap, dir: Dir): boolean {
  const lowIsInterior = (sorted[0]?.index ?? 0) === 0;
  return wrap === 'both' || wrap === (lowIsInterior === dir < 0 ? 'interior' : 'exterior');
}

export function revealStack({ layers, half, frame, wrap = 'both', ...sides }: RevealInput): RevealStack {
  const sorted = [...layers].sort((a, b) => a.lo - b.lo);
  const low = sidePlan(sorted, -1, sides.low, wallWraps(sorted, wrap, -1));
  const high = sidePlan(sorted, 1, sides.high, wallWraps(sorted, wrap, 1));
  const at = limits(sorted, low, high, frame);
  const own = new Map<number, Inset>();
  const wraps: RevealWrapPiece[] = [];
  stackSide(low, at.low, half, own, wraps);
  stackSide(high, at.high, half, own, wraps);
  return { own: layers.map((l) => own.get(l.index) ?? NO_INSET), wraps };
}
