// Tloušťka stěny a dna prohlubně (navrh-3d-tvary 5.1, T4): vnitřní obrys musí ležet ve vnějším v každé výšce, kde
// se jedna ze stěn láme, a stěna i dno mají nejmenší tloušťku měřenou kolmo. Chyba říká, který obrys to je a o kolik.
import type { Vec2 } from '../geometry/index.ts';
import { pointInRing } from '../profile/contour.ts';
import type { LoftHollow } from './custom-types.ts';
import { mm } from './loft-sections.ts';
import { rowAt, type Row } from './loft-wall.ts';
import { num, type ShapeCtx } from './shape-context.ts';

/** Nejmenší tloušťka stěny, když ji šablona nezadá (mm). */
export const DEFAULT_WALL = 3;
/** Rezerva zaokrouhlení (mm). */
const TOL = 0.01;
/** Tětivy zaoblených rohů zmenší odstup obrysů o zlomek mm – tolik se tloušťce odpustí. */
const CHORD = 0.2;

/** Nahoru na desetiny – rada „zmenši aspoň o“ musí stačit. */
const upTo = (v: number) => Math.ceil(v * 10 - 1e-6) / 10;

/** Druhá mocnina vzdálenosti bodu k úsečce (porovnává se bod × hrana v každé výšce – odmocnina až u nejmenší). */
function toSegment2(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const px = p.x - a.x;
  const py = p.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
  const ex = px - dx * t;
  const ey = py - dy * t;
  return ex * ex + ey * ey;
}

/** Nejbližší hrana obrysu a vzdálenost k ní. */
function nearestSide(ring: readonly Vec2[], p: Vec2): readonly [number, number] {
  let best = Infinity;
  let side = 0;
  let a = ring.at(-1) as Vec2;
  for (let i = 0; i < ring.length; i++) {
    const b = ring[i] as Vec2;
    const d = toSegment2(p, a, b);
    if (d < best) {
      best = d;
      side = i;
    }
    a = b;
  }
  return [Math.sqrt(best), (side + ring.length - 1) % ring.length];
}

/** Vzdálenost bodu uvnitř obrysu k obrysu; záporná = bod je venku. */
export function depthIn(ring: readonly Vec2[], p: Vec2): number {
  const [d] = nearestSide(ring, p);
  return pointInRing(p, ring) ? d : -d;
}

/** Nejmenší odstup vnitřního obrysu od vnějšího v téže rovině (záporný = přesahuje). */
export const gap = (outer: readonly Vec2[], inner: readonly Vec2[]): number =>
  Math.min(...inner.map((p) => depthIn(outer, p)), ...outer.map((q) => -depthIn(inner, q)));

/**
 * Kolmá tloušťka stěny v bodě p vnitřního obrysu ve výšce w: vnější stěna se rozvine v rovině kolmé na nejbližší
 * hranu obrysu (odstup × výška) a měří se vzdálenost k této lomené čáře – šikmá stěna je tenčí než vodorovný odstup.
 */
function thickness(outer: readonly Row[], ring: readonly Vec2[], p: Vec2, w: number): number {
  const [flat, side] = nearestSide(ring, p);
  const [a, b] = [ring[side] as Vec2, ring[(side + 1) % ring.length] as Vec2];
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1e-9) return flat;
  const n = { x: (b.y - a.y) / l, y: (a.x - b.x) / l };
  const line = outer.map((r) => {
    const q = r.pts[side] as Vec2;
    return { x: (q.x - p.x) * n.x + (q.y - p.y) * n.y, y: r.w - w };
  });
  const zero = { x: 0, y: 0 };
  const near2 = line.reduce(
    (m, q, k) => (k ? Math.min(m, toSegment2(zero, line[k - 1] as Vec2, q)) : m),
    flat * flat,
  );
  return Math.sqrt(near2);
}

export interface HollowWalls {
  /** Vnější stěna od spodku k okraji a vnitřní od okraje ke dnu (dno a spodek se zaoblením). */
  readonly outer: readonly Row[];
  readonly inner: readonly Row[];
  /** Výšky zadaných vnitřních obrysů (cesta v hlášce). */
  readonly at: readonly number[];
  /** Zaoblení spodku předmětu. */
  readonly base: number;
}

type Problem = { readonly w: number; readonly message: string } | null;

function floorProblem(o: HollowWalls, wall: number, dir: number): Problem {
  const [base, floor] = [o.outer[0] as Row, o.inner.at(-1) as Row];
  const under = (floor.w - base.w) * dir;
  if (under >= wall - TOL) return null;
  const move = `posuň ho aspoň na ${mm(base.w + dir * wall)}`;
  const message =
    under < 0
      ? `dno prohlubně je ${mm(-under)} mm pod spodkem předmětu – ${move}`
      : `dno má tloušťku jen ${mm(under)} mm, nejméně ${mm(wall)} – ${move}`;
  return { w: floor.w, message };
}

/** Tenká nebo proražená stěna ve výšce w. */
function wallProblem(o: HollowWalls, w: number, wall: number, dir: number): Problem {
  const [out, inn] = [rowAt(o.outer, w).pts, rowAt(o.inner, w).pts];
  const flat = gap(out, inn);
  // Vysoko nad spodkem zaoblení spodku nevadí, jinak je menší zaoblení druhá možnost opravy.
  const round =
    (w - (o.outer[0] as Row).w) * dir < o.base ? ', nebo zmenši zaoblení spodku (baseFillet)' : '';
  if (flat < -CHORD)
    return {
      w,
      message: `vnitřní obrys přesahuje vnější o ${mm(-flat)} mm – zmenši ho nebo posuň (shift)${round}`,
    };
  const real = Math.max(
    0,
    inn.reduce((m, p) => Math.min(m, thickness(o.outer, out, p, w)), flat),
  );
  if (real >= wall - CHORD) return null;
  return {
    w,
    message:
      `stěna u výšky ${mm(w)} má jen ${mm(real)} mm, nejméně ${mm(wall)} – zmenši vnitřní obrys aspoň ` +
      `o ${upTo(wall - real)} mm na stranu${round || ', nebo zvětši vnější'}`,
  };
}

/** Kontrola stěny a dna; false = chyba (nahlášená). */
export function thickEnough(h: LoftHollow, o: HollowWalls, path: string, c: ShapeCtx): boolean {
  const wall = h.wall === undefined ? DEFAULT_WALL : num(h.wall, `${path}.wall`, c);
  if (wall === null) return false;
  const [top, floor] = [o.inner[0] as Row, o.inner.at(-1) as Row];
  const dir = Math.sign(top.w - floor.w);
  const between = (w: number) => (w - floor.w) * dir > 1e-6 && (top.w - w) * dir > 1e-6;
  const levels = [...o.inner.map((r) => r.w), ...o.outer.map((r) => r.w).filter(between)];
  let bad = h.through ? null : floorProblem(o, wall, dir);
  for (const w of levels) bad ??= wallProblem(o, w, wall, dir);
  if (!bad) return true;
  const { w, message } = bad;
  const near = o.at.reduce((b, v, i) => (Math.abs(v - w) < Math.abs((o.at[b] as number) - w) ? i : b), 0);
  c.issues.push({ path: `${path}.sections[${near}]`, message });
  return false;
}
