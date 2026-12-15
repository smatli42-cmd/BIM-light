// Jádro kót rámu (razítko nebo blok Editoru 2D, ED2): kontrola odkazu, nová kóta, změna čísla (posune
// navázanou kresbu – čára se posune nebo protáhne, obdélník roztáhne celou hranou). Stejné pro razítko i blok.
import { shapeVertices, translateShape, withVertex } from '../../drafting/transform.ts';
import type { DraftItem } from '../../drafting/types.ts';
import type { Model } from '../../model/types.ts';
import {
  blockDimPoints,
  blockDimValue,
  blockRefCoord,
  dimAxis,
  edgeFitsAxis,
  isBlock2D,
  type DimFrame,
} from '../../sheet/block-dims.ts';
import type { BlockDim, BlockDimRef } from '../../sheet/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const DIM_ORIENT: JsonSchema = {
  type: 'string',
  enum: ['horizontal', 'vertical'],
  description: 'horizontal = měří ve směru x, vertical = ve směru y',
};

/** Odkaz kóty pro AI: `what` = popis rámu (okraj razítka / bod vložení bloku). */
export const dimRefSchema = (what: string): JsonSchema => ({
  type: 'object',
  description:
    'odkaz: {kind:"draft", draftId, vertex} = úchyt 2D kresby (čára 0 = začátek, 1 = konec; obdélník ' +
    `a lomená čára vrcholy po řadě), ${what}`,
  properties: {
    kind: { type: 'string', enum: ['draft', 'edge', 'base'] },
    draftId: S.id,
    vertex: { type: 'integer', minimum: 0 },
    side: { type: 'string', enum: ['left', 'right', 'bottom', 'top'] },
  },
  required: ['kind'],
});

export const dimOf = (b: DimFrame, id: string): BlockDim =>
  b.dims?.[id] ?? fail('not-found', `Kóta ${id} v ${isBlock2D(b) ? 'bloku' : 'razítku'} není`);

function checkRef(m: Model, b: DimFrame, r: BlockDimRef, axis: 'x' | 'y'): BlockDimRef {
  const ref: BlockDimRef =
    r.kind === 'edge'
      ? { kind: 'edge', side: r.side }
      : r.kind === 'base'
        ? { kind: 'base' }
        : { kind: 'draft', draftId: r.draftId, vertex: r.vertex ?? 0 };
  if (ref.kind === 'edge' && !edgeFitsAxis(ref.side, axis))
    fail('invalid', `Okraj ${ref.side} se ke ${axis === 'x' ? 'vodorovné' : 'svislé'} kótě nehodí`);
  if (blockRefCoord(m, b, ref, axis) === null)
    fail('not-found', 'Odkaz kóty nemíří na bod kresby tohoto razítka nebo bloku');
  return ref;
}

/** Nová kóta rámu po kontrole odkazů. */
export function newFrameDim(
  m: Model,
  b: DimFrame,
  p: { orientation: BlockDim['orientation']; a: BlockDimRef; b: BlockDimRef; offset: number },
  id: string,
): BlockDim {
  const axis = p.orientation === 'horizontal' ? 'x' : 'y';
  const d: BlockDim = {
    id,
    orientation: p.orientation,
    a: checkRef(m, b, p.a, axis),
    b: checkRef(m, b, p.b, axis),
    offset: p.offset,
  };
  if ((blockDimValue(m, b, d) ?? 0) < 0.1) fail('invalid', 'Oba body kóty leží na stejné souřadnici');
  return d;
}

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

/** Posune kóta tento konec? Okraj razítka, bod vložení a zamčená kresba stojí (Revit: připnutý prvek). */
const movable = (m: Model, r: BlockDimRef): boolean => r.kind === 'draft' && !m.drafts[r.draftId]?.locked;

function moveRef(m: Model, b: DimFrame, r: BlockDimRef, axis: 'x' | 'y', by: number): Model {
  if (r.kind !== 'draft') return m;
  const d = m.drafts[r.draftId];
  const from = blockRefCoord(m, b, r, axis);
  if (!d || from === null) return m;
  return { ...m, drafts: { ...m.drafts, [d.id]: moveDraftCoord(d, axis, from, by) } };
}

/** Model s rozměrem kóty `value` (mm): posune druhý konec, je-li zamčený první; oba pevné = odmítne. */
export function setFrameDimValue(m: Model, b: DimFrame, d: BlockDim, value: number): Model {
  const pts = blockDimPoints(m, b, d) ?? fail('invalid', 'Kóta míří na smazanou kresbu');
  const axis = dimAxis(d);
  const now = pts[1][axis] - pts[0][axis];
  const by = (now < 0 ? -value : value) - now;
  if (Math.abs(by) < 1e-6) fail('invalid', 'Kóta už má tento rozměr');
  if (Math.abs(now) < 0.1) fail('invalid', 'Kóta má nulový rozměr – smaž ji a okótuj jiné body');
  if (movable(m, d.b)) return moveRef(m, b, d.b, axis, by);
  if (movable(m, d.a)) return moveRef(m, b, d.a, axis, -by);
  if (d.a.kind === 'edge' && d.b.kind === 'edge')
    return fail('invalid', 'Kóta mezi okraji razítka – změň rozměr razítka (titleBlock.update)');
  return fail(
    'lock-violation',
    'Oba konce kóty jsou pevné (okraj nebo obrys razítka, bod vložení, zamčená kresba) – odemkni kresbu, kterou má kóta posunout',
  );
}
