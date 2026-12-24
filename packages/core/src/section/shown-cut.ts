// Řezané vrstvy, které řez opravdu kreslí (rozsah skladby, layered/scope.ts; NZ4): jeden zdroj pro kresbu,
// výběr, přichytávání i obsah řezu – vrstvu, která není vidět, nejde vybrat ani se na ni přichytit.
import { withoutStairPads } from '../footing/section.ts';
import { keptLayers, scopeOf } from '../layered/scope.ts';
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

export function shownWallCut(
  m: Model,
  { wall, g }: { readonly wall: Wall; readonly g: ElementGraphics },
  f: SectionFrame,
  range: SectionRange | null,
): readonly CutPiece[] {
  const scope = scopeOf(g, 'wall');
  return scope ? wallCut(m, wall, f, range, scope) : [];
}

export const shownSlabCut = (
  m: Model,
  { slab, g }: { readonly slab: Slab; readonly g: ElementGraphics },
  f: SectionFrame,
  range: SectionRange | null,
): readonly CutPiece[] =>
  kept('slab', g, slabLayers(m, slab), () => withoutStairPads(m, slab, f, slabCut(m, slab, f, range)));

export const shownRoofCut = (
  m: Model,
  { roof, g }: { readonly roof: Roof; readonly g: ElementGraphics },
  f: SectionFrame,
  range: SectionRange | null,
): readonly CutPiece[] => kept('roof', g, roofLayers(m, roof), () => roofCut(m, roof, f, range));
