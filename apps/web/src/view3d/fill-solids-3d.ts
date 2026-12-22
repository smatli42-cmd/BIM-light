// 3D tělesa oken a dveří (katalog okna-dveře 19) spočítaná jádrem (window/solids.ts): každá část (rám,
// křídlo, sklo, parapet…) je obecné těleso; výběr ve 3D vybere otvor s výplní. Barva a průhlednost přes
// funkci grafiky otvoru (pravidlo, přepis), jinak barva typu. Kování jen v jemné podrobnosti stylu.
// Jen čtení jádra.
import {
  detailOf,
  fillSolidsDetailed,
  openingFacts,
  openingLayerState,
  resolveGraphics,
  roofWindowSolids,
  slabOpeningFacts,
  type GraphicView,
  type Model,
  type Opening,
  type Roof,
  type SlabOpening,
} from '@bim-light/core';
import type { Solid } from './solids.ts';
import { lookOf, withLook } from './surface.ts';

const partSolids = (
  id: string,
  parts: readonly { color: string; opacity: number; mesh: number[]; edges: number[] }[],
): Solid[] =>
  parts.map(({ color, opacity, mesh, edges }) => ({
    elementId: id,
    materialId: null,
    color,
    opacity,
    slabs: [],
    mesh,
    edges,
  }));

/** Má otvor ve stěně výplň, kterou 3D kreslí? */
export const hasFill = (o: Opening): boolean => !!o.fill && o.variant.kind === 'main';

/** Okno nebo dveře v otvoru; skryté filtrem nebo pravidlem = nic. */
export function openingFill3d(model: Model, view: GraphicView, o: Opening): Solid[] {
  const g = resolveGraphics(model.display, view, openingFacts(model, o)).effect;
  if (!g.visible || !openingLayerState(model, view, o).visible) return [];
  return withLook(partSolids(o.id, fillSolidsDetailed(model, o, detailOf(model.display, view))), lookOf(g));
}

/** Střešní okna ve střeše `roof`. */
export const roofWindowsOf = (model: Model, roof: Roof): SlabOpening[] =>
  Object.values(model.slabOpenings).filter(
    (o) => !!o.roofPlace && !!o.fill && o.hostIds.includes(roof.id) && o.variant.kind === 'main',
  );

/** Střešní okno (návrh střešních oken 3.3): stejné díly jako okno ve stěně, v rovině střechy. */
export function roofFill3d(model: Model, view: GraphicView, o: SlabOpening): Solid[] {
  const g = resolveGraphics(model.display, view, slabOpeningFacts(o)).effect;
  return g.visible && openingLayerState(model, view, o).visible
    ? withLook(partSolids(o.id, roofWindowSolids(model, o)), lookOf(g))
    : [];
}
