// Duplikovat výkres místnosti (připomínka uživatele 2026-12-13, vzor Revit Duplicate View): kopie odkazu na
// místnost / stěnu se stejným nastavením (měřítko, styl, místní úpravy, posuny výřezů) pod názvem
// „<název> (2)“. Model (prvky ani povrchy) se nemění.
import type { Id } from '../../ids/index.ts';
import { fileBeside } from '../../view-folder/edit.ts';
import { S } from '../schema.ts';
import { copyName } from '../section/duplicate.ts';
import { defineCommand } from '../types.ts';
import { roomElevationOf } from './room-elevation.ts';

export const roomElevationDuplicate = defineCommand<{ roomElevationId: Id; name?: string }>({
  name: 'roomElevation.duplicate',
  label: 'Duplikovat rozvinutý pohled',
  description:
    'Kopie rozvinutého pohledu (výkresu obkladu) se stejnou místností / stěnou a nastavením: název ' +
    '„<název> (2)“ (nebo name). Vrátí id kopie.',
  group: 'Povrchy',
  params: S.object({ roomElevationId: S.id, name: { type: 'string' } }, ['roomElevationId']),
  run(model, p, ctx) {
    const src = roomElevationOf(model, p.roomElevationId);
    const taken = Object.values(model.roomElevations).map((e) => e.name);
    const copy = { ...src, id: ctx.newId(), name: p.name?.trim() || copyName(taken, src.name) };
    const m = { ...model, roomElevations: { ...model.roomElevations, [copy.id]: copy } };
    return {
      ...fileBeside(m, { kind: 'roomElevation', id: src.id }, copy.id),
      created: [copy.id],
    };
  },
});
