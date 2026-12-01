// Příkaz Vložit podlaží nad / pod vybrané (správa podlaží, vzor Archicad Nastavení podlaží – Insert Above /
// Below, Revit Levels). Pravidla posunu a přečíslování vršků jsou v model/storey-stack.ts, číslování názvů
// v model/storey-names.ts. Vznikne i pracovní okno nového podlaží.
import type { Id } from '../../ids/index.ts';
import { autoStoreyName, renumberStoreys } from '../../model/storey-names.ts';
import { insertStorey, planInsert, type InsertWhere } from '../../model/storey-stack.ts';
import { storeysOf } from '../../model/storeys.ts';
import type { Model, Storey } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import type { CommandContext } from '../types.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { storeyWorkingView } from './storey.ts';

export interface InsertParams {
  storeyId: Id;
  where: InsertWhere;
  height?: number;
  name?: string;
}

/** Vloží podlaží; vrací model, nové podlaží a jeho pracovní okno. */
export function runInsert(
  model: Model,
  p: InsertParams,
  ctx: CommandContext,
): { model: Model; ids: [Id, Id] } {
  const ref = storeyOf(model, p.storeyId);
  const height = p.height ?? ref.height;
  const plan = planInsert(storeysOf(model, ref.buildingId), ref, p.where, height);
  const storey: Storey = {
    id: ctx.newId(),
    // Dočasný automatický název; přečíslování mu dá správné číslo.
    name: p.name?.trim() || autoStoreyName(1),
    buildingId: ref.buildingId,
    elevation: plan.elevation,
    height,
  };
  const view = storeyWorkingView(model, storey, ctx.newId());
  const m = renumberStoreys(putView(insertStorey(model, storey, plan), view), ref.buildingId);
  return { model: m, ids: [storey.id, view.id] };
}

export const storeyInsert = defineCommand<InsertParams>({
  name: 'storey.insert',
  label: 'Vložit podlaží',
  description:
    'Vloží nové podlaží nad (where = above) nebo pod (below) podlaží storeyId, výška height (mm, výchozí jako ' +
    'storeyId), název name (bez něj automaticky 1.NP / 1.PP). Nad ±0,000 se podlaží nad místem vložení ' +
    'posunou nahoru o výšku nového; pod podlažím na ±0,000 nebo pod podzemním roste budova dolů (1.PP, ' +
    '2.PP). Automatické názvy se přečíslují, ruční zůstanou. Vršky stěn a místností vázané „podlaží + N“ ' +
    'míří dál na stejné podlaží. Vrací [id podlaží, id pracovního okna].',
  group: 'Projekt',
  params: S.object(
    {
      storeyId: S.id,
      where: S.enumOf(['above', 'below'], 'above = nad, below = pod'),
      height: S.number('mm', { exclusiveMinimum: 0 }),
      name: { type: 'string' },
    },
    ['storeyId', 'where'],
  ),
  run(model, p, ctx) {
    const r = runInsert(model, p, ctx);
    return { model: r.model, created: r.ids };
  },
});
