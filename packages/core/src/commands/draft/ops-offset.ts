// Příkaz Odsadit 2D kresbu (ED1; AutoCAD OFFSET): nová položka rovnoběžně / soustředně o vzdálenost na stranu
// bodu, nebo bodem `through`. Víc položek (výběr předem, připomínka uživatele 2026-12-15) se odsadí o stejnou
// vzdálenost ke stejnému bodu; u `through` je vzdálenost od první. Vlastnosti z originálu, jeden krok Zpět.
import { distanceToShape, offsetShape, offsetThrough } from '../../drafting/ops/offset.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { addLike, editableDraft, sameOwner } from './ops-shared.ts';

interface Params {
  id?: Id;
  ids?: Id[];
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
    'nebo through = bod, kterým nová položka projde. ids = víc položek najednou (stejná vzdálenost ke ' +
    'stejnému bodu; u through vzdálenost od první). Vlastnosti z originálu. Vrací id nových položek.',
  group: 'Kresba 2D',
  params: S.object(
    {
      id: S.id,
      ids: { type: 'array', items: S.id, minItems: 1, description: 'víc položek najednou (místo id)' },
      distance: { type: 'number', description: 'vzdálenost odsazení (mm, > 0)' },
      side: { ...S.point, description: 'bod na straně, kam odsadit' },
      through: { ...S.point, description: 'odsadit bodem (místo distance + side)' },
    },
    [],
  ),
  run(model, p, ctx) {
    const ids = p.ids ?? (p.id ? [p.id] : fail('invalid-params', 'Zadej id nebo ids'));
    const items = ids.map((id) =>
      model.drafts[id] ? editableDraft(model, id) : fail('not-found', `Položka ${id} neexistuje`),
    );
    sameOwner(items);
    const [first] = items;
    if (!first) return fail('invalid-params', 'Zadej id nebo ids');
    let distance = p.distance;
    let side = p.side;
    if (p.through && items.length === 1) distance = undefined;
    else if (p.through) [distance, side] = [distanceToShape(first.shape, p.through), p.through];
    const through = p.through;
    if (!through && (distance === undefined || !side))
      return fail('invalid-params', 'Zadej distance + side, nebo through');
    let m = model;
    const created: Id[] = [];
    for (const d of items) {
      let shape;
      if (distance !== undefined && side) shape = offsetShape(d.shape, distance, side);
      else if (through) shape = offsetThrough(d.shape, through);
      else return fail('invalid-params', 'Zadej distance + side, nebo through');
      const r = addLike(m, d, shape, ctx);
      m = r.model;
      created.push(r.id);
    }
    return { model: m, created };
  },
});
