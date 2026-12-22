// Které stěny a prvky 3D pohled ukáže a s jakými otvory (viz scene-model.ts). Jen čtení jádra.
import type { Vec2 } from '../geometry/vec.ts';
import type { Id } from '../ids/global-id.ts';
import type { Element, Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { patchLook } from './patches.ts';
import { lookOf, type SurfaceLook } from './surface.ts';

export function isShown(model: Model, view: GraphicView, el: Element): boolean {
  if (el.variant.kind !== 'main') return false;
  if (!categoryState(model.display, view, el.category).visible) return false;
  return resolveGraphics(model.display, view, elementFacts(model, el)).effect.visible;
}

/** Barva a průhlednost povrchu prvku z funkce grafiky (pravidlo / styl), jinak materiál. */
export const surfaceOf = (model: Model, view: GraphicView, el: Element): SurfaceLook =>
  lookOf(resolveGraphics(model.display, view, elementFacts(model, el)).effect);

export interface Shown {
  readonly model: Model;
  readonly walls: Wall[];
}

/** Tabulka jen s vyhovujícími záznamy; vyhovují-li všechny, tatáž tabulka. */
function pick<T>(rec: Readonly<Record<Id, T>>, ok: (x: T) => boolean): Readonly<Record<Id, T>> {
  const all = Object.entries(rec);
  const kept = all.filter(([, x]) => ok(x));
  return kept.length === all.length ? rec : Object.fromEntries(kept);
}

function narrowed(model: Model, view: GraphicView): Shown {
  const walls = allWalls(model).filter((w) => isShown(model, view, w));
  const keep = new Set(walls.map((w) => w.id));
  const elements = pick(model.elements, (e) => e.category !== 'wall' || keep.has(e.id));
  const relations = pick(
    model.relations,
    (r) => r.kind !== 'wall-connection' || (keep.has(r.relating.wallId) && keep.has(r.related.wallId)),
  );
  // Otvor vyřízne stěnu, když je vidět, nebo když má barevnou záplatu (probourání v Bouracích pracích).
  const openings = pick(model.openings, (o) => {
    const host = model.elements[o.hostId];
    if (!keep.has(o.hostId) || host?.category !== 'wall') return false;
    return (
      resolveGraphics(model.display, view, openingFacts(model, o)).effect.visible ||
      patchLook(model, view, o, host) !== null
    );
  });
  const same = elements === model.elements && relations === model.relations && openings === model.openings;
  // Nic se neskrývá = tentýž model, mezipaměti jádra podle modelu platí i pro 3D (nález 56-1).
  return { model: same ? model : { ...model, elements, relations, openings }, walls };
}

const last = new WeakMap<Model, { view: GraphicView; shown: Shown }>();

/**
 * Model jen se zobrazenými stěnami, jejich napojeními a viditelnými otvory; bez skrytých prvků původní model.
 * Pro týž model a pohled vrátí tentýž výsledek.
 */
export function shownModel(model: Model, view: GraphicView): Shown {
  const hit = last.get(model);
  if (hit?.view === view) return hit.shown;
  const shown = narrowed(model, view);
  last.set(model, { view, shown });
  return shown;
}

/** Obrysy viditelných otvorů v desce (filtr rekonstrukce: skrytý otvor desku neprořízne, jako u stěn). */
export function slabHoles(model: Model, view: GraphicView, slabId: Id): Vec2[][] {
  return Object.values(model.slabOpenings)
    .filter(
      (o) =>
        o.hostIds.includes(slabId) &&
        o.variant.kind === 'main' &&
        resolveGraphics(model.display, view, slabOpeningFacts(o)).effect.visible,
    )
    .map((o) => [...o.outline]);
}
