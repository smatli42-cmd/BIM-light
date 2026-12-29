// Příkazy: úpravy desky (D1) – vlastnosti, obrys, posun bodu obrysu, posun a kopie.
// Pohne se jen vybraná deska (základ 25); stěny stojí a vazby hran se určí znovu dotykem.
import { add, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { putElements, putSlabOpenings } from '../../model/update.ts';
import { shiftOpenings } from '../slab-opening/edit.ts';
import { SLAB_FUNCTIONS, type Slab, type SlabFunction } from '../../slab/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { slabIfcClass } from './create.ts';
import { carryDrains, copyDrains, mappedDrainage } from '../../flat-roof/carry.ts';
import { withoutRoofParts } from '../../flat-roof/drop.ts';
import { detachedSegments } from '../../slab/edge-path.ts';
import { OUTLINE_SCHEMA, reshaped, SLAB_IDS, slabOf, slabTypeOf, validOutline } from './shared.ts';

export interface SlabUpdateParams {
  slabIds: Id[];
  typeId?: Id;
  topOffset?: number;
  slabFunction?: SlabFunction;
  status?: Status;
}

/**
 * Funkce desky po výměně typu: kdo měl výchozí funkci starého typu, dostane výchozí nového (základová deska
 * změněná na strop není dál základová, i v IFC). Ručně zvolená funkce a plochá střecha s vpustmi zůstanou.
 */
function functionFor(model: Model, s: Slab, p: Omit<SlabUpdateParams, 'slabIds'>): SlabFunction {
  if (p.slabFunction) return p.slabFunction;
  const byType = s.slabFunction === model.slabTypes[s.typeId]?.slabFunction && s.slabFunction !== 'roof';
  return p.typeId && byType ? slabTypeOf(model, p.typeId).slabFunction : s.slabFunction;
}

export const slabUpdate = defineCommand<SlabUpdateParams>({
  name: 'slab.update',
  label: 'Vlastnosti desky',
  description:
    'Změní vybraným deskám typ (skladbu), horní líc nad podlažím (topOffset, mm), funkci ' +
    '(structure = nosná deska, floor = skladba podlahy; beze změny funkce ji výměna typu převezme z nového typu, ' +
    'byla-li výchozí) nebo stav. Obrys se nemění. Plochá střecha změněná na ' +
    'jinou funkci přijde o vpusti a kačírkový pás.',
  group: 'Deska',
  params: S.object(
    {
      slabIds: SLAB_IDS,
      typeId: S.id,
      topOffset: S.number('horní líc nad úrovní podlaží (mm)'),
      slabFunction: S.enumOf(SLAB_FUNCTIONS, 'funkce desky'),
      status: S.enumOf(STATUSES, 'stav'),
    },
    ['slabIds'],
  ),
  run(model, { slabIds, ...p }) {
    if (p.typeId) slabTypeOf(model, p.typeId);
    const out = slabIds.map((id) => {
      const s = slabOf(model, id);
      const slabFunction = functionFor(model, s, p);
      return { ...s, ...p, slabFunction, ifcClass: slabIfcClass(slabFunction) };
    });
    const r = withoutRoofParts(
      putElements(model, out),
      slabIds.filter((id) => slabOf(model, id).slabFunction === 'roof'),
    );
    return { model: r.model, ...(r.note && { notes: [r.note] }) };
  },
});

export const slabSetOutline = defineCommand<{ slabId: Id; outline: Vec2[] }>({
  name: 'slab.setOutline',
  label: 'Obrys desky',
  description:
    'Nahradí obrys desky novým mnohoúhelníkem (body v mm). Hrany se nesmí křížit. Vazby hran na stěny se ' +
    'určí znovu podle dotyku (vazba na místnost se nahradí); odpojené hrany zůstanou odpojené.',
  group: 'Deska',
  params: S.object({ slabId: S.id, outline: OUTLINE_SCHEMA }, ['slabId', 'outline']),
  run(model, p) {
    const s = slabOf(model, p.slabId);
    const next = reshaped(model, s, validOutline(p.outline));
    return { model: putElements(model, [next]) };
  },
});

export const slabMoveVertex = defineCommand<{ slabId: Id; index: number; point: Vec2 }>({
  name: 'slab.moveVertex',
  label: 'Posunout bod obrysu',
  description:
    'Přesune jeden bod obrysu desky (index od 0) do nového bodu; ostatní body stojí. Vazby hran na stěny ' +
    'se pak určí znovu podle dotyku.',
  group: 'Deska',
  params: S.object({ slabId: S.id, index: { type: 'integer', minimum: 0 }, point: S.point }, [
    'slabId',
    'index',
    'point',
  ]),
  run(model, p) {
    const s = slabOf(model, p.slabId);
    if (p.index >= s.outline.length) fail('invalid', `Obrys má jen ${s.outline.length} bodů`);
    const outline = s.outline.map((q, i) => (i === p.index ? p.point : q));
    const next = reshaped(model, s, validOutline(outline));
    return { model: putElements(model, [next]) };
  },
});

export const slabMove = defineCommand<{ slabIds: Id[]; vector: Vec2; copy?: boolean }>({
  name: 'slab.move',
  label: 'Posunout desku',
  description:
    'Posune desky o vektor v půdorysu (mm), i s otvory, které jsou jen v nich. copy = ponechat původní ' +
    'a vytvořit posunuté kopie (bez otvorů). Vazby hran na stěny se v novém místě určí znovu podle dotyku: ' +
    'hrana, která se stěny přestala dotýkat, se uvolní (upozornění), deska podle místnosti dostane vazby hran.',
  group: 'Deska',
  params: S.object({ slabIds: SLAB_IDS, vector: S.point, copy: { type: 'boolean' } }, ['slabIds', 'vector']),
  run(model, p, ctx) {
    const pairs = p.slabIds.map((id) => {
      const s = slabOf(model, id);
      const shift = (pts: readonly Vec2[]) => pts.map((q) => add(q, p.vector));
      const holes = s.holes?.map(shift);
      const detached = detachedSegments(s).map(([a, b]): [Vec2, Vec2] => [
        add(a, p.vector),
        add(b, p.vector),
      ]);
      const base = mappedDrainage({ ...s, ...(holes && { holes }) }, (q) => add(q, p.vector));
      const moved = reshaped(model, base, shift(s.outline), detached);
      return [id, p.copy ? { ...moved, id: ctx.newId() } : moved] as const;
    });
    const out = pairs.map(([, s]) => s);
    // Otvor, jehož všechny desky se posouvají, jde s nimi (patří jim); šachta přes jiné desky stojí.
    const ids = new Set(p.slabIds);
    const along = Object.values(model.slabOpenings).filter((o) => o.hostIds.every((h) => ids.has(h)));
    const shift = (q: Vec2) => add(q, p.vector);
    // Vpusti jdou s deskou; kopie desky dostane kopie vpustí (plocha-strecha P1).
    const m = p.copy
      ? pairs.reduce((acc, [id, c]) => copyDrains(acc, id, c.id, shift, ctx.newId), model)
      : carryDrains(putSlabOpenings(model, shiftOpenings(along, p.vector)), ids, shift);
    return { model: putElements(m, out), created: p.copy ? out.map((s) => s.id) : [] };
  },
});
