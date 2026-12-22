// Příkazy: úpravy otvoru v desce (D3) – obrys, posun bodu obrysu, posun a kopie. Desky stojí (základ 25).
import { add, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putSlabOpenings } from '../../model/update.ts';
import { pruneOutlineDimensions } from '../../dimension/outline-ref.ts';
import { copiedSlabOpening } from '../../slab-opening/copy.ts';
import type { SlabOpening } from '../../slab-opening/types.ts';
import { moveDormersByHoles } from '../dormer/move.ts';
import { S, type JsonSchema } from '../schema.ts';
import { OUTLINE_SCHEMA, validOutline } from '../slab/shared.ts';
import { defineCommand, fail } from '../types.ts';

export const slabOpeningOf = (m: Model, id: Id): SlabOpening =>
  m.slabOpenings[id] ?? fail('not-found', `Otvor v desce ${id} neexistuje`);

const IDS = { type: 'array', items: S.id, minItems: 1 } as JsonSchema;

export const slabOpeningSetOutline = defineCommand<{ openingId: Id; outline: Vec2[] }>({
  name: 'slabOpening.setOutline',
  label: 'Obrys otvoru v desce',
  description: 'Nahradí obrys otvoru v desce novým mnohoúhelníkem (body v mm). Hostitelské desky se nemění.',
  group: 'Otvor',
  params: S.object({ openingId: S.id, outline: OUTLINE_SCHEMA }, ['openingId', 'outline']),
  run(model, p) {
    const o = slabOpeningOf(model, p.openingId);
    return {
      model: pruneOutlineDimensions(putSlabOpenings(model, [{ ...o, outline: validOutline(p.outline) }])),
    };
  },
});

export const slabOpeningMoveVertex = defineCommand<{ openingId: Id; index: number; point: Vec2 }>({
  name: 'slabOpening.moveVertex',
  label: 'Posunout bod otvoru',
  description: 'Přesune jeden bod obrysu otvoru v desce (index od 0); ostatní body stojí.',
  group: 'Otvor',
  params: S.object({ openingId: S.id, index: { type: 'integer', minimum: 0 }, point: S.point }, [
    'openingId',
    'index',
    'point',
  ]),
  run(model, p) {
    const o = slabOpeningOf(model, p.openingId);
    if (p.index >= o.outline.length) fail('invalid', `Obrys má jen ${o.outline.length} bodů`);
    const outline = o.outline.map((q, i) => (i === p.index ? p.point : q));
    return {
      model: pruneOutlineDimensions(putSlabOpenings(model, [{ ...o, outline: validOutline(outline) }])),
    };
  },
});

/** Posunuté otvory (pro posun otvorů i s deskami). */
export const shiftOpenings = (ops: readonly SlabOpening[], v: Vec2): SlabOpening[] =>
  ops.map((o) => ({ ...o, outline: o.outline.map((q) => add(q, v)) }));

export const slabOpeningMove = defineCommand<{ openingIds: Id[]; vector: Vec2; copy?: boolean }>({
  name: 'slabOpening.move',
  label: 'Posunout otvor v desce',
  description:
    'Posune otvory v deskách o vektor (mm); copy = ponechat původní a vytvořit kopie. Kopie otvoru, který ' +
    'vyřízlo schodiště, je samostatný otvor (schodišti nepatří). Otvor vikýře posune celý vikýř.',
  group: 'Otvor',
  params: S.object({ openingIds: IDS, vector: S.point, copy: { type: 'boolean' } }, ['openingIds', 'vector']),
  run(model, p, ctx) {
    const all = p.openingIds.map((id) => slabOpeningOf(model, id));
    if (p.copy) {
      const copies = shiftOpenings(all, p.vector).map((o) => copiedSlabOpening(o, ctx.newId()));
      return { model: putSlabOpenings(model, copies), created: copies.map((o) => o.id) };
    }
    const r = moveDormersByHoles(model, p.openingIds, p.vector, ctx);
    const rest = all.filter((o) => r.rest.includes(o.id));
    return { model: putSlabOpenings(r.model, shiftOpenings(rest, p.vector)), created: [] };
  },
});
