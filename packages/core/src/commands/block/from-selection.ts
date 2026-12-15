// Vytvořit blok z výběru (ED2; AutoCAD BLOCK, návrh Editor 2D -2, 3.2): vybraná 2D kresba (půdorys, řez,
// výkres, razítko i jiný blok) se zkopíruje do nového bloku tak, že bod vložení je počátek bloku. Původní
// kresba zůstane, kde byla (vložení symbolu až ED6).
import type { Block2D, BlockPurpose, BlockUnits } from '../../block/types.ts';
import { translateShape } from '../../drafting/transform.ts';
import { isPaperOwner, type DraftItem } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { draftOf } from '../draft/shared.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { detachedShape, freeBlockName, NAME, PURPOSE, putBlock2D, UNITS } from './shared.ts';

/** Jednotky podle vlastníka kresby: papír (výkres, razítko) = papír, půdorys a řez = model. */
function unitsOf(m: Model, d: DraftItem): BlockUnits {
  if (d.owner.kind === 'block') return m.blocks[d.owner.blockId]?.units ?? 'paper';
  return isPaperOwner(d.owner) ? 'paper' : 'model';
}

export const blockFromSelection = defineCommand<{
  draftIds: Id[];
  base: Vec2;
  name?: string;
  purpose?: BlockPurpose;
  units?: BlockUnits;
}>({
  name: 'block.fromSelection',
  label: 'Blok z výběru',
  description:
    'Vytvoří blok Editoru 2D z vybrané 2D kresby (AutoCAD BLOCK): draftIds, base = bod vložení v souřadnicích ' +
    'kresby (stane se počátkem bloku), name (výchozí „Symbol“), purpose (symbol), units (výchozí podle ' +
    'kresby: půdorys a řez model, výkres a razítko papír). Kresba zůstane, kde byla. Vrátí id bloku.',
  group: 'Editor 2D',
  params: S.object(
    {
      draftIds: { type: 'array', items: S.id, minItems: 1 },
      base: S.point,
      name: NAME,
      purpose: PURPOSE,
      units: UNITS,
    },
    ['draftIds', 'base'],
  ),
  run(model, p, ctx) {
    const src = p.draftIds.map((id) => draftOf(model, id));
    const b: Block2D = {
      id: ctx.newId(),
      name: freeBlockName(model, p.name?.trim() || 'Symbol'),
      purpose: p.purpose ?? 'symbol',
      units: p.units ?? unitsOf(model, src[0] as DraftItem),
      base: { x: 0, y: 0 },
    };
    const by = { x: -p.base.x, y: -p.base.y };
    const drafts = { ...model.drafts };
    const created = [b.id];
    for (const d of src) {
      const id = ctx.newId();
      created.push(id);
      const shape = detachedShape(translateShape(d.shape, by));
      drafts[id] = { ...d, id, owner: { kind: 'block', blockId: b.id }, shape, locked: false };
    }
    return { model: putBlock2D({ ...model, drafts }, b), created };
  },
});
