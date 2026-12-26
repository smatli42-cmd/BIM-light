// Podhledy, které pohled ukáže (půdorys, řez, 3D): hlavní model, viditelná vrstva, neskrytý kus, funkce grafiky.
import type { Model } from '../model/types.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { GraphicView } from '../view/types.ts';
import { CEILING_SUBJECT, ceilingFacts } from './facts.ts';
import { solvedCeilings, type CeilingSolved } from './solve.ts';

export interface ShownCeiling {
  readonly s: CeilingSolved;
  readonly g: ElementGraphics;
}

export function shownCeilings(m: Model, view: GraphicView): ShownCeiling[] {
  if (!Object.keys(m.ceilings).length || !subjectState(m.display, view, CEILING_SUBJECT).visible) return [];
  return solvedCeilings(m).flatMap((s) => {
    if (s.ceiling.variant.kind !== 'main' || !viewShows(m, view, s.ceiling.id)) return [];
    const g = resolveGraphics(m.display, view, ceilingFacts(m, s.ceiling));
    return g.effect.visible ? [{ s, g }] : [];
  });
}
