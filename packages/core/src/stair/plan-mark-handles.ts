// Úchyty ruční úpravy značky schodiště v půdorysu (K5b, E11): kde v pohledu leží popisy ramen a čára zlomu –
// pro tažení myší (výběr, rozhraní) i pro dotaz stair.planMark (AI vidí, kam úpravu dát). Počítá se stejně
// jako kresba (drawStairs → drawStairPlan), takže úchyt sedí na nakreslené značce.
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { View } from '../view/types.ts';
import { planBreak } from './draw.ts';
import { stairCutIn, stairFacts } from './draw-view.ts';
import { stairGeometryOf } from './geometry.ts';
import { labelPlace, treadAt } from './plan-mark.ts';
import { breakMarkOf, stairSymbolOf } from './symbol.ts';
import type { Stair } from './types.ts';

export interface StairLabelHandle {
  /** Klíč úpravy popisu (pořadí ramene, popis za celé schodiště = 0). */
  readonly run: number;
  readonly at: Vec2;
  /** Směr výstupní čáry ramene (osa „along“ úpravy). */
  readonly dir: Vec2;
  readonly angle: number;
}

export interface StairMarkHandles {
  readonly labels: readonly StairLabelHandle[];
  /** Čára zlomu (konce) a stupeň pod ní; null = zlom se v pohledu nekreslí. */
  readonly brk: { readonly a: Vec2; readonly b: Vec2; readonly step: number | null } | null;
  readonly locked: boolean;
}

/** Úchyty značky schodiště s v pohledu view, nebo null (schodiště v pohledu není). */
export function stairMarkHandles(model: Model, s: Stair, view: View): StairMarkHandles | null {
  const g = stairGeometryOf(model, s);
  if (typeof g === 'string') return null;
  const cutZ = stairCutIn(model, s, view, g.bottom, g.top);
  if (cutZ === undefined) return null;
  const symbol = stairSymbolOf(resolveGraphics(model.display, view, stairFacts(model, s)));
  const base = model.storeys[s.storeyId];
  const upperCutZ = cutZ === null && base ? base.elevation + view.cutPlane : undefined;
  const ctx = {
    cutZ,
    ...(s.planMark && { mark: s.planMark }),
    ...(upperCutZ !== undefined && { upperCutZ }),
  };
  const lift = model.display.paperSizes.labelText * view.scale;
  const runs = g.layout.runs;
  const keyed =
    cutZ === null || !symbol.label
      ? []
      : symbol.label === 'whole'
        ? runs.slice(0, 1).map((r) => [r, 0] as const)
        : runs.filter((r) => r.risers > 0).map((r) => [r, r.index] as const);
  const labels = keyed.map(([r, key]) => ({
    run: key,
    ...labelPlace(r, lift, s.planMark?.labels?.[String(key)]),
  }));
  const { br } = planBreak(s, g, ctx, symbol.upper);
  const brk = br &&
    breakMarkOf(symbol.breakLine, g.type.plan.cutLine) && {
      a: add(br.at, mul(br.dir, -br.half)),
      b: add(br.at, mul(br.dir, br.half)),
      step: treadAt(g, br.at),
    };
  return { labels, brk: brk || null, locked: !!s.planMark?.locked };
}
