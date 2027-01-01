// Příkaz: otvor v desce (D3; základ 19). Obrys mnohoúhelníkem nebo obdélníkem; hostitelé = zadané desky a šikmé
// střechy (komín, prostup; řeže je stejně svisle, roof/holes.ts), jinak všechny desky podlaží, které obrys zasáhne (nosná deska i podlaha najednou, prvky stavby 15).
import { clipRect, planePolygon, polygonsArea } from '../../covering/polygon.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { putSlabOpenings } from '../../model/update.ts';
import { roofGeometry } from '../../roof/planes.ts';
import { findRoof } from '../../roof/queries.ts';
import type { Roof } from '../../roof/types.ts';
import type { Slab } from '../../slab/types.ts';
import { cutsSlab, slabsUnder } from '../../slab-opening/geometry.ts';
import type { SlabOpening } from '../../slab-opening/types.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { OUTLINE_SCHEMA, RECT_SCHEMA, rectOutline, slabOf, validOutline } from '../slab/shared.ts';
import { defineCommand, fail } from '../types.ts';

export interface SlabOpeningCreateParams {
  storeyId: Id;
  outline?: Vec2[];
  rect?: { a: Vec2; b: Vec2 };
  slabIds?: Id[];
  status?: Status;
}

/** Hostitel otvoru: deska, nebo šikmá střecha. */
const hostOf = (m: Model, id: Id): Slab | Roof => findRoof(m, id) ?? slabOf(m, id);

const nameOf = (m: Model, id: Id) => `${findRoof(m, id) ? 'Střecha' : 'Deska'} ${id}`;

/** Zasahuje obrys do desky, nebo do některé roviny střechy? */
const cutsHost = (m: Model, h: Slab | Roof, outline: readonly Vec2[]): boolean =>
  h.category === 'slab'
    ? cutsSlab(h, outline)
    : roofGeometry(m, h).planes.some((p) => polygonsArea(clipRect(planePolygon(p.polygon), outline)) > 1);

export const slabOpeningCreate = defineCommand<SlabOpeningCreateParams>({
  name: 'slabOpening.create',
  label: 'Otvor v desce',
  description:
    'Vytvoří svislý otvor v deskách podlaží (prostup, šachta, otvor pro schodiště) s obrysem outline ' +
    '(body v mm) nebo rect (dva rohy). slabIds = desky, které vyřízne; bez nich všechny desky podlaží, ' +
    'které obrys zasáhne (nosný strop i podlahu). Výřez do šikmé střechy (komín, prostup, libovolný obrys) = id ' +
    'střechy v slabIds; samy od sebe se střechy neřežou. Desku ani střechu, do které obrys nezasahuje, příkaz ' +
    'odmítne. Střešní okno je roofWindow.place, vikýř dormer.create.',
  group: 'Otvor',
  params: S.object(
    {
      storeyId: S.id,
      outline: OUTLINE_SCHEMA,
      rect: RECT_SCHEMA,
      slabIds: { type: 'array', items: S.id, minItems: 1, description: 'id desek nebo šikmých střech' },
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
    },
    ['storeyId'],
  ),
  run(model, p, ctx) {
    const storey = storeyOf(model, p.storeyId);
    const pts =
      p.outline ??
      (p.rect ? rectOutline(p.rect.a, p.rect.b) : fail('invalid-params', 'Chybí outline nebo rect'));
    const outline = validOutline(pts);
    const hostIds = p.slabIds ?? slabsUnder(model, storey.id, outline).map((s) => s.id);
    if (!hostIds.length)
      fail('invalid', 'Otvor nezasahuje do žádné desky podlaží (výřez do střechy: její id v slabIds)');
    const foreign = hostIds.find(
      (id) => storeyOf(model, hostOf(model, id).storeyId).buildingId !== storey.buildingId,
    );
    if (foreign) fail('invalid', `${nameOf(model, foreign)} je v jiné budově než otvor`);
    const missed = hostIds.find((id) => !cutsHost(model, hostOf(model, id), outline));
    if (missed) fail('invalid', `Otvor nezasahuje do prvku: ${nameOf(model, missed)}`);
    const o: SlabOpening = {
      id: ctx.newId(),
      ifcClass: 'IfcOpeningElement',
      category: 'opening',
      discipline: 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: storey.id,
      hostIds,
      outline,
    };
    return { model: putSlabOpenings(model, [o]), created: [o.id] };
  },
});
