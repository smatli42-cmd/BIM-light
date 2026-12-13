// Příkazy pomocných kót razítka (pokyn uživatele 2026-12-13, jako kóty v rodině razítka v Revitu): vložit kótu
// mezi body kresby nebo okraje razítka, změnit číslo (posune navázané body – čára se posune nebo protáhne,
// obdélník roztáhne), smazat. Kóty jsou jen pomůcka editoru, na výkrese se nekreslí (sheet/block-dims.ts).
import { shapeVertices, translateShape, withVertex } from '../../drafting/transform.ts';
import type { DraftItem } from '../../drafting/types.ts';
import type { Model } from '../../model/types.ts';
import {
  blockDimPoints,
  blockDimValue,
  blockRefCoord,
  dimAxis,
  edgeFitsAxis,
} from '../../sheet/block-dims.ts';
import type { BlockDim, BlockDimRef, TitleBlock } from '../../sheet/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { blockOf } from './title-block.ts';

const REF: JsonSchema = {
  type: 'object',
  description:
    'odkaz: {kind:"draft", draftId, vertex} = úchyt 2D kresby razítka (čára 0 = začátek, 1 = konec; obdélník ' +
    'a lomená čára vrcholy po řadě), nebo {kind:"edge", side} = okraj razítka (left / right k vodorovné, ' +
    'bottom / top ke svislé kótě)',
  properties: {
    kind: { type: 'string', enum: ['draft', 'edge'] },
    draftId: S.id,
    vertex: { type: 'integer', minimum: 0 },
    side: { type: 'string', enum: ['left', 'right', 'bottom', 'top'] },
  },
  required: ['kind'],
};
const ORIENT: JsonSchema = {
  type: 'string',
  enum: ['horizontal', 'vertical'],
  description: 'horizontal = měří ve směru x, vertical = ve směru y',
};

const putDims = (m: Model, b: TitleBlock, dims: Record<string, BlockDim>): Model => ({
  ...m,
  titleBlocks: { ...m.titleBlocks, [b.id]: { ...b, dims } },
});

const dimOf = (b: TitleBlock, id: string): BlockDim =>
  b.dims?.[id] ?? fail('not-found', `Kóta ${id} v razítku není`);

function checkRef(m: Model, b: TitleBlock, r: BlockDimRef, axis: 'x' | 'y'): BlockDimRef {
  const ref: BlockDimRef =
    r.kind === 'edge'
      ? { kind: 'edge', side: r.side }
      : { kind: 'draft', draftId: r.draftId, vertex: r.vertex ?? 0 };
  if (ref.kind === 'edge' && !edgeFitsAxis(ref.side, axis))
    fail('invalid', `Okraj ${ref.side} se ke ${axis === 'x' ? 'vodorovné' : 'svislé'} kótě nehodí`);
  if (blockRefCoord(m, b, ref, axis) === null)
    fail('not-found', 'Odkaz kóty nemíří na bod kresby tohoto razítka');
  return ref;
}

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
  params: S.object({ titleBlockId: S.id, orientation: ORIENT, a: REF, b: REF, offset: { type: 'number' } }, [
    'titleBlockId',
    'orientation',
    'a',
    'b',
    'offset',
  ]),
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
    const axis = p.orientation === 'horizontal' ? 'x' : 'y';
    const d: BlockDim = {
      id: ctx.newId(),
      orientation: p.orientation,
      a: checkRef(model, b, p.a, axis),
      b: checkRef(model, b, p.b, axis),
      offset: p.offset,
    };
    if ((blockDimValue(model, b, d) ?? 0) < 0.1) fail('invalid', 'Oba body kóty leží na stejné souřadnici');
    return { model: putDims(model, b, { ...b.dims, [d.id]: d }), created: [d.id] };
  },
});

/** Tvary z bodů: posouvají se úchyty na souřadnici; ostatní (oblouk, kružnice, text, popiska) se posunou celé. */
const POINT_SHAPES = new Set(['line', 'polyline', 'hatch']);

/** Posune po ose všechny úchyty položky, které leží na souřadnici `from` (obdélník se roztáhne celou hranou). */
function moveDraftCoord(d: DraftItem, axis: 'x' | 'y', from: number, by: number): DraftItem {
  if (d.locked) fail('lock-violation', '2D kresba je zamčená – kóta ji neposune');
  if (!POINT_SHAPES.has(d.shape.kind))
    return { ...d, shape: translateShape(d.shape, axis === 'x' ? { x: by, y: 0 } : { x: 0, y: by }) };
  let shape = d.shape;
  shapeVertices(d.shape).forEach((v, i) => {
    if (Math.abs(v[axis] - from) < 0.01) shape = withVertex(shape, i, { ...v, [axis]: v[axis] + by });
  });
  return { ...d, shape };
}

/** Posune kóta tento konec? Okraj razítka a zamčená kresba (i obrys) stojí (Revit: připnutý prvek). */
const movable = (m: Model, r: BlockDimRef): boolean => r.kind === 'draft' && !m.drafts[r.draftId]?.locked;

function moveRef(m: Model, b: TitleBlock, r: BlockDimRef, axis: 'x' | 'y', by: number): Model {
  if (r.kind === 'edge') return m;
  const d = m.drafts[r.draftId];
  const from = blockRefCoord(m, b, r, axis);
  if (!d || from === null) return m;
  return { ...m, drafts: { ...m.drafts, [d.id]: moveDraftCoord(d, axis, from, by) } };
}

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
    const d = dimOf(b, p.dimId);
    const pts = blockDimPoints(model, b, d) ?? fail('invalid', 'Kóta míří na smazanou kresbu');
    const axis = dimAxis(d);
    const now = pts[1][axis] - pts[0][axis];
    const by = (now < 0 ? -p.value : p.value) - now;
    if (Math.abs(by) < 1e-6) fail('invalid', 'Kóta už má tento rozměr');
    if (Math.abs(now) < 0.1) fail('invalid', 'Kóta má nulový rozměr – smaž ji a okótuj jiné body');
    if (movable(model, d.b)) return { model: moveRef(model, b, d.b, axis, by) };
    if (movable(model, d.a)) return { model: moveRef(model, b, d.a, axis, -by) };
    if (d.a.kind === 'edge' && d.b.kind === 'edge')
      return fail('invalid', 'Kóta mezi okraji razítka – změň rozměr razítka (titleBlock.update)');
    return fail(
      'lock-violation',
      'Oba konce kóty jsou zamčené (okraj nebo obrys razítka, zamčená kresba) – odemkni kresbu, kterou má kóta posunout',
    );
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
