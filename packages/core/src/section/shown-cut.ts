// Řezané vrstvy, které řez opravdu kreslí (rozsah skladby, layered/scope.ts; NZ4): jeden zdroj pro kresbu,
// výběr, přichytávání i obsah řezu – vrstvu, která není vidět, nejde vybrat ani se na ni přichytit.
import { withoutStairPads } from '../footing/section.ts';
import { keptLayers, scopeOf } from '../layered/scope.ts';
import { sameRefs } from '../memo/model-parts.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofCut } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { slabLayers } from '../slab-roof/layers.ts';
import type { Slab } from '../slab/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { WallLayer } from '../wall-type/types.ts';
import type { Wall } from '../wall/types.ts';
import { slabCut, wallCut, type CutPiece } from './cut.ts';
import { drawnModel } from './drawn-model.ts';
import type { SectionFrame } from './frame.ts';
import type { SectionRange } from './types.ts';

/** Vrstvy desky nebo střechy podle rozsahu celé skladby (ne jen vrstev, které řez zrovna protíná). */
function kept(
  kind: 'slab' | 'roof',
  g: ElementGraphics,
  layers: readonly WallLayer[],
  cut: () => readonly CutPiece[],
): readonly CutPiece[] {
  const scope = scopeOf(g, kind);
  if (!scope) return [];
  const functions = layers.map((l) => l.function);
  return keptLayers(cut(), (p) => p.fn ?? 'finish', scope, functions);
}

type Pieces = readonly CutPiece[];
type CutOf<X> = (m: Model, x: X, f: SectionFrame, range: SectionRange | null) => Pieces;

/**
 * Kusy se počítají jednou pro prvek řezu `x` (visible.ts ho dává pro model a řez vždy týž): chce je kresba, obsah
 * řezu pro popisy a kóty, výběr i přichytávání. Jiný model, rovina nebo rozsah = nový výpočet.
 */
function once<X extends object>(build: CutOf<X>): CutOf<X> {
  const known = new WeakMap<X, { readonly by: readonly unknown[]; readonly pieces: Pieces }>();
  return (m, x, f, range) => {
    const by = [drawnModel(m), f, range];
    const hit = known.get(x);
    if (hit && sameRefs(hit.by, by)) return hit.pieces;
    countWork('sectionCut');
    const pieces = build(m, x, f, range);
    known.set(x, { by, pieces });
    return pieces;
  };
}

export const shownWallCut = once<{ readonly wall: Wall; readonly g: ElementGraphics }>(
  (m, { wall, g }, f, range) => {
    const scope = scopeOf(g, 'wall');
    return scope ? wallCut(m, wall, f, range, scope) : [];
  },
);

export const shownSlabCut = once<{ readonly slab: Slab; readonly g: ElementGraphics }>(
  (m, { slab, g }, f, range) =>
    kept('slab', g, slabLayers(m, slab), () => withoutStairPads(m, slab, f, slabCut(m, slab, f, range))),
);

export const shownRoofCut = once<{ readonly roof: Roof; readonly g: ElementGraphics }>(
  (m, { roof, g }, f, range) => kept('roof', g, roofLayers(m, roof), () => roofCut(m, roof, f, range)),
);
