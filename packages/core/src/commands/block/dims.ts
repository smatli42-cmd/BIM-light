// Kóty bloku Editoru 2D (ED2, návrh -2, 4.3): k bodům kresby a k bodu vložení. V Editoru 2D je každá kóta
// řídicí – nové číslo posune navázanou kresbu (jádro společné s kótami razítka, frame-dims.ts).
import type { Block2D } from '../../block/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { BlockDim, BlockDimRef } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { DIM_ORIENT, dimOf, dimRefSchema, newFrameDim, setFrameDimValue } from '../sheet/frame-dims.ts';
import { blockOf2D, putBlock2D } from './shared.ts';

const REF = dimRefSchema('nebo {kind:"base"} = bod vložení bloku');

const withDims = (m: Model, b: Block2D, dims: Record<string, BlockDim>): Model =>
  putBlock2D(m, { ...b, dims });

export const blockAddDim = defineCommand<{
  blockId: Id;
  orientation: BlockDim['orientation'];
  a: BlockDimRef;
  b: BlockDimRef;
  offset: number;
}>({
  name: 'block.addDim',
  label: 'Kóta v bloku',
  description:
    'Vloží do bloku Editoru 2D lineární kótu mezi dva body kresby nebo bod vložení (a / b). offset = poloha ' +
    'kótovací čáry (y u vodorovné, x u svislé, mm bloku). Rozměr ukáže block.get › dims; block.setDimValue ' +
    'ho změní (kóta je řídicí). Vrátí id kóty.',
  group: 'Editor 2D',
  params: S.object({ blockId: S.id, orientation: DIM_ORIENT, a: REF, b: REF, offset: { type: 'number' } }, [
    'blockId',
    'orientation',
    'a',
    'b',
    'offset',
  ]),
  examples: [
    {
      blockId: 'BLOCK_ID',
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: 'DRAFT_ID', vertex: 1 },
      offset: -10,
    },
  ],
  run(model, p, ctx) {
    const b = blockOf2D(model, p.blockId);
    const d = newFrameDim(model, b, p, ctx.newId());
    return { model: withDims(model, b, { ...b.dims, [d.id]: d }), created: [d.id] };
  },
});

export const blockSetDimValue = defineCommand<{ blockId: Id; dimId: Id; value: number }>({
  name: 'block.setDimValue',
  label: 'Změnit kótu v bloku',
  description:
    'Nastaví rozměr kóty bloku (mm): posune druhý bod kóty (bod vložení a zamčená kresba stojí – pak první) – ' +
    'čára se posune nebo protáhne, obdélník se roztáhne celou hranou.',
  group: 'Editor 2D',
  params: S.object(
    { blockId: S.id, dimId: S.id, value: S.number('rozměr v mm', { minimum: 0.1, maximum: 100000 }) },
    ['blockId', 'dimId', 'value'],
  ),
  run(model, p) {
    const b = blockOf2D(model, p.blockId);
    return { model: setFrameDimValue(model, b, dimOf(b, p.dimId), p.value) };
  },
});

export const blockDeleteDim = defineCommand<{ blockId: Id; dimId: Id }>({
  name: 'block.deleteDim',
  label: 'Smazat kótu v bloku',
  description: 'Smaže kótu bloku Editoru 2D; kresba zůstane.',
  group: 'Editor 2D',
  params: S.object({ blockId: S.id, dimId: S.id }, ['blockId', 'dimId']),
  run(model, p) {
    const b = blockOf2D(model, p.blockId);
    const { [dimOf(b, p.dimId).id]: _gone, ...dims } = b.dims ?? {};
    return { model: withDims(model, b, dims) };
  },
});
