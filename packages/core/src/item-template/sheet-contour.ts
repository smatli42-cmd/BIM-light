// Obrys z výkresu PDF v dílu šablony (navrh-p2b-sablony 2 a 6.3, PS5): most nahradí odkaz
// { "$sheet": {…} } obrysem { points: [{x, y}…], bulges, holes? } ve skutečných mm výkresu (y nahoru, začátek
// v levém dolním rohu obrysu). Šablona ho uloží jako body [u, v] – na PDF pak nezávisí (Rozhodl Code PS5 1).
// Osa z = půdorys: výkres má čelo dole, kus měří y od zad k čelu → obrys se převrátí v y a oblouky změní
// znaménko (Rozhodl Code PS5 3). Otvory se ve vytaženém dílu nevynechávají (PS3 bod 4) – jen upozornění.
import type { CustomTemplateDef, PartDef, PartShape } from './custom-types.ts';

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

/** Obrys výkresu → body [u, v] dílu; null = obrys není z výkresu (body jsou už [u, v]). */
function fromSheet(
  shape: Extract<PartShape, { kind: 'extrusion' }>,
  path: string,
  notes: string[],
): PartShape | null {
  const c = shape.contour as { points?: unknown; bulges?: unknown; holes?: unknown };
  if (!Array.isArray(c.points) || !c.points.some(isSheetPoint)) return null;
  const pts = c.points.map((q) => (isSheetPoint(q) ? q : { x: NaN, y: NaN }));
  const flip = shape.axis === 'z';
  const top = Math.max(...pts.map((q) => q.y));
  const points = pts.map((q) => [round(q.x), round(flip ? top - q.y : q.y)] as const);
  const bulges = Array.isArray(c.bulges)
    ? (c.bulges as number[]).map((b) => (flip && b !== 0 ? -b : b))
    : undefined;
  const holes = Array.isArray(c.holes) ? c.holes.length : 0;
  if (holes)
    notes.push(
      `${path}: obrys z výkresu má ${holes} otvor(y) – vytažený díl je plný, otvor se nevynechává`,
    );
  return { ...shape, contour: { points, ...(bulges && { bulges }) } };
}

/** Definice s obrysy z výkresu převedenými na body [u, v] a upozorněními (otvory). */
export function sheetContours(d: CustomTemplateDef): { def: CustomTemplateDef; notes: string[] } {
  const notes: string[] = [];
  if (!Array.isArray(d?.parts)) return { def: d, notes };
  let changed = false;
  const parts = d.parts.map((p: PartDef, i): PartDef => {
    const s = p?.shape;
    if (s?.kind !== 'extrusion' || !s.contour || typeof s.contour !== 'object') return p;
    const shape = fromSheet(s, `parts[${i}].shape.contour`, notes);
    if (!shape) return p;
    changed = true;
    return { ...p, shape };
  });
  return { def: changed ? { ...d, parts } : d, notes };
}
