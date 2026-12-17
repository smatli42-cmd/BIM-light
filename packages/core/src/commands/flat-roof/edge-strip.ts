// Příkaz: kačírkový pás u okraje ploché střechy (plocha-strecha P4, Rozhodl Code P4 4). Šířka 0 pás zruší.
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { ensureMaterial } from '../wall-type/load.ts';
import { roofSlabOf } from './shared.ts';

export const slabSetEdgeStrip = defineCommand<{ slabId: Id; width: number; materialId?: Id }>({
  name: 'slab.setEdgeStrip',
  label: 'Kačírkový pás',
  description:
    'Pás u okraje ploché střechy (zelená střecha: kačírek podél atiky): width = šířka od okraje desky (mm), ' +
    '0 = pás zrušit; materialId = materiál pásu (chybí = kačírek z knihovny materiálů). Pás se kreslí ' +
    'v půdorysu, plochu pásu a vegetace vrátí slab.drainage (edgeStrip).',
  group: 'Plochá střecha',
  params: S.object(
    {
      slabId: S.id,
      width: S.number('šířka pásu (mm), 0 = zrušit', { minimum: 0 }),
      materialId: S.id,
    },
    ['slabId', 'width'],
  ),
  run(model, p, ctx) {
    const s = roofSlabOf(model, p.slabId);
    if (p.width <= 0) {
      const { edgeStrip: _e, ...rest } = s;
      return { model: putElements(model, [rest]) };
    }
    if (p.materialId && !model.materials[p.materialId])
      fail('not-found', `Materiál ${p.materialId} neexistuje`);
    const r = p.materialId
      ? { model, id: p.materialId }
      : s.edgeStrip
        ? { model, id: s.edgeStrip.materialId }
        : ensureMaterial(model, 'pebble', ctx.newId);
    const next = { ...s, edgeStrip: { width: p.width, materialId: r.id } };
    return { model: putElements(r.model, [next]) };
  },
});
