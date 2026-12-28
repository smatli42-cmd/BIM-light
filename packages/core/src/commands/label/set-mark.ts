// Přepis označení z popisky (docs/navrh-editor-popisek.md 4 a P5): mění se označení prvku, ne text popisky, takže
// nové označení ukážou všechny výkresy i výkazy. Kontrola duplicit je stejná jako u příkazů jednotlivých druhů.
import { isListed } from '../../fixture/listed.ts';
import { itemTypeUpdate } from '../item/types.ts';
import type { Id } from '../../ids/index.ts';
import { labeledElement } from '../../label/subject.ts';
import { findWall } from '../../wall/queries.ts';
import { furnitureSetMark } from '../furniture/marks.ts';
import { footingTypeUpdate } from '../footing/type.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { wallTypeSetMark } from '../wall-type/properties.ts';
import { openingSetTag } from '../window/tags.ts';
import { GROUP } from './params.ts';

export const labelSetMark = defineCommand<{ labelId?: Id; elementId?: Id; mark: string }>({
  name: 'label.setMark',
  label: 'Přepsat označení v popisce',
  description:
    'Přepíše označení prvku, který popiska labelId (nebo přímo elementId) popisuje: skříň a předmět (jako ' +
    'furniture.setMark), okno a dveře (opening.setTag), u stěny značku jejího typu – změní se u všech stěn toho ' +
    'typu (wallType.setMark), stejně u základu (footingType.update) a zařizovacího předmětu (itemType.update). Text popisky se neukládá, nové označení ukážou všechny výkresy a výkazy. Obsazené ' +
    'označení se odmítne; prázdné mark = zase automaticky (stěna ho mít musí).',
  group: GROUP,
  params: S.object(
    { labelId: S.id, elementId: S.id, mark: { type: 'string', description: 'nové označení (A12, O05, S1)' } },
    ['mark'],
  ),
  run(model, p, ctx) {
    if (!p.labelId === !p.elementId) fail('invalid-params', 'Zadej labelId, nebo elementId');
    const id = p.elementId ?? labeledElement(model, p.labelId as Id);
    if (!id) return fail('not-found', `Popiska prvku ${p.labelId} neexistuje`);
    if (model.openings[id] || model.slabOpenings[id])
      return openingSetTag.run(model, { openingId: id, tag: p.mark.trim() || null }, ctx);
    const wall = findWall(model, id);
    if (wall) return wallTypeSetMark.run(model, { typeId: wall.typeId, mark: p.mark }, ctx);
    const footing = model.footings[id];
    if (footing) {
      const mark = p.mark.trim() || fail('invalid', 'Typ základu musí mít označení');
      const { mark: _own, ...plain } = footing;
      const m = { ...model, footings: { ...model.footings, [id]: plain } };
      return footingTypeUpdate.run(m, { typeId: footing.typeId, mark }, ctx);
    }
    // Zařizovací předmět má označení typu, stejné pro všechny jeho kusy.
    const item = model.items[id];
    if (item && isListed(model, item))
      return itemTypeUpdate.run(model, { typeId: item.typeId, mark: p.mark }, ctx);
    return furnitureSetMark.run(model, { elementId: id, mark: p.mark }, ctx);
  },
});
