// Ostění otvoru v obloukové stěně (základ 23, oprava „zubatých“ otvorů 2026-11-30): ostění je přímka
// buď radiálně (kolmo k oblouku, výchozí – Revit, Archicad), nebo rovnoběžně s osou otvoru (Archicad
// „rovnoběžné ostění“). Bod otvoru = (s, off): s = kde ostění protíná referenční čáru, off = offset
// líce / vrstvy. Líce mezi ostěními sledují oblouk – hrany se proto dělí na krátké úseky (densify),
// aby tětivy výřezu ležely do tolerance mřížky oblouku (ARC_TOLERANCE) a nenechaly ve stěně zuby.
import { add, arcData, dot, gridCount, mul, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
import { halfPlane, type HalfPlane } from '../junction/half-plane.ts';
import { pointAtStation, stationAt } from './along.ts';
import type { Opening } from './types.ts';

/** Ostění v oblouku: radiálně (kolmo k oblouku), nebo rovnoběžně s osou otvoru. */
export type JambMode = 'radial' | 'parallel';
export const JAMB_MODES: readonly JambMode[] = ['radial', 'parallel'];

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

export const jambModeOf = (o: Pick<Opening, 'jambs'>): JambMode => o.jambs ?? 'radial';

/** Bod otvoru `o` ve stěně s cestou `path`: ostění v místě `s` a offset `off`. */
export function jambPoint(
  path: Path,
  o: Pick<Opening, 'jambs' | 'offset' | 'width'>,
  s: number,
  off: number,
): Vec2 {
  if (!isArc(path) || jambModeOf(o) === 'radial') return pointAtStation(path, s, off);
  // Rovnoběžné ostění: přímka bodem referenční čáry ve směru normály ve středu otvoru, protnutá
  // s kružnicí offsetu `off`.
  const n = stationAt(path, o.offset + o.width / 2).normal;
  const P = pointAtStation(path, s, 0);
  const c = arcData(path).center;
  const q = sub(pointAtStation(path, s, off), c);
  const r = Math.hypot(q.x, q.y);
  const d = sub(P, c);
  const b = dot(d, n);
  const disc = b * b - (dot(d, d) - r * r);
  if (disc < 0) return pointAtStation(path, s, off);
  const t1 = -b + Math.sqrt(disc);
  const t2 = -b - Math.sqrt(disc);
  return add(P, mul(n, Math.abs(t1 - off) < Math.abs(t2 - off) ? t1 : t2));
}

/** Směr ostění v místě `s` (jednotkový, doleva od směru kreslení). */
export function jambDir(path: Path, o: Pick<Opening, 'jambs' | 'offset' | 'width'>, s: number): Vec2 {
  if (!isArc(path) || jambModeOf(o) === 'radial') return stationAt(path, s).normal;
  return norm(stationAt(path, o.offset + o.width / 2).normal);
}

/**
 * Nejdelší krok po referenční čáře (mm), aby tětiva líce ležela do půl tolerance mřížky oblouku;
 * u přímé stěny nekonečno (nic se nedělí).
 */
export function arcStep(path: Path): number {
  if (!isArc(path)) return Infinity;
  const R = arcData(path).radius;
  return (R * Math.PI) / gridCount(R);
}

/** Rozdělí hrany uzavřeného obrysu tak, aby změna souřadnice `along(p)` na úseku nepřesáhla `step`. */
export function densifyRing<T>(
  pts: readonly T[],
  step: number,
  along: (p: T) => number,
  lerp: (a: T, b: T, t: number) => T,
): T[] {
  if (!Number.isFinite(step) || pts.length < 2) return [...pts];
  const out: T[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length] as T;
    const n = Math.max(1, Math.ceil(Math.abs(along(b) - along(a)) / step - 1e-9));
    for (let k = 0; k < n; k++) out.push(k === 0 ? a : lerp(a, b, k / n));
  });
  return out;
}

export interface SOff {
  readonly s: number;
  readonly off: number;
}

/** Obrys v (s, off) převedený do půdorysu: zhuštěný po oblouku, ostění podle volby otvoru. */
export function jambRing(
  path: Path,
  o: Pick<Opening, 'jambs' | 'offset' | 'width'>,
  ring: readonly SOff[],
): Vec2[] {
  const dense = densifyRing(
    ring,
    arcStep(path),
    (q) => q.s,
    (a, b, t) => ({ s: a.s + (b.s - a.s) * t, off: a.off + (b.off - a.off) * t }),
  );
  return dense.map((q) => jambPoint(path, o, q.s, q.off));
}

type JambOf = Pick<Opening, 'jambs' | 'offset' | 'width'>;

/** Polorovina „před“ (dir = −1) nebo „za“ (dir = +1) ostěním v místě `s` (u oblouku podle volby). */
export function jambHalfPlane(path: Path, o: JambOf, s: number, dir: -1 | 1): HalfPlane {
  const n = jambDir(path, o, s);
  return halfPlane(pointAtStation(path, s, 0), n, { x: n.y * dir, y: -n.x * dir });
}
