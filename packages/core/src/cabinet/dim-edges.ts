// Kóty k dílcům skříně v půdorysu (pokyn uživatele 2026-12-12: „povolit kotovat nabytek normalnimi kotami“):
// běžná kóta se přichytí k hranám, rohům a osám dílce jako ke stavbě. Odkaz drží skříň a dílec (ne index
// v poli dílců), takže přidaná police ho nerozbije. Hrany 0–3 = obrys dílce v půdorysu (čelo, pravý bok,
// záda, levý bok kvádru), 4 = osa po šířce skříně, 5 = osa po hloubce (střednice boku / příčky);
// body 0–3 = rohy obalu, dál vrcholy nakresleného obrysu ležatého dílce (rohy, začátky a konce oblouků).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { outlinePoints } from './board-points.ts';
import { boardBox, boxOutline, cabinetFrame, toPlan } from './frame.ts';

export const CABINET_DIM_EDGES = 6;

function located(model: Model, cabinetId: Id, boardId: Id | undefined) {
  const c = model.cabinets?.[cabinetId];
  const b = c?.boards.find((x) => x.id === boardId);
  return c && b ? { c, b, f: cabinetFrame(model, c), k: boardBox(b) } : null;
}

/** Rohy dílce a vrcholy jeho obrysu v půdorysu; null = skříň nebo dílec neexistuje. */
export function boardDimPoints(model: Model, cabinetId: Id, boardId: Id | undefined): Vec2[] | null {
  const l = located(model, cabinetId, boardId);
  if (!l) return null;
  const drawn = l.b.orientation === 'flat' ? outlinePoints(model, l.c, l.b) : [];
  return [...boxOutline(l.f, l.k), ...drawn.map(({ x, y }) => ({ x, y }))];
}

/** Hrana nebo osa dílce jako úsečka; null = neexistuje. */
export function boardDimEdge(
  model: Model,
  cabinetId: Id,
  boardId: Id | undefined,
  i: number,
): { start: Vec2; end: Vec2 } | null {
  const l = located(model, cabinetId, boardId);
  if (!l || !Number.isInteger(i) || i < 0 || i >= CABINET_DIM_EDGES) return null;
  const { f, k } = l;
  if (i === 4) {
    const y = k.y + k.dy / 2;
    return { start: toPlan(f, k.x, y), end: toPlan(f, k.x + k.dx, y) };
  }
  if (i === 5) {
    const x = k.x + k.dx / 2;
    return { start: toPlan(f, x, k.y), end: toPlan(f, x, k.y + k.dy) };
  }
  const pts = boxOutline(f, k);
  return { start: pts[i] as Vec2, end: pts[(i + 1) % 4] as Vec2 };
}
