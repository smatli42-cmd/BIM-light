// Zábradlí v kresbě půdorysu: v podlaží zábradlí s rovinou řezu pohledu; zábradlí na schodišti i v podlaží
// nad, kde se schodiště kreslí celé (stairCutIn = null). Hlavní model, vrstva Schodiště a zábradlí (kategorie
// railing), funkce grafiky.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { stairCutIn } from '../stair/draw-view.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { drawRailingPlan } from './draw.ts';
import { allRailings, railingGeometry } from './geometry.ts';
import type { Railing } from './types.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

/** Fakta o zábradlí pro funkci grafiky. */
export function railingFacts(model: Model, r: Railing): ElementFacts {
  const t = model.railingTypes?.[r.typeId];
  const materialIds = [t?.topRail.materialId, t?.posts.materialId, t?.infill.materialId].filter(
    (x): x is string => !!x,
  );
  return {
    id: r.id,
    category: r.category,
    discipline: r.discipline,
    status: r.status,
    variant: variantKey(r.variant),
    typeId: r.typeId,
    materialIds,
  };
}

/** Rovina řezu zábradlí v pohledu: číslo = vlastní podlaží, null = podlaží nad schodištěm, undefined = nekreslit. */
export function railingCutIn(model: Model, r: Railing, view: View): number | null | undefined {
  const st = model.storeys[view.storeyId];
  if (!st) return undefined;
  if (r.storeyId === view.storeyId) return st.elevation + view.cutPlane;
  for (const seg of r.segments) {
    if (seg.kind !== 'stair') continue;
    const s = model.stairs?.[seg.stairId];
    const g = s && stairGeometry(model, s);
    if (s && g && typeof g !== 'string' && stairCutIn(model, s, view, g.bottom, g.top) === null) return null;
  }
  return undefined;
}

export function drawRailings(model: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(model.display, view, 'railing').visible) return [];
  const detail = detailOf(model.display, view);
  return allRailings(model)
    .filter((r) => r.variant.kind === 'main')
    .flatMap(
      each(log, 'railing', (r) => {
        const cutZ = railingCutIn(model, r, view);
        if (cutZ === undefined) return [];
        const g = railingGeometry(model, r);
        if (typeof g === 'string') return [];
        const eff = resolveGraphics(model.display, view, railingFacts(model, r)).effect;
        return drawRailingPlan(r, g, { cutZ, detail }, eff);
      }),
    );
}
