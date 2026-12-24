// Úsečka proti trojúhelníkům: kde ji něco zakrývá a co je vidět těsně vedle ní. Počítá se přesně (ořez úsečky
// stranami trojúhelníku), ne po bodech – čára tak začíná a končí přesně na obrysu toho, co ji zakrývá.
import { envelope, type Piece, type Span } from './envelope.ts';
import { alongCells, type Grid } from './grid.ts';
import type { Soup } from './soup.ts';

/** Úsečka v rovině kresby s hloubkou na koncích. */
export interface Seg {
  readonly ax: number;
  readonly ay: number;
  readonly ad: number;
  readonly bx: number;
  readonly by: number;
  readonly bd: number;
}

export interface Field {
  readonly soup: Soup;
  readonly grid: Grid;
  /** O kolik (jednotky kresby) se trojúhelník při ořezu zvětší – sousední trojúhelníky na sebe naváží. */
  readonly grow: number;
  /** Tolerance hloubky v dané hloubce. */
  readonly slack: (d: number) => number;
  /** Přednost dřívějšího tělesa při stejné hloubce. */
  readonly tie: (body: number, d: number) => number;
}

/** Část úsečky uvnitř trojúhelníku → `hit`; false = mimo. */
const hit = [0, 0] as [number, number];
function inside(s: Soup, t: number, e: Seg, grow: number): boolean {
  const p = s.xy;
  const o = 6 * t;
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 6; k += 2) {
    const j = k === 4 ? o : o + k + 2;
    const px = p[o + k] as number;
    const py = p[o + k + 1] as number;
    const dx = (p[j] as number) - px;
    const dy = (p[j + 1] as number) - py;
    const l = Math.sqrt(dx * dx + dy * dy);
    const fa = dx * (e.ay - py) - dy * (e.ax - px) + grow * l;
    const fb = dx * (e.by - py) - dy * (e.bx - px) + grow * l;
    if (fa < 0 && fb < 0) return false;
    if (fa < 0) lo = Math.max(lo, fa / (fa - fb));
    else if (fb < 0) hi = Math.min(hi, fa / (fa - fb));
    if (lo >= hi) return false;
  }
  hit[0] = lo;
  hit[1] = hi;
  return true;
}

export const depthAt = (s: Soup, t: number, x: number, y: number): number =>
  (s.depth[3 * t] as number) + (s.depth[3 * t + 1] as number) * x + (s.depth[3 * t + 2] as number) * y;

/** Nepřesnost hloubky roviny viděné téměř hranou. */
export const steep = (s: Soup, t: number): number =>
  Math.abs(s.depth[3 * t + 1] as number) + Math.abs(s.depth[3 * t + 2] as number);

/** Část úsečky, kde je trojúhelník před ní → `hit`; false = nezakrývá ji. */
function covers(f: Field, t: number, e: Seg, far: number): boolean {
  const s = f.soup;
  if (!inside(s, t, e, f.grow)) return false;
  const [lo, hi] = hit;
  const eps = f.slack(far) + steep(s, t) * f.grow * 2;
  const at = (u: number) =>
    e.ad + (e.bd - e.ad) * u - depthAt(s, t, e.ax + (e.bx - e.ax) * u, e.ay + (e.by - e.ay) * u) - eps;
  const ga = at(lo);
  const gb = at(hi);
  if (ga <= 0 && gb <= 0) return false;
  if (ga <= 0) hit[0] = lo + ((hi - lo) * ga) / (ga - gb);
  else if (gb <= 0) hit[1] = lo + ((hi - lo) * ga) / (ga - gb);
  return hit[1] > hit[0];
}

/**
 * Zakryté úseky, sloučené a seřazené. Slučují se průběžně: políčko, jehož kus čáry už je zakrytý, se přeskočí
 * a čára zakrytá celá končí hned – většina čar domu je schovaná za nejbližší stěnou.
 */
export function hiddenSpans(f: Field, e: Seg): [number, number][] {
  const { soup: s, grid: g } = f;
  const stamp = ++g.stamp;
  const out: [number, number][] = [];
  const far = Math.max(e.ad, e.bd);
  const gap = (2 * f.grow) / Math.max(1e-9, Math.hypot(e.bx - e.ax, e.by - e.ay));
  alongCells(g, e, (c, from, to) => {
    if (within(out, from, to)) return false;
    // Nejhlubší místo čáry v políčku: co začíná až za ním, ji tady nezakryje (jinde ho najde jiné políčko).
    const deep = Math.max(e.ad + (e.bd - e.ad) * from, e.ad + (e.bd - e.ad) * to);
    const end = g.start[c + 1] as number;
    for (let k = g.start[c] as number; k < end; k++) {
      const t = g.items[k] as number;
      if ((s.dmin[t] as number) > deep) break;
      if (g.seen[t] === stamp) continue;
      g.seen[t] = stamp;
      g.tests++;
      if (!covers(f, t, e, far)) continue;
      insert(out, hit[0], hit[1], gap);
      if (within(out, from, to)) break;
    }
    return within(out, 0, 1);
  });
  return out;
}

/** Leží [a, b] celé v jednom z úseků? */
function within(spans: readonly (readonly [number, number])[], a: number, b: number): boolean {
  for (const s of spans) if (s[0] <= a && s[1] >= b) return true;
  return false;
}

/** Přidá úsek do seřazených oddělených úseků; mezery do `gap` se zavřou. Na pořadí přidávání nezáleží. */
function insert(spans: [number, number][], a: number, b: number, gap: number): void {
  let i = 0;
  while (i < spans.length && a > (spans[i] as [number, number])[1] + gap) i++;
  let n = i;
  for (; n < spans.length && (spans[n] as [number, number])[0] <= b + gap; n++) {
    const s = spans[n] as [number, number];
    a = Math.min(a, s[0]);
    b = Math.max(b, s[1]);
  }
  spans.splice(i, n - i, [a, b]);
}

/** Doplněk úseků v [0, 1]. */
export function gaps(spans: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [];
  let at = 0;
  for (const [a, b] of spans) {
    if (a > at) out.push([at, a]);
    at = Math.max(at, b);
  }
  if (at < 1) out.push([at, 1]);
  return out;
}

/** Nejbližší povrch podél úsečky (dolní obálka hloubek). */
export function topSpans(f: Field, e: Seg): Span[] {
  const { soup: s, grid: g } = f;
  const stamp = ++g.stamp;
  const pieces: Piece[] = [];
  // Povrch přes celou úsečku: co je celé za ním, nemá smysl zkoušet.
  let wall = Infinity;
  alongCells(g, e, (c) => {
    const end = g.start[c + 1] as number;
    for (let k = g.start[c] as number; k < end; k++) {
      const t = g.items[k] as number;
      if ((s.dmin[t] as number) > wall) break;
      if (g.seen[t] === stamp) continue;
      g.seen[t] = stamp;
      g.tests++;
      if (!inside(s, t, e, f.grow)) continue;
      const tie = f.tie(s.body[t] as number, e.ad);
      const [d0, d1] = [depthAt(s, t, e.ax, e.ay) + tie, depthAt(s, t, e.bx, e.by) + tie];
      pieces.push({ order: pieces.length, tri: t, lo: hit[0], hi: hit[1], d0, d1 });
      if (hit[0] <= 0 && hit[1] >= 1) wall = Math.min(wall, Math.max(d0, d1));
    }
    return false;
  });
  return envelope(pieces);
}
