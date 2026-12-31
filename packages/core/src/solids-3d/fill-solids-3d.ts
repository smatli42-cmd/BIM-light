// 3D tělesa oken a dveří (katalog okna-dveře 19) spočítaná jádrem (window/solids.ts): každá část (rám,
// křídlo, sklo, parapet…) je obecné těleso; výběr ve 3D vybere otvor s výplní. Barva a průhlednost přes
// funkci grafiky otvoru (pravidlo, přepis), jinak barva typu. Kování je vidět v každé podrobnosti stylu (pokyn
// uživatele 2026-12-26) a je jednou sítí na okno.
// Jen čtení jádra.
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { openingLayerState } from '../opening/layer.ts';
import type { Opening } from '../opening/types.ts';
import { roofWindowSolids } from '../roof-window/solids.ts';
import type { Roof } from '../roof/types.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { GraphicView } from '../view/types.ts';
import { fillSolidsWithHardware } from '../window/hardware-solids.ts';
import { shadingSolids } from '../window/shading/solids.ts';
import type { FillPart } from '../window/solids.ts';
import { withNormals } from './item-mesh.ts';
import type { Solid } from './solids.ts';
import { lookOf, withLook } from './surface.ts';

function partSolids(id: string, parts: readonly FillPart[]): Solid[] {
  const base = { elementId: id, materialId: null, slabs: [] };
  const flat = parts.filter((p) => !p.normals);
  const round = parts.filter((p) => p.normals);
  const out: Solid[] = flat.map(({ color, opacity, mesh, edges }) => ({
    ...base,
    color,
    opacity,
    mesh,
    edges,
  }));
  const [first] = round;
  if (!first) return out;
  const mesh = withNormals(
    round.flatMap((p) => p.mesh),
    round.flatMap((p) => p.normals ?? []),
  );
  const edges = round.flatMap((p) => p.edges);
  return [...out, { ...base, color: first.color, opacity: first.opacity, mesh, edges, round: true }];
}

/** Má otvor ve stěně výplň, kterou 3D kreslí? */
export const hasFill = (o: Opening): boolean => !!o.fill && o.variant.kind === 'main';

/** Okno nebo dveře v otvoru; skryté filtrem nebo pravidlem = nic. */
export function openingFill3d(model: Model, view: GraphicView, o: Opening): Solid[] {
  const g = resolveGraphics(model.display, view, openingFacts(model, o)).effect;
  if (!g.visible || !openingLayerState(model, view, o).visible) return [];
  const parts = [...fillSolidsWithHardware(model, o), ...shadingSolids(model, o).map((x) => x.part)];
  return withLook(partSolids(o.id, parts), lookOf(g));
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
