// Příkaz: nová deska (D1). Obrys = mnohoúhelník (`outline`) nebo obdélník ze dvou rohů (`rect`).
// Horní líc: podlaha na úrovni podlaží (čistá podlaha), nosná deska pod skladbou podlahy.
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { findWall } from '../../wall/queries.ts';
import { linkedShape, type SlabShape } from '../../slab/link.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import {
  defaultTopOffset,
  SLAB_FUNCTIONS,
  type Slab,
  type SlabFunction,
  type SlabLink,
} from '../../slab/types.ts';
import { relinkByContact } from '../../slab/contact-edges.ts';
import { slabAroundWall, slabOnWalls, type EdgeLine } from './on-walls.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  EDGE_LINE_SCHEMA,
  OUTLINE_SCHEMA,
  RECT_SCHEMA,
  rectOutline,
  slabTypeOf,
  validOutline,
} from './shared.ts';

export interface SlabCreateParams {
  storeyId: string;
  typeId: string;
  outline?: Vec2[];
  rect?: { a: Vec2; b: Vec2 };
  /** Obrys ze stěn (D2): stěny smyčky (wallIds), nebo celý obvod prostoru u stěny loopOf (strana `point`). */
  walls?: EdgeLine & { wallIds?: string[]; loopOf?: string; point?: Vec2 };
  /** Podlaha podle místnosti: obrys = obrys místnosti, přepočítává se s ní (vazba). */
  roomId?: string;
  topOffset?: number;
  slabFunction?: SlabFunction;
  status?: Status;
  discipline?: string;
}

/** IFC třída podle funkce: nosná deska = IfcSlab, skladba podlahy = IfcCovering (FLOORING). */
// Strop podkroví (krokve / trámy s izolací) je nosná vodorovná konstrukce: IfcSlab FLOOR, ne IfcCovering
// CEILING (to je podhled bez nosné funkce) – Rozhodl Code, STAV-strechy.md.
export const slabIfcClass = (f: SlabFunction): string =>
  f === 'floor' ? IFC_CLASS.covering : IFC_CLASS.slab;

/** Vazba nové desky na místnost (každá funkce desky, návrh deska-sleduje-stěny 3.1). */
function roomLink(model: Model, p: SlabCreateParams): SlabLink | undefined {
  if (p.outline || p.rect || p.walls || !p.roomId) return undefined;
  const room = model.rooms[p.roomId];
  if (!room) return fail('not-found', `Místnost ${p.roomId} neexistuje`);
  if (room.storeyId !== p.storeyId) fail('invalid', 'Místnost musí být ve stejném podlaží jako deska');
  return { kind: 'room', roomId: p.roomId };
}

/** Stěny vazby musí existovat a být v podlaží desky. */
export function checkWalls(model: Model, wallIds: readonly string[], storeyId: string) {
  for (const id of wallIds) {
    const w = findWall(model, id);
    if (!w) fail('not-found', `Stěna ${id} neexistuje`);
    else if (w.storeyId !== storeyId) fail('invalid', 'Stěny obrysu musí být ve stejném podlaží jako deska');
  }
}

/** Obrys z vazby na místnost, nebo odmítnutí s důvodem. */
export function linkShapeOrFail(model: Model, link: SlabLink): SlabShape {
  return (
    linkedShape(model, link) ??
    fail('invalid', 'Místnost nemá uzavřený obrys (deska podle ní nejde vytvořit)')
  );
}

/** Deska ze stěn: celý obvod u jedné stěny, nebo vybrané stěny smyčky. */
function fromWalls(model: Model, w: NonNullable<SlabCreateParams['walls']>, base: Slab): Slab {
  if (w.loopOf) return slabAroundWall(model, base, w.loopOf, w.point, w);
  const ids = w.wallIds ?? fail('invalid-params', 'walls potřebuje wallIds nebo loopOf');
  checkWalls(model, ids, base.storeyId);
  return slabOnWalls(model, base, ids, w);
}

/** Obrys a hrany nové desky: místnost, smyčka stěn, nebo obrys / obdélník s vazbami podle dotyku. */
function createShape(model: Model, p: SlabCreateParams, base: Slab): Slab {
  const link = roomLink(model, p);
  if (link) {
    const sh = linkShapeOrFail(model, link);
    return { ...base, link, outline: sh.outline, ...(sh.holes.length && { holes: sh.holes }) };
  }
  if (p.walls && !p.outline && !p.rect) return fromWalls(model, p.walls, base);
  const pts = p.outline ?? (p.rect ? rectOutline(p.rect.a, p.rect.b) : null);
  if (!pts) return fail('invalid-params', 'Chybí outline, rect, walls nebo roomId');
  return relinkByContact(model, { ...base, outline: validOutline(pts) }, []);
}

export const slabCreate = defineCommand<SlabCreateParams>({
  name: 'slab.create',
  label: 'Deska',
  description:
    'Vytvoří desku (strop nebo skladbu podlahy) s obrysem outline (body mnohoúhelníku), rect ' +
    '(dva protilehlé rohy) nebo walls (wallIds = stěny uzavřené smyčky, nebo loopOf = jedna stěna a deska ' +
    'vznikne po celém obvodu prostoru u ní – point na straně prostoru; reference = čára stěn vůči desce ' +
    'face / core / axis / outerCore / outerFace, offset = mm do desky) nebo roomId (deska podle místnosti, každá funkce: obrys od líce k líci i s ' +
    'ostrovy). Každá hrana, která se dotýká stěny (rovnoběžně na líci, jádru, ose nebo uvnitř tloušťky, ' +
    'překryv po délce aspoň 100 mm, stěna i deska se svisle dotýkají), se na ni naváže a po změně stěny ' +
    'jde s ní (dotaz slab.edges); deska podle místnosti jde s místností. topOffset = horní líc nad úrovní podlaží v mm (výchozí: podlaha 0, nosná ' +
    'deska −150, tj. pod skladbou podlahy, strop podkroví = výška podlaží); tloušťka jde dolů podle skladby ' +
    'typu. slabFunction výchozí podle typu (structure = nosná deska, floor = skladba podlahy, ceiling = ' +
    'strop podkroví – napojí se na šikmou střechu příkazem slab.joinRoof, base = základová deska, v IFC BASESLAB).',
  group: 'Deska',
  icon: 'slab',
  shortcut: 'S',
  params: S.object(
    {
      storeyId: S.id,
      typeId: S.id,
      outline: OUTLINE_SCHEMA,
      rect: RECT_SCHEMA,
      walls: S.object(
        {
          wallIds: { type: 'array', items: S.id, minItems: 2 },
          loopOf: { ...S.id, description: 'celý obvod prostoru u této stěny' },
          point: S.point,
          ...EDGE_LINE_SCHEMA,
        },
        [],
      ),
      roomId: S.id,
      topOffset: S.number('horní líc nad úrovní podlaží (mm)'),
      slabFunction: S.enumOf(
        SLAB_FUNCTIONS,
        'structure = nosná deska, floor = podlaha, ceiling = strop podkroví',
      ),
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
      discipline: { type: 'string' },
    },
    ['storeyId', 'typeId'],
  ),
  run(model, p, ctx) {
    const storey = storeyOf(model, p.storeyId);
    const type = slabTypeOf(model, p.typeId);
    const fn = p.slabFunction ?? type.slabFunction;
    const base: Slab = {
      id: ctx.newId(),
      ifcClass: slabIfcClass(fn),
      category: 'slab',
      discipline: p.discipline ?? 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: storey.id,
      typeId: type.id,
      slabFunction: fn,
      outline: [],
      topOffset: p.topOffset ?? defaultTopOffset(fn, storey.height),
    };
    const slab = createShape(model, p, base);
    return { model: putElements(model, [slab]), created: [slab.id] };
  },
});
