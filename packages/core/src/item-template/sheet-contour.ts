// Obrys z výkresu PDF v dílu šablony (navrh-p2b-sablony 2 a 6.3, PS5): most nahradí odkaz
// { "$sheet": {…} } obrysem { points: [{x, y}…], bulges, holes? } ve skutečných mm výkresu (y nahoru, začátek
// v levém dolním rohu obrysu). Šablona ho uloží jako body [u, v] – na PDF pak nezávisí (Rozhodl Code PS5 1).
// Osa z = půdorys: výkres má čelo dole, kus měří y od zad k čelu → obrys se převrátí v y a oblouky změní
// znaménko (Rozhodl Code PS5 3). Otvory se ve vytaženém dílu nevynechávají (PS3 bod 4) – jen upozornění.
import type { ContourSrc, CustomTemplateDef, PartDef, PartShape } from './custom-types.ts';

interface SheetPoint {
  readonly x: number;
  readonly y: number;
}

const isSheetPoint = (q: unknown): q is SheetPoint =>
  typeof q === 'object' &&
  q !== null &&
  !Array.isArray(q) &&
  typeof (q as SheetPoint).x === 'number' &&
  typeof (q as SheetPoint).y === 'number';

const round = (v: number) => Math.round(v * 100) / 100;

/** Obrys výkresu → body [u, v] dílu (`flip` = půdorys, čelo dole); null = body jsou už [u, v]. */
function fromSheet(src: ContourSrc, flip: boolean, path: string, notes: string[]): ContourSrc | null {
  const c = src as { points?: unknown; bulges?: unknown; holes?: unknown };
  if (!Array.isArray(c.points) || !c.points.some(isSheetPoint)) return null;
  const pts = c.points.map((q) => (isSheetPoint(q) ? q : { x: NaN, y: NaN }));
  const top = Math.max(...pts.map((q) => q.y));
  const points = pts.map((q) => [round(q.x), round(flip ? top - q.y : q.y)] as const);
  const bulges = Array.isArray(c.bulges)
    ? (c.bulges as number[]).map((b) => (flip && b !== 0 ? -b : b))
    : undefined;
  const holes = Array.isArray(c.holes) ? c.holes.length : 0;
  if (holes)
    notes.push(`${path}: obrys z výkresu má ${holes} otvor(y) – vytažený díl je plný, otvor se nevynechává`);
  return { points, ...(bulges && { bulges }) };
}

/** Tvar s obrysem z výkresu převedeným na body; profil rotace leží jako na výkresu (poloměr doprava). */
function shapeFromSheet(s: PartShape | undefined, path: string, notes: string[]): PartShape | null {
  if (s?.kind === 'extrusion' && s.contour && typeof s.contour === 'object') {
    const contour = fromSheet(s.contour, s.axis === 'z', `${path}.contour`, notes);
    return contour && { ...s, contour };
  }
  if (s?.kind === 'revolve' && s.profile && typeof s.profile === 'object') {
    const profile = fromSheet(s.profile, false, `${path}.profile`, notes);
    return profile && { ...s, profile };
  }
  return null;
}

/** Definice s obrysy z výkresu převedenými na body [u, v] a upozorněními (otvory). */
export function sheetContours(d: CustomTemplateDef): { def: CustomTemplateDef; notes: string[] } {
  const notes: string[] = [];
  if (!Array.isArray(d?.parts)) return { def: d, notes };
  let changed = false;
  const parts = d.parts.map((p: PartDef, i): PartDef => {
    const shape = shapeFromSheet(p?.shape, `parts[${i}].shape`, notes);
    if (!shape) return p;
    changed = true;
    return { ...p, shape };
  });
  return { def: changed ? { ...d, parts } : d, notes };
}
