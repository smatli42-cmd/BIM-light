// Řídicí kóty kresleného profilu (navrh-atyp-nabytek-2 3.2, A3 příklad 1 „změna 70 → 60 tvar přepočítá“):
// hodnota = vzdálenost dvou vrcholů ve směru kóty. Nové číslo protáhne tvar (Revit / Archicad Stretch):
// vrchol `b` a všechny vrcholy (všech kruhů) na jeho straně – od něj dál ve směru kóty – se posunou, vrchol
// `a` a vše na jeho straně stojí. Celková šířka / výška = kóta od nejmenší k největší souřadnici.
import { contourBox, contourRings, moveVertices, vertexAt } from './contour.ts';
import type { Contour, ProfileDim, VertexRef } from './types.ts';

/** Obrys s celkovou šířkou (x) / výškou (y) obalového obdélníku `size` – protažením od krajních vrcholů. */
export function applyProfileSize(c: Contour, dir: 'x' | 'y', size: number): Contour | string {
  const ends = contourExtremes(c, dir);
  const box = contourBox(c);
  const cur = dir === 'x' ? box.x1 - box.x0 : box.y1 - box.y0;
  const v = ends && profileDimValue(c, { ...ends, dir });
  if (!ends || !v) return 'Tvar nemá v tomto směru dva různé vrcholy';
  return applyProfileDim(c, { ...ends, dir }, v + size - cur);
}

const EPS = 1e-6;

/** Hodnota kóty (mm, vždy kladná); null = konec kóty už v obrysu není. */
export function profileDimValue(c: Contour, d: Pick<ProfileDim, 'a' | 'b' | 'dir'>): number | null {
  const a = vertexAt(c, d.a.ring, d.a.index);
  const b = vertexAt(c, d.b.ring, d.b.index);
  return a && b ? Math.abs(b[d.dir] - a[d.dir]) : null;
}

/** Protažení: vrcholy se souřadnicí ve směru `dir` od `from` dál (na straně `side`) se posunou o `delta`. */
export function stretchContour(
  c: Contour,
  dir: 'x' | 'y',
  from: number,
  side: 1 | -1,
  delta: number,
): Contour {
  const d = dir === 'x' ? { x: delta * side, y: 0 } : { x: 0, y: delta * side };
  return moveVertices(c, (p) => (p[dir] - from) * side >= -EPS, d);
}

/**
 * Obrys po zadání nové hodnoty kóty. Pohne se polovina tvaru na straně konce `b`: všechny vrcholy od středu
 * kóty dál (hrana i s drážkou u ní jde celá, Revit / Archicad Stretch). Chyba (text) = kóta ukazuje na smazaný
 * vrchol, má nulovou délku, nebo by nová hodnota tvar převrátila.
 */
export function applyProfileDim(
  c: Contour,
  d: Pick<ProfileDim, 'a' | 'b' | 'dir'>,
  value: number,
): Contour | string {
  const a = vertexAt(c, d.a.ring, d.a.index);
  const b = vertexAt(c, d.b.ring, d.b.index);
  if (!a || !b) return 'Kóta ukazuje na bod, který už v profilu není';
  const cur = b[d.dir] - a[d.dir];
  if (Math.abs(cur) < EPS) return 'Kóta má nulovou délku – nejde přepsat';
  if (!(value > 0)) return 'Rozměr musí být kladný';
  const side = cur > 0 ? 1 : -1;
  const mid = (a[d.dir] + b[d.dir]) / 2;
  const delta = value - Math.abs(cur);
  // Pohyblivé vrcholy musí zůstat za stojícími (jinak by se tvar převrátil).
  const coords = contourRings(c).flatMap((r) => r.points.map((p) => (p[d.dir] - mid) * side));
  const moved = coords.filter((x) => x >= -EPS);
  const fixed = coords.filter((x) => x < -EPS);
  if (Math.min(...moved) + delta <= Math.max(-Infinity, ...fixed) + EPS)
    return 'Nový rozměr je menší než části tvaru mezi konci kóty – tvar by se převrátil';
  return stretchContour(c, d.dir, mid, side, delta);
}

/** Vrcholy s nejmenší a největší souřadnicí (konce celkové kóty šířky / výšky). */
export function contourExtremes(c: Contour, dir: 'x' | 'y'): { a: VertexRef; b: VertexRef } | null {
  // Krajní vrcholy (ne obalový obdélník: u oválu leží kraj na oblouku, protáhne se od posledního vrcholu).
  const all = contourRings(c).flatMap((r) => r.points.map((p) => p[dir]));
  if (!all.length) return null;
  const min = Math.min(...all);
  const max = Math.max(...all);
  let a: VertexRef | null = null;
  let b: VertexRef | null = null;
  contourRings(c).forEach((r, ring) =>
    r.points.forEach((p, index) => {
      if (!a && Math.abs(p[dir] - min) < EPS) a = { ring, index };
      if (!b && Math.abs(p[dir] - max) < EPS) b = { ring, index };
    }),
  );
  return a && b ? { a, b } : null;
}

/** Kóty, jejichž konce v novém obrysu chybí, odpadnou (smazaný bod, překreslený obrys). */
export const validProfileDims = (c: Contour, dims: readonly ProfileDim[]): ProfileDim[] =>
  dims.filter((d) => profileDimValue(c, d) !== null);

/** Kóty po změně kruhů: `map` převede odkaz na vrchol (null = kruh zmizel, kóta odpadne). */
export function remapProfileDims(
  dims: readonly ProfileDim[],
  map: (r: VertexRef) => VertexRef | null,
): ProfileDim[] {
  const out: ProfileDim[] = [];
  for (const d of dims) {
    const [a, b] = [map(d.a), map(d.b)];
    if (a && b) out.push({ ...d, a, b });
  }
  return out;
}
