// Schodiště v kresbě půdorysu: v podlaží nástupu s rovinou řezu pohledu, v podlaží nad (nástup pod ním,
// výstup v něm) celé plně; sloupky a patky (S5a) v podlaží nástupu. Hlavní model, viditelná vrstva Schodiště
// a zábradlí, funkce grafiky.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import type { DrawLookup } from '../wall/draw-hatch.ts';
import { drawStairPlan } from './draw.ts';
import { stairNumberOffset } from './numbering.ts';
import { drawStairSupports } from './plan-supports.ts';
import { stairSymbolOf } from './symbol.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';

/** Fakta o schodišti pro funkci grafiky (pravidla podle kategorie, typu, materiálu, stavu). */
export function stairFacts(model: Model, s: Stair): ElementFacts {
  const t = model.stairTypes?.[s.typeId];
  const materialIds = [t?.materialId, t?.treads.materialId].filter((x): x is string => !!x);
  return {
    id: s.id,
    category: s.category,
    discipline: s.discipline,
    status: s.status,
    variant: variantKey(s.variant),
    typeId: s.typeId,
    materialIds,
  };
}

/**
 * Rovina řezu pro schodiště v pohledu: číslo = podlaží nástupu, null = podlaží nad, undefined = nekreslit (jiné
 * podlaží, nebo je „Schodiště v podlaží nad“ skryté – pak ho nejde ani vybrat a nekreslí se jeho zábradlí).
 */
export function stairCutIn(
  model: Model,
  s: Stair,
  view: View,
  bottom: number,
  top: number,
): number | null | undefined {
  const st = model.storeys[view.storeyId];
  if (!st) return undefined;
  if (s.storeyId === view.storeyId) return st.elevation + view.cutPlane;
  const same = model.storeys[s.storeyId]?.buildingId === st.buildingId;
  if (!same || st.elevation <= bottom + 1 || st.elevation > top + 1) return undefined;
  // Skryté celé schodiště (přepis, fáze) se nekreslí samo; jeho zábradlí tím nezmizí.
  const g = resolveGraphics(model.display, view, stairFacts(model, s));
  return !g.effect.visible || g.item('stair.upper') ? null : undefined;
}

/**
 * Rovina řezu podlaží nástupu pro kresbu v podlaží nad (E12): z pohledu, který podlaží nástupu kreslí stejným
 * stylem, jinak z jeho prvního pohledu – zlom je v obou půdorysech na stejném stupni (fronta K5b-4).
 */
export function upperCut(model: Model, s: Stair, view: View): number | undefined {
  const base = model.storeys[s.storeyId];
  if (!base) return undefined;
  const own = Object.values(model.views).filter((v) => v.storeyId === s.storeyId);
  const from = own.find((v) => v.styleId === view.styleId) ?? own[0] ?? view;
  return base.elevation + from.cutPlane;
}

const NO_LOOK: DrawLookup = { material: () => undefined, hatch: () => undefined };

export function drawStairs(model: Model, view: View, log?: SkipLog, look?: DrawLookup): Primitive[] {
  if (!categoryState(model.display, view, 'stair').visible) return [];
  const sizes = model.display.paperSizes;
  return allStairs(model)
    .filter((s) => s.variant.kind === 'main')
    .flatMap(
      each(log, 'stair', (s) => {
        const g = stairGeometry(model, s);
        if (typeof g === 'string') return [];
        const cutZ = stairCutIn(model, s, view, g.bottom, g.top);
        if (cutZ === undefined) return [];
        const eff = resolveGraphics(model.display, view, stairFacts(model, s));
        const numbered = stairSymbolOf(eff).numbers?.numbering === 'building';
        const numberOffset = numbered ? stairNumberOffset(model, s, g) : 0;
        const upperCutZ = cutZ === null ? upperCut(model, s, view) : undefined;
        const ctx = {
          ...{ cutZ, scale: view.scale, sizes, numberOffset },
          ...(s.planMark && { mark: s.planMark }),
          ...(upperCutZ !== undefined && { upperCutZ }),
        };
        return [
          ...drawStairPlan(s, g, ctx, eff),
          ...drawStairSupports(model, s, g, { cutZ, look: look ?? NO_LOOK }, eff),
        ];
      }),
    );
}
