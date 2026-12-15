// Příkaz Odsadit 2D kresbu (ED1; AutoCAD OFFSET): nová položka rovnoběžně / soustředně o vzdálenost na stranu
// bodu, nebo bodem `through`. Vlastnosti z originálu, jeden krok Zpět. Logika v drafting/ops/offset.ts.
import { offsetShape, offsetThrough } from '../../drafting/ops/offset.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { addLike, editableDraft } from './ops-shared.ts';

interface Params {
  id: Id;
  distance?: number;
  side?: Vec2;
  through?: Vec2;
}

export const draftOffset = defineCommand<Params>({
  name: 'draft.offset',
  label: 'Odsadit 2D kresbu',
  description:
    'Odsadí položku 2D kresby (AutoCAD OFFSET): čára → rovnoběžka, oblouk a kružnice → soustředné, křivka ' +
    '(i s oblouky, uzavřená) jako celek s ostrými rohy. distance (mm) + side = bod na straně, kam odsadit; ' +
    'nebo through = bod, kterým nová položka projde. Vlastnosti z originálu. Vrací id nové položky.',
  group: 'Kresba 2D',
  params: S.object(
    {
      id: S.id,
      distance: { type: 'number', description: 'vzdálenost odsazení (mm, > 0)' },
      side: { ...S.point, description: 'bod na straně, kam odsadit' },
      through: { ...S.point, description: 'odsadit bodem (místo distance + side)' },
    },
    ['id'],
  ),
  run(model, p, ctx) {
    const d = model.drafts[p.id] ? editableDraft(model, p.id) : fail('not-found', 'Položka neexistuje');
    let shape;
    if (p.through) shape = offsetThrough(d.shape, p.through);
    else if (p.distance !== undefined && p.side) shape = offsetShape(d.shape, p.distance, p.side);
    else return fail('invalid-params', 'Zadej distance + side, nebo through');
    const r = addLike(model, d, shape, ctx);
    return { model: r.model, created: [r.id] };
  },
});
