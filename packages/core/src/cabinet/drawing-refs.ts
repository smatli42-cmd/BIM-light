// Pohled a řezy výkresu skříně (cabinet.createDrawingViews), které v projektu opravdu jsou.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Cabinet } from './types.ts';

export const drawingSections = (m: Model, c: Pick<Cabinet, 'drawing'>): Id[] =>
  [c.drawing?.frontId, c.drawing?.sectionId, ...(c.drawing?.sections ?? []).map((x) => x.id)].filter(
    (id): id is Id => !!id && !!m.sections[id],
  );
