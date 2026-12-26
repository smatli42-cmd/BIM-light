// Pohled a řezy výkresu skříně (cabinet.createDrawingViews), které v projektu opravdu jsou.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Cabinet } from './types.ts';

export const drawingSections = (m: Model, c: Pick<Cabinet, 'drawing'>): Id[] =>
  [c.drawing?.frontId, c.drawing?.sectionId, ...(c.drawing?.sections ?? []).map((x) => x.id)].filter(
    (id): id is Id => !!id && !!m.sections[id],
  );

/** List, na kterém je pohled A skříně; null = výkres na listu zatím není. */
export const drawingSheetOf = (m: Model, c: Pick<Cabinet, 'drawing'>): Id | null =>
  Object.values(m.sheets).find((s) => s.drawings.some((d) => d.source.id === c.drawing?.frontId))?.id ?? null;
