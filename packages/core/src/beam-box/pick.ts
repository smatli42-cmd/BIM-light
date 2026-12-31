// Kaslík v půdorysu: výběr klikem na jeho hranu a kaslíky nad místem.
import { insideRing } from '../covering/clip-line.ts';
import { toSegment } from '../ceiling/segments.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';
import { boxEdges, boxOutlines } from './outline.ts';
import { solvedBox, solvedBoxes } from './solve.ts';

/** Kaslíky, jejichž hrana leží u bodu. */
export const beamBoxesAt = (m: Model, view: View, p: Vec2, tolerance: number): Id[] =>
  solvedBoxes(m)
    .filter((b) => isSelectable(m, view, b.box.id))
    .filter((b) => boxEdges(b).some(([a, q]) => a && q && toSegment(p, [a, q]) <= tolerance))
    .map((b) => b.box.id);

/** Obrysy dna v půdorysu (zvýraznění výběru). */
export function beamBoxOutlines(m: Model, id: Id): Vec2[][] {
  const b = solvedBox(m, id);
  return b ? boxOutlines(b) : [];
}

/** Kaslíky, které leží nad bodem (Tab, pohled na strop). */
export const beamBoxesOver = (m: Model, view: View, p: Vec2): Id[] =>
  solvedBoxes(m)
    .filter((b) => isSelectable(m, view, b.box.id) && boxOutlines(b).some((r) => insideRing(p, r)))
    .map((b) => b.box.id);
