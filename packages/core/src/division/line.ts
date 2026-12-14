// Přímky dělicích čar v rovině plochy (u, v): poloha z vazby (konec líce, podlaha, otvor – etapa D2),
// šikmá čára dvěma body, průsečík dvou přímek a ořez přímky obdélníkem úseku. Parametr t = mm po přímce
// (svislá t = v, vodorovná t = u, šikmá od prvního bodu).
import type { Vec2 } from '../geometry/index.ts';
import type { DividerAt, DividerDir, FreePoint } from './types.ts';

/** Rozměry úseku plochy: délka u, spodek a vršek v, polohy otvorů (`opening:<id>:left`, `sill:<id>`…). */
export interface LineFrame {
  readonly length: number;
  /** Začátek u (líc 0; podlaha a strop levý okraj obálky v rovině plochy, D3). */
  readonly uo?: number;
  /** Počátek vazby `floor` (líc 0 = čistá podlaha; podlaha a strop spodní okraj obálky, D3). */
  readonly vo?: number;
  readonly vb: number;
  readonly vt: number;
  readonly refs?: Readonly<Record<string, number>>;
}

export interface Line {
  readonly o: Vec2;
  /** Jednotkový směr; u šikmé orientovaný zleva doprava (u svislé nahoru). */
  readonly d: Vec2;
}

/** Začátek a konec úseku v u. */
export const uStart = (f: LineFrame): number => f.uo ?? 0;
export const uEnd = (f: LineFrame): number => (f.uo ?? 0) + f.length;

/** Poloha z vazby: u (svislá) nebo v (vodorovná); NaN = odkaz na otvor, který na úseku není. */
export function refPos(at: DividerAt, f: LineFrame): number {
  switch (at.from) {
    case 'start':
      return uStart(f) + at.d;
    case 'floor':
      return (f.vo ?? 0) + at.d;
    case 'end':
      return uEnd(f) - at.d;
    case 'ceiling':
      return f.vt - at.d;
    default: {
      const base = f.refs?.[at.from];
      return base === undefined ? NaN : base + at.d;
    }
  }
}

/** Je vazba `from` přípustná pro čáru směru `dir` (svislá: konce líce a otvory, vodorovná: podlaha, strop, parapet, nadpraží)? */
export function fromFits(dir: 'v' | 'h', from: string): boolean {
  if (dir === 'v') return from === 'start' || from === 'end' || /^opening:.+:(left|right|axis)$/.test(from);
  return from === 'floor' || from === 'ceiling' || /^(sill|head):.+$/.test(from);
}

/** Bod šikmé čáry v rovině úseku. */
export const freePoint = (p: FreePoint, f: LineFrame): Vec2 => ({ x: refPos(p.u, f), y: refPos(p.v, f) });

/** Přímka čáry (null = vazba na otvor, který na úseku chybí, nebo šikmá čára s totožnými body). */
export function lineOf(
  x: { dir: DividerDir; at: DividerAt; pts?: readonly [FreePoint, FreePoint] },
  f: LineFrame,
): Line | null {
  if (x.dir === 'free') {
    if (!x.pts) return null;
    const a = freePoint(x.pts[0], f);
    const b = freePoint(x.pts[1], f);
    return lineThrough(a, b);
  }
  const pos = refPos(x.at, f);
  if (!Number.isFinite(pos)) return null;
  return x.dir === 'v'
    ? { o: { x: pos, y: 0 }, d: { x: 0, y: 1 } }
    : { o: { x: 0, y: pos }, d: { x: 1, y: 0 } };
}

/** Přímka dvěma body (směr zleva doprava, svislá nahoru); null u bodů blíž než 1 mm. */
export function lineThrough(a: Vec2, b: Vec2): Line | null {
  if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) return null;
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  const n = Math.hypot(dx, dy);
  if (n < 1) return null;
  [dx, dy] = [dx / n, dy / n];
  if (dx < -1e-9 || (Math.abs(dx) <= 1e-9 && dy < 0)) [dx, dy] = [-dx, -dy];
  return { o: a, d: { x: dx, y: dy } };
}

export const pointAt = (l: Line, t: number): Vec2 => ({ x: l.o.x + l.d.x * t, y: l.o.y + l.d.y * t });

/** Parametr bodu (průmět) na přímce. */
export const paramOf = (l: Line, p: Vec2): number => (p.x - l.o.x) * l.d.x + (p.y - l.o.y) * l.d.y;

/** Kolmá vzdálenost se znaménkem: kladná = vlevo od směru (nad šikmou / vodorovnou, vlevo od svislé). */
export const sideOf = (l: Line, p: Vec2): number => l.d.x * (p.y - l.o.y) - l.d.y * (p.x - l.o.x);

/** Parametr na `a`, kde ji protne `b` (null = rovnoběžné). */
export function crossParam(a: Line, b: Line): number | null {
  const den = a.d.x * b.d.y - a.d.y * b.d.x;
  if (Math.abs(den) < 1e-9) return null;
  const wx = b.o.x - a.o.x;
  const wy = b.o.y - a.o.y;
  return (wx * b.d.y - wy * b.d.x) / den;
}

/** Ořez přímky obdélníkem [u0, u1] × [v0, v1] (Liang–Barsky): rozsah parametru, nebo null. */
export function clipParam(
  l: Line,
  box: { u0: number; u1: number; v0: number; v1: number },
): [number, number] | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  const axis = (o: number, d: number, lo: number, hi: number) => {
    if (Math.abs(d) < 1e-12) return o >= lo - 1e-6 && o <= hi + 1e-6;
    const a = (lo - o) / d;
    const b = (hi - o) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    return true;
  };
  if (!axis(l.o.x, l.d.x, box.u0, box.u1) || !axis(l.o.y, l.d.y, box.v0, box.v1)) return null;
  return t1 > t0 ? [t0, t1] : null;
}
