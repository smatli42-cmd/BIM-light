// Body kóty na dílci v řezu a pohledu (připomínka uživatele 2026-12-26, bod 11): vrcholy nakresleného obrysu – rohy a
// začátky i konce oblouků – a jednotlivé lamely obkladu. Odkaz drží dílec a pořadí vrcholu, ne souřadnici (základ 4).
import type { Vec3 } from '../covering/frame.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { turnPoint } from '../piece-drawing/turn.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { boardLocalPoint } from './board-cutouts.ts';
import { boardOutline, boardOutlineHoles, boardOutlinePolygon } from './board-outline.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { SLAT_PREFIX, slatLayoutOf } from './slat-clad.ts';
import type { Board, Cabinet } from './types.ts';

/** Vrcholy obrysu dílce v modelu; dílec bez nakresleného obrysu má jen hrany (board-refs.ts). */
export function outlinePoints(m: Model, c: Cabinet, b: Board): Vec3[] {
  if (!b.outline) return [];
  const f = cabinetFrame(m, c);
  return boardOutline(b).points.map((p) => {
    const q = boardLocalPoint(b, p, 0);
    return { ...toPlan(f, q.x, q.y), z: f.z0 + q.z };
  });
}

/** Skutečný tvar čelně otočeného dílce zepředu (mm soustavy skříně, y = výška); bez nakresleného obrysu null. */
export function boardFaceOutline(b: Board): PlanePolygon | null {
  if (!b.outline || b.orientation !== 'front') return null;
  const flat = (ps: readonly Vec2[]) =>
    ps.map((p) => {
      const q = boardLocalPoint(b, p, 0);
      return { x: q.x, y: q.z };
    });
  return { outer: flat(boardOutlinePolygon(b)), holes: boardOutlineHoles(b).map(flat) };
}

const boardOf = (m: Model, cabinetId: Id, boardId: Id) => {
  const c = m.cabinets[cabinetId];
  const b = c?.boards.find((x) => x.id === boardId);
  return c && b ? { c, b } : null;
};

/** Výška vrcholu obrysu nad ±0,000; null = dílec nebo vrchol není. */
export function boardPointZ(m: Model, cabinetId: Id, boardId: Id, vertex: number): number | null {
  const x = boardOf(m, cabinetId, boardId);
  return (x && outlinePoints(m, x.c, x.b)[vertex]?.z) ?? null;
}

/** Vrcholy obrysu dílce na výkrese řezu nebo pohledu (x = po výkrese, y = svislá souřadnice výkresu). */
export function sheetPoints(m: Model, s: Section, cabinetId: Id, boardId: Id): Vec2[] {
  const x = boardOf(m, cabinetId, boardId);
  if (!x) return [];
  const f = effectiveFrame(m.sectionPresets, s);
  return outlinePoints(m, x.c, x.b).map((p) => {
    const q = turnPoint(f, p);
    return { x: toFrame(f, q).u, y: q.z };
  });
}

/** Lamela obkladu jako dílec kóty: `slat:<obklad>:<pořadí>` (ne podkladní pás). */
export const isSlatId = (id: string) => id.startsWith(SLAT_PREFIX) && /^\d+$/.test(id.split(':')[2] ?? '');

/** Existuje dílec (nebo lamela), na který kóta ukazuje? */
export function hasDimPart(m: Model, c: Cabinet, boardId: Id): boolean {
  if (!isSlatId(boardId)) return c.boards.some((b) => b.id === boardId);
  const [, cladId, k] = boardId.split(':');
  const clad = c.slatClads?.find((x) => x.id === cladId);
  return !!clad && Number(k) < (slatLayoutOf(m, c, clad)?.positions.length ?? 0);
}
