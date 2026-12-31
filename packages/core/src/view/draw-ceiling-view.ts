// Druh pohledu „pohled na strop“ (návrh podhledů, kap. 5; Revit Reflected Ceiling Plan): podhledy podlaží mezi stěnami,
// nadpraží dveří, kóty, 2D kresba a značky řezů. Nábytek, podlahy a razítka místností v něm nejsou.
import { drawBeamBoxes } from '../beam-box/draw-view.ts';
import { drawCeilingPlan } from '../ceiling/draw-plan.ts';
import { solvedCeilings } from '../ceiling/solve.ts';
import { drawDetailMarks } from '../ceiling-sheet/detail-marks.ts';
import { group, type SkipLog } from '../draw-guard/skip-log.ts';
import { drawDrafts } from '../drafting/draw.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { openingOutline } from '../opening/draw.ts';
import type { Opening } from '../opening/types.ts';
import { drawSectionMarks } from '../section/mark.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { wallCutRelation } from '../wall/cut.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { Wall } from '../wall/types.ts';
import type { View } from './types.ts';

/** Co pohled na strop přebírá z kresby půdorysu. */
export interface PlanParts {
  readonly drawWalls: (m: Model, view: View) => Primitive[];
  readonly drawOpenings: (m: Model, view: View, log: SkipLog) => Primitive[];
  readonly drawDimensions: (m: Model, view: View, log: SkipLog) => Primitive[];
}

/**
 * Rovina řezu stěny v pohledu na strop: stěna, která nesahá ani k nejnižšímu podhledu podlaží (nízká předstěna),
 * není proříznutá a kreslí se jako stěna pod řezem. Stěnu pod šikmou střechou posoudí `wallRoofSplit`.
 */
export function wallPlane(m: Model, view: View): (w: Wall) => number {
  const bottoms =
    view.kind === 'ceiling'
      ? solvedCeilings(m)
          .filter((s) => s.ceiling.storeyId === view.storeyId)
          .flatMap((s) => s.levels.map((l) => l.bottom))
      : [];
  if (!bottoms.length) return () => view.cutPlane;
  const under = Math.min(...bottoms) - (m.storeys[view.storeyId]?.elevation ?? 0) - 1;
  return (w) => {
    if (under <= view.cutPlane || wallHeight(m, w).roofTop) return view.cutPlane;
    return wallCutRelation(m, w, under) === 'below' ? under : view.cutPlane;
  };
}

export function drawCeilingView(m: Model, view: View, log: SkipLog, plan: PlanParts): Primitive[] {
  const { under, over } = drawCeilingPlan(m, view, log);
  return [
    ...under,
    ...group(log, 'wall', () => plan.drawWalls(m, view)),
    ...group(log, 'opening', () => plan.drawOpenings(m, view, log)),
    ...over,
    ...group(log, 'ceiling', () => drawBeamBoxes(m, view, log)),
    ...group(log, 'dimension', () => plan.drawDimensions(m, view, log)),
    ...group(log, 'section', () => drawSectionMarks(m, view, log)),
    ...group(log, 'section', () => drawDetailMarks(m, view, over)),
    ...group(log, 'draft', () => drawDrafts(m, view, { kind: 'storey', storeyId: view.storeyId }, log)),
  ];
}

/** Dveře nebo průchozí otvor k podlaze: v pohledu na strop je z nich vidět jen nadpraží. */
export const isPassage = (m: Model, o: Opening): boolean =>
  o.fill ? m.windowTypes[o.fill.typeId]?.kind === 'door' : o.kind === 'through' && o.sill < 1;

/** Dveře v pohledu na strop: křídlo pod nadpražím vidět není, jen jeho hrany čarou nad rovinou řezu. */
export function drawLintel(m: Model, o: Opening, g: ElementGraphics): Primitive[] {
  const stroke = g.item('opening.above')?.stroke;
  const source = { elementId: o.id, role: 'nadpraží' };
  return stroke ? [{ kind: 'line', points: openingOutline(m, o), closed: true, stroke, source }] : [];
}
