// 3D tělesa oken a dveří (katalog okna-dveře 19) spočítaná jádrem (window/solids.ts): každá část (rám,
// křídlo, sklo, parapet…) je obecné těleso; výběr ve 3D vybere otvor s výplní. Barva a průhlednost přes
// funkci grafiky otvoru (pravidlo, přepis), jinak barva typu. Kování jen v jemné podrobnosti stylu.
// Jen čtení jádra.
import {
  detailOf,
  fillSolidsDetailed,
  openingFacts,
  resolveGraphics,
  type GraphicView,
  type Model,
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
