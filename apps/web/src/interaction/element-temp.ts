// Dočasné kóty trámu, sloupku a schodiště na obrazovce (standard ručního kreslení 2.6): výběr, tažení i náhled
// při vkládání. Odstupy počítá jádro (element-dims), vzhled a místo čísla jsou stejné jako u nábytku (gap-view).
import {
  dimElementKind,
  dimElementStorey,
  elementGaps,
  findBeam,
  gapAllowsZero,
  isSelectable,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import { gapViews, sideOf } from './gap-view.ts';
import type { ScreenRect } from './screen.ts';
import type { TempDimView } from './temp-view.ts';
import { stairGripPoints } from './tools/select/stair-grips.ts';

export const elementTempsOn = () => flag('docasne-koty-prvky');

/** Úchopy prvku – číslo kóty je nezakryje. */
function grips(s: Session, m: Model, id: Id): ScreenRect[] {
  const b = findBeam(m, id);
  const points: readonly Vec2[] = b ? [b.start, b.end] : stairGripPoints(m, id);
  return points.map((p) => {
    const q = s.viewport.toScreen(p);
    return { x: q.x - 6, y: q.y - 6, w: 12, h: 12 };
  });
}

/** Kóty vybraného trámu, sloupku nebo schodiště; null = výběr není jeden takový prvek. */
export function elementTempViews(s: Session, model: Model): TempDimView[] | null {
  const elementId = s.selection.singleBeam ?? s.selection.singleStair;
  const kind = elementId && elementTempsOn() && dimElementKind(model, elementId);
  if (!elementId || !kind) return null;
  // Schodiště jde vybrat i z podlaží nad ním – tam jeho stěny a sousedé nejsou.
  if (dimElementStorey(model, elementId) !== s.storeyId || !isSelectable(s.model, s.view, elementId))
    return [];
  const gaps = elementGaps(model, elementId, s.model);
  return gapViews(s, elementId, gaps, grips(s, model, elementId)).map((v) => ({
    ...v,
    zero: gapAllowsZero(kind),
    edit: (value) => s.run('element.setDistance', { elementId, side: sideOf(v), value }),
  }));
}

/** Kóty prvku, který nástroj teprve vkládá (`preview` = model po příkazu nástroje). */
export function newElementTempViews(s: Session, preview: Model | null): TempDimView[] {
  if (!preview || !elementTempsOn()) return [];
  const id =
    Object.keys(preview.stairs).find((x) => !s.model.stairs[x]) ??
    Object.keys(preview.elements).find((x) => !s.model.elements[x] && findBeam(preview, x));
  return id ? gapViews(s, 'new', elementGaps(preview, id, s.model), []) : [];
}
