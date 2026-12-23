// Kde se úprava v náhledu ukáže (docs/maketa-editor-typu-ostatni.md 2.8): obklad na stěně do výšky, malba na celé
// stěně, dlažba a podlahovina na podlaze, podhled na stropě, sokl u podlahy; povrch sám na fasádě a na kvádru.
import type { CoveringKind } from '@bim-light/core';
import type { SurfaceLook } from './look.ts';

export type Place = 'tiling' | 'wall' | 'floor' | 'ceiling' | 'skirting' | 'facade';

export const PLACE_OF: Readonly<Record<CoveringKind, Place>> = {
  paint: 'wall',
  plaster: 'wall',
  skim: 'wall',
  tiling: 'tiling',
  'floor-tiles': 'floor',
  flooring: 'floor',
  ceiling: 'ceiling',
  skirting: 'skirting',
};

/** Výška úpravy na stěně: obklad celé řady do asi 1 950 mm, sokl jedna řada, ostatní celá stěna. */
export function heightOn(place: Place, l: SurfaceLook, wall: number): number {
  const row = l.tile ? l.tile.height + l.tile.joint : 0;
  if (place === 'skirting') return Math.min(wall, l.tile?.height ?? 80);
  if (place !== 'tiling' || !row) return wall;
  return Math.min(wall, row * Math.max(1, Math.round(1950 / row)));
}
