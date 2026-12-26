// Průřezy skutečných tvarů (shape-pieces.ts): obrys profilu i s dutinami, jeho natažení na jiný rozměr, kruh
// a náhradní obal dílce pro náraz. Bez ořezu šikminou, aby soubor mohl načíst i výklad šablon předmětů
// (item-template → profile-part-solids) bez kruhu v pořadí modulů.
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { platePieces } from '../cutout/plate.ts';
import type { Vec2 } from '../geometry/index.ts';
import { simplifyRing } from '../hidden-lines/simplify.ts';
import { ringPolygon } from '../profile/contour.ts';
import type { Contour } from '../profile/types.ts';
import type { CabinetSolid } from './solids.ts';

/** Odchylka obrysu (mm): kruh Ø 25 z ~30 místo 120 dílků, tah v editoru se nezpomalí. */
const TOL = 0.05;
const ringOf = (c: Contour) => simplifyRing(ringPolygon(c), TOL);

/** Průřez profilu i s dutinami (oblouky rozložené s malou odchylkou). */
export const profileSection = (c: Contour): PlanePolygon => ({
  outer: ringOf(c),
  holes: (c.holes ?? []).map(ringOf),
});

/** Průřez s body převedenými `fn`. */
export const mapSection = (s: PlanePolygon, fn: (p: Vec2) => Vec2): PlanePolygon => ({
  outer: s.outer.map(fn),
  holes: s.holes.map((h) => h.map(fn)),
});

export function sectionBox(s: PlanePolygon): { x0: number; x1: number; y0: number; y1: number } {
  const [xs, ys] = [s.outer.map((p) => p.x), s.outer.map((p) => p.y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

const EPS = 1e-6;

/** Posun souřadnic za středem obalu o `d` (profil se protáhne, tvar krajů zůstane); null = převrátil by se. */
function stretch(vs: readonly number[], v0: number, v1: number, d: number): ((v: number) => number) | null {
  const mid = (v0 + v1) / 2;
  const far = vs.filter((v) => v > mid + EPS);
  const near = vs.filter((v) => v <= mid + EPS);
  if (far.length && near.length && Math.min(...far) + d < Math.max(...near) - EPS) return null;
  return (v) => v - v0 + (v > mid + EPS ? d : 0);
}

/** Průřez protažený na obal `w` × `h` s rohem v počátku, jako profil hrany desky; null = tak úzký být nemůže. */
export function fitSection(s: PlanePolygon, w: number, h: number): PlanePolygon | null {
  const k = sectionBox(s);
  const all = [s.outer, ...s.holes].flat();
  const at = (v: readonly number[], a: number, b: number, size: number) => stretch(v, a, b, size - (b - a));
  const fx = at(
    all.map((p) => p.x),
    ...([k.x0, k.x1, w] as const),
  );
  const fy = at(
    all.map((p) => p.y),
    ...([k.y0, k.y1, h] as const),
  );
  return fx && fy && mapSection(s, (p) => ({ x: fx(p.x), y: fy(p.y) }));
}

/** Kruh v rovině průřezu: dílky do 18° (bez hran na plášti) a do odchylky 0,1 mm. */
export function circle(x: number, y: number, r: number): Vec2[] {
  const need = r > 0.2 ? Math.PI / Math.acos(1 - 0.1 / r) : 0;
  const n = 4 * Math.ceil(Math.max(20, need) / 4);
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return { x: x + r * Math.cos(a), y: y + r * Math.sin(a) };
  });
}

const radius = (r: readonly Vec2[], c: Vec2): number | null => {
  const d = r.map((p) => Math.hypot(p.x - c.x, p.y - c.y));
  const max = Math.max(...d);
  return r.length >= 12 && max - Math.min(...d) < 0.05 ? max : null;
};

/**
 * Stěna dutého průřezu jako konvexní kusy: trubka na dílky s vrcholy obou kružnic proti sobě, u dlouhého
 * oblouku (`rough`) po 18° (lišta by jinak měla tisíce těles), jiný průřez rozkladem kolem dutiny.
 */
export function wallPieces(s: PlanePolygon, rough = false): Vec2[][] {
  const { x0, x1, y0, y1 } = sectionBox(s);
  const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  const [hole, ...more] = s.holes;
  const [out, inn] = [radius(s.outer, c), hole && !more.length ? radius(hole, c) : null];
  if (out === null || inn === null) return platePieces([s]);
  const n = rough ? 20 : circle(0, 0, out).length;
  const at = (r: number, i: number): Vec2 => {
    const a = (2 * Math.PI * (i % n)) / n;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  };
  return Array.from({ length: n }, (_, i) => [at(out, i), at(out, i + 1), at(inn, i + 1), at(inn, i)]);
}

/**
 * Tělesa skutečného tvaru se zjednodušenými tělesy `simple` (obal dílce): podle nich se hlídá náraz a kreslí
 * hrubá podrobnost. Zbylá zjednodušená tělesa nese poslední kus.
 */
export function withBulk(
  solids: readonly CabinetSolid[],
  simple: readonly (readonly (readonly Vec3[])[])[],
): CabinetSolid[] {
  const last = solids.length - 1;
  return solids.map((x, i) => {
    const rest = i === last ? simple.slice(i).flat() : (simple[i] ?? []);
    return { ...x, bulk: rest.length ? rest : null };
  });
}
