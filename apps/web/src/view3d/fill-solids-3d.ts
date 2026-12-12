// 3D tělesa oken a dveří (katalog okna-dveře 19) spočítaná jádrem (window/solids.ts): každá část (rám,
// křídlo, sklo, parapet…) je obecné těleso; výběr ve 3D vybere otvor s výplní. Barva a průhlednost přes
// funkci grafiky otvoru (pravidlo, přepis), jinak barva typu. Kování jen v jemné podrobnosti stylu.
// Jen čtení jádra.
import {
  detailOf,
  fillSolidsDetailed,
  openingFacts,
  resolveGraphics,
  roofWindowSolids,
  slabOpeningFacts,
  type GraphicView,
  type Model,
  type Roof,
  type Wall,
} from '@bim-light/core';
import type { Solid } from './solids.ts';
import { lookOf, withLook } from './surface.ts';

/** Okna a dveře ve stěně (model má obsahovat jen zobrazené otvory). */
export function fillSolids3d(model: Model, view: GraphicView, wall: Wall): Solid[] {
  return Object.values(model.openings).flatMap((o) => {
    if (o.hostId !== wall.id || !o.fill || o.variant.kind !== 'main') return [];
    const g = resolveGraphics(model.display, view, openingFacts(o)).effect;
    if (!g.visible) return [];
    const solids: Solid[] = fillSolidsDetailed(model, o, detailOf(model.display, view)).map((p) => ({
      elementId: o.id,
      materialId: null,
      color: p.color,
      opacity: p.opacity,
      slabs: [],
      mesh: p.mesh,
      edges: p.edges,
    }));
    return withLook(solids, lookOf(g));
  });
}

/** Střešní okna ve střeše (návrh střešních oken 3.3): stejné díly jako okno ve stěně, v rovině střechy. */
export function roofFillSolids3d(model: Model, view: GraphicView, roof: Roof): Solid[] {
  return Object.values(model.slabOpenings).flatMap((o) => {
    if (!o.roofPlace || !o.fill || !o.hostIds.includes(roof.id) || o.variant.kind !== 'main') return [];
    const g = resolveGraphics(model.display, view, slabOpeningFacts(o)).effect;
    if (!g.visible) return [];
    const solids: Solid[] = roofWindowSolids(model, o).map((p) => ({
      elementId: o.id,
      materialId: null,
      color: p.color,
      opacity: p.opacity,
      slabs: [],
      mesh: p.mesh,
      edges: p.edges,
    }));
    return withLook(solids, lookOf(g));
  });
}
