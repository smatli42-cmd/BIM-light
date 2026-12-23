// Druh pohledu „půdorys základů“ (návrh základů 3.10): základy podlaží shora, kóty na nich a značky řezů; žádné
// stěny, zemina, šrafy ani nábytek.
import type { SkipLog } from '../draw-guard/skip-log.ts';
import { group } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawFootings } from '../footing/draw-plan.ts';
import type { Model } from '../model/types.ts';
import { drawSectionMarks } from '../section/mark.ts';
import type { View } from './types.ts';

export const drawFoundationPlan = (
  m: Model,
  view: View,
  log: SkipLog,
  dimensions: () => Primitive[],
): Primitive[] => [
  ...group(log, 'footing', () => drawFootings(m, view, log)),
  ...group(log, 'dimension', dimensions),
  ...group(log, 'section', () => drawSectionMarks(m, view, log)),
];
