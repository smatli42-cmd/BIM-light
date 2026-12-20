// Vytvořit blok z výběru (ED2; AutoCAD BLOCK, návrh Editor 2D -2, 3.2): vybraná 2D kresba (půdorys, řez,
// výkres, razítko i jiný blok) se zkopíruje do nového bloku tak, že bod vložení je počátek bloku. Původní
// kresba zůstane, kde byla (vložení symbolu až ED6).
import { CATEGORY, DIRECTION, symbolFields } from './symbol-fields.ts';
import type { SymbolDirection } from '../../block/types.ts';
import type { Block2D, BlockPurpose, BlockUnits } from '../../block/types.ts';
import { bakeDim, relinkCopies } from '../../drafting/dim2d-live.ts';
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
  category?: Id;
  direction?: SymbolDirection;
}>({
  name: 'block.fromSelection',
  label: 'Blok z výběru',
  description:
    'Vytvoří blok Editoru 2D z vybrané 2D kresby (AutoCAD BLOCK): draftIds, base = bod vložení v souřadnicích ' +
    'kresby (stane se počátkem bloku), name (výchozí „Symbol“), purpose (symbol), units (výchozí podle ' +
    'kresby: půdorys a řez model, výkres a razítko papír), u značky category a direction. Kresba zůstane, kde byla. Vrátí id bloku.',
  group: 'Editor 2D',
  params: S.object(
    {
      draftIds: { type: 'array', items: S.id, minItems: 1 },
      base: S.point,
      name: NAME,
      purpose: PURPOSE,
      units: UNITS,
      category: CATEGORY,
      direction: DIRECTION,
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
    Object.assign(b, symbolFields(model, b, p));
    const by = { x: -p.base.x, y: -p.base.y };
    const drafts = { ...model.drafts };
    const created = [b.id];
    const ids = new Map<string, string>();
    const copies = src.map((orig) => {
      const d = bakeDim(model, orig);
      const id = ctx.newId();
      created.push(id);
      ids.set(d.id, id);
      const shape = detachedShape(translateShape(d.shape, by));
      return { ...d, id, owner: { kind: 'block' as const, blockId: b.id }, shape, locked: false };
    });
    // Kóty 2D v symbolu měří kresbu symbolu, ne půdorys (kontrola rozdílu ED3/ED4).
    for (const c of relinkCopies(copies, ids)) drafts[c.id] = c;
    return { model: putBlock2D({ ...model, drafts }, b), created };
  },
});
