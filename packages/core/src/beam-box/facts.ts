// Fakta kaslíku pro funkci grafiky (základy 11, 30): kreslí se jako podhled a patří do vrstvy Podhledy.
import { CEILING_SUBJECT } from '../ceiling/facts.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { solvedBox, solvedBoxes, type BoxSolved } from './solve.ts';
import type { BeamBox } from './types.ts';

export function beamBoxFacts(m: Model, b: BeamBox): ElementFacts {
  const s = solvedBox(m, b.id);
  return {
    id: b.id,
    category: b.category,
    kind: 'beamBox',
    discipline: b.discipline,
    status: b.status,
    variant: variantKey(b.variant),
    materialIds: [...new Set((s?.layers ?? []).map((l) => l.materialId))],
    layer: CEILING_SUBJECT,
    typeId: b.typeId ?? '',
    ...(b.graphicOverride && { graphicOverride: b.graphicOverride }),
  };
}

export interface ShownBox {
  readonly s: BoxSolved;
  readonly g: ElementGraphics;
}

/** Kaslíky, které pohled ukáže (půdorys, řez, 3D). */
export function shownBoxes(m: Model, view: GraphicView): ShownBox[] {
  if (!Object.keys(m.beamBoxes).length || !subjectState(m.display, view, CEILING_SUBJECT).visible) return [];
  return solvedBoxes(m).flatMap((s) => {
    if (s.box.variant.kind !== 'main' || !viewShows(m, view, s.box.id)) return [];
    const g = resolveGraphics(m.display, view, beamBoxFacts(m, s.box));
    return g.effect.visible ? [{ s, g }] : [];
  });
}
