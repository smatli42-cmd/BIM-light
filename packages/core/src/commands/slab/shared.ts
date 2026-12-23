// Společné části příkazů desky: načtení, kontrola obrysu a schémata parametrů.
import { clipRect, planePolygon, polygonsArea } from '../../covering/polygon.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { relinkByContact } from '../../slab/contact-edges.ts';
import { detachedSegments } from '../../slab/edge-path.ts';
import { normalizeOutline, outlineError, touchesItself } from '../../slab/geometry.ts';
import { SLAB_EDGE_REFERENCES, type Slab, type SlabType } from '../../slab/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const SLAB_IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;
export const OUTLINE_SCHEMA: JsonSchema = {
  type: 'array',
  items: S.point,
  minItems: 3,
  description: 'obrys desky: body mnohoúhelníku v mm (pořadí libovolné, uzavře se samo)',
};
export const RECT_SCHEMA: JsonSchema = S.object({ a: S.point, b: S.point }, ['a', 'b']);
/** Čára stěny pro navázané hrany a odsazení od ní (slab.create walls, slab.linkWalls, slab.setEdgeLink). */
export const EDGE_LINE_SCHEMA = {
  reference: S.enumOf(SLAB_EDGE_REFERENCES, 'čára stěny vůči desce'),
  offset: S.number('odsazení od čáry stěny do desky (mm)'),
};

export function slabOf(m: Model, id: Id): Slab {
  const el = m.elements[id];
  return el && el.category === 'slab' ? el : fail('not-found', `Deska ${id} neexistuje`);
}

export const slabTypeOf = (m: Model, id: Id): SlabType =>
  m.slabTypes[id] ?? fail('not-found', `Typ desky ${id} neexistuje`);

/** Platný obrys (proti směru hodin) – jinak odmítnutí příkazu s důvodem. */
export function validOutline(pts: readonly Vec2[]): Vec2[] {
  const out = normalizeOutline(pts);
  const err = outlineError(out) ?? (touchesItself(out) ? 'Obrys desky se dotýká sám sebe' : null);
  return err ? fail('invalid', err) : out;
}

/** Obdélník ze dvou protilehlých rohů. */
export function rectOutline(a: Vec2, b: Vec2): Vec2[] {
  return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
}

/**
 * Deska po ruční úpravě tvaru nebo posunu samotné desky (návrh deska-sleduje-stěny 3.2 bod 4): vazba na
 * místnost se nahradí, vazby hran se určí znovu dotykem; odpojené úsečky `detached` (v novém místě)
 * zůstanou odpojené. Zámek vazby kvůli úpravě nevzniká (rozhodnutí uživatele 2026-12-09).
 */
export function reshaped(
  model: Model,
  s: Slab,
  outline: readonly Vec2[],
  detached: readonly [Vec2, Vec2][] = detachedSegments(s),
): Slab {
  const { link: _l, ...rest } = s;
  // Ostrov (šachta v místnosti) mimo nový obrys zanikne, přesahující se ořízne.
  const holes = rest.holes?.flatMap((h) => {
    const inside = clipRect(planePolygon(h), outline);
    const lost = polygonsArea(planePolygon(h)) - polygonsArea(inside);
    return lost < 1 ? [h] : inside.filter((q) => polygonsArea([q]) > 1).map((q) => q.outer);
  });
  const next = { ...rest, outline: [...outline], ...(holes && { holes }) };
  return relinkByContact(model, next, detached);
}
