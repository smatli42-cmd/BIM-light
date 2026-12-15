// Příkazy pomocných kót razítka (pokyn uživatele 2026-12-13, jako kóty v rodině razítka v Revitu): vložit kótu
// mezi body kresby nebo okraje razítka, změnit číslo (posune navázané body – čára se posune nebo protáhne,
// obdélník roztáhne), smazat. Kóty jsou jen pomůcka editoru, na výkrese se nekreslí (sheet/block-dims.ts).
// Jádro kót je společné s blokem Editoru 2D (frame-dims.ts).
import type { Model } from '../../model/types.ts';
import type { BlockDim, BlockDimRef, TitleBlock } from '../../sheet/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { DIM_ORIENT, dimOf, dimRefSchema, newFrameDim, setFrameDimValue } from './frame-dims.ts';
import { blockOf } from './title-block.ts';

const REF = dimRefSchema(
  'nebo {kind:"edge", side} = okraj razítka (left / right k vodorovné, bottom / top ke svislé kótě)',
);

const putDims = (m: Model, b: TitleBlock, dims: Record<string, BlockDim>): Model => ({
  ...m,
  titleBlocks: { ...m.titleBlocks, [b.id]: { ...b, dims } },
});

export const titleBlockAddDim = defineCommand<{
  titleBlockId: string;
  orientation: BlockDim['orientation'];
  a: BlockDimRef;
  b: BlockDimRef;
  offset: number;
}>({
  name: 'titleBlock.addDim',
  label: 'Kóta v razítku',
  description:
    'Vloží do vlastního razítka pomocnou kótu mezi dva body kresby nebo okraje razítka (jen v editoru razítka, ' +
    'na výkrese se nekreslí). offset = poloha kótovací čáry (y u vodorovné, x u svislé, mm). Rozměr ukáže ' +
    'titleBlock.list › dims; titleBlock.setDimValue ho změní. Vrátí id kóty.',
  group: 'Výkresy',
  params: S.object(
    { titleBlockId: S.id, orientation: DIM_ORIENT, a: REF, b: REF, offset: { type: 'number' } },
    ['titleBlockId', 'orientation', 'a', 'b', 'offset'],
  ),
  examples: [
    {
      titleBlockId: 'TITLE_BLOCK_ID',
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: 'DRAFT_ID', vertex: 0 },
      offset: -5,
    },
  ],
  run(model, p, ctx) {
    const b = blockOf(model, p.titleBlockId);
    const d = newFrameDim(model, b, p, ctx.newId());
    return { model: putDims(model, b, { ...b.dims, [d.id]: d }), created: [d.id] };
  },
});

export const titleBlockSetDimValue = defineCommand<{ titleBlockId: string; dimId: string; value: number }>({
  name: 'titleBlock.setDimValue',
  label: 'Změnit kótu v razítku',
  description:
    'Nastaví rozměr kóty razítka (mm): posune druhý bod kóty (je-li zamčený – okraj, obrys razítka, draft.update › locked – první; oba zamčené = odmítne) – čára se posune nebo ' +
    'protáhne, obdélník se roztáhne celou hranou. Kóta mezi dvěma okraji = změň rozměr razítka (titleBlock.update).',
  group: 'Výkresy',
  params: S.object(
    { titleBlockId: S.id, dimId: S.id, value: S.number('rozměr v mm', { minimum: 0.1, maximum: 1000 }) },
    ['titleBlockId', 'dimId', 'value'],
  ),
  run(model, p) {
    const b = blockOf(model, p.titleBlockId);
    return { model: setFrameDimValue(model, b, dimOf(b, p.dimId), p.value) };
  },
});

export const titleBlockDeleteDim = defineCommand<{ titleBlockId: string; dimId: string }>({
  name: 'titleBlock.deleteDim',
  label: 'Smazat kótu v razítku',
  description: 'Smaže pomocnou kótu razítka; kresba razítka zůstane.',
  group: 'Výkresy',
  params: S.object({ titleBlockId: S.id, dimId: S.id }, ['titleBlockId', 'dimId']),
  run(model, p) {
    const b = blockOf(model, p.titleBlockId);
    const { [dimOf(b, p.dimId).id]: _gone, ...dims } = b.dims ?? {};
    return { model: putDims(model, b, dims) };
  },
});

export const TITLE_BLOCK_DIM_COMMANDS = [
  titleBlockAddDim,
  titleBlockSetDimValue,
  titleBlockDeleteDim,
] as const;
