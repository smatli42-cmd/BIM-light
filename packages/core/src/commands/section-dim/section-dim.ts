// Příkazy délkové kóty v řezu (Revit / Archicad: kóta v řezu): vložení mezi dvě úrovně (svislá) nebo dva
// boky prvků (vodorovná), posun kótovací čáry, zámek. Mazání jako u výškových kót (levelDim.delete,
// selection.delete levelDimIds). Undo jako vše.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { isSideRef, type SectionDimension, type SectionDimRef } from '../../section-dim/types.ts';
import { sectionRefCoord } from '../../section-dim/value.ts';
import { sectionAnnotationLayer } from '../section/annotation-layer.ts';
import { REF } from '../level-dim/level-dim.ts';
import { S, type JsonSchema } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';

const DIM_REF: JsonSchema = {
  oneOf: [
    ...(REF.oneOf ?? []),
    S.object(
      {
        kind: { type: 'string', enum: ['side'] },
        elementId: S.id,
        side: S.enumOf(
          ['left', 'right', 'axis', 'draft', 'point', 'edge', 'back'],
          'bok (axis = osa trámu, draft = bod 2D kresby řezu, point = vrchol obrysu dílce boardId, edge / back = ' +
            'viditelná hrana / zadní strana kaslíku, elementId = řez detailu podhledu)',
        ),
        vertex: {
          type: 'integer',
          minimum: 0,
          description: 'side draft: úchyt kresby podle draft.list; side point: vrchol obrysu dílce',
        },
        boardId: {
          ...S.id,
          description:
            'hrana dílce skříně nebo lamely (slat:l1:3): elementId = skříň, side left / right / axis / point',
        },
      },
      ['kind', 'elementId', 'side'],
    ),
  ],
  description:
    'odkaz kóty: úroveň jako u výškové kóty (storey / edge / terrain – svislá kóta), nebo { kind: "side", ' +
    'elementId, side: "left" | "right" } = levý / pravý okraj stěny či desky na výkrese řezu (vodorovná); s boardId levá / pravá ' +
    'hrana dílce skříně (elementId = skříň; cíle sectionDim.sides)',
};

const dimOf = (m: Model, id: Id): SectionDimension =>
  m.sectionDims[id] ?? fail('not-found', `Kóta v řezu ${id} neexistuje`);

function put(m: Model, d: SectionDimension): Model {
  const s = sectionOf(m, d.sectionId);
  for (const r of [d.a, d.b]) {
    const id = r.kind === 'draft' ? r.draftId : r.kind === 'side' && r.side === 'draft' ? r.elementId : null;
    const owner = id ? m.drafts?.[id]?.owner : undefined;
    if (owner && !(owner.kind === 'section' && owner.sectionId === s.id))
      fail('invalid', 'Bod 2D kresby patří jinému výkresu než kóta');
  }
  if (sectionRefCoord(m, s, d.a) === null || sectionRefCoord(m, s, d.b) === null)
    fail('not-found', 'Kótovaný prvek ani úroveň v řezu není');
  return { ...m, sectionDims: { ...m.sectionDims, [d.id]: d } };
}

/** Poloha čáry: zadaná, nebo převzatá z rovnoběžné kóty téhož řezu (alignWith). */
function lineOffset(m: Model, p: { sectionId: Id; a: SectionDimRef; offset?: number; alignWith?: Id }) {
  if (p.alignWith === undefined)
    return p.offset ?? fail('invalid', 'Chybí offset (poloha kótovací čáry) nebo alignWith');
  const e = dimOf(m, p.alignWith);
  const vertical = !isSideRef(p.a);
  if (e.sectionId !== p.sectionId || (e.orientation === 'vertical') !== vertical)
    fail('invalid', 'Zarovnat jde jen na rovnoběžnou kótu téhož řezu');
  return e.offset;
}

export const sectionDimCreate = defineCommand<{
  sectionId: Id;
  a: SectionDimRef;
  b: SectionDimRef;
  chain?: SectionDimRef[];
  offset?: number;
  alignWith?: Id;
  annotationLayerId?: Id;
}>({
  name: 'sectionDim.create',
  label: 'Kóta v řezu',
  description:
    'Vloží délkovou kótu do řezu nebo pohledu: a, b = dvě úrovně (svislá kóta výšek) nebo dva boky prvků ' +
    '(vodorovná kóta po výkrese); chain = další odkazy téhož směru → řetězová kóta (a–b, b–chain[0], …) ' +
    'jedním krokem Zpět; offset = poloha kótovací čáry (u svislé u v mm po výkrese, u vodorovné z v mm), ' +
    'nebo alignWith = id rovnoběžné kóty téhož řezu, na jejíž přímku se čára zarovná (kóty 3). ' +
    'Hodnota se počítá z modelu (dotaz sectionDim.list), cíle viz levelDim.targets (kromě layer, terrainMark a ground) a sectionDim.sides.',
  group: 'Kóta',
  params: S.object(
    {
      sectionId: S.id,
      a: DIM_REF,
      b: DIM_REF,
      chain: { type: 'array', items: DIM_REF, description: 'další odkazy řetězové kóty' },
      offset: S.number('mm'),
      alignWith: S.id,
      annotationLayerId: S.id,
    },
    ['sectionId', 'a', 'b'],
  ),
  run(model, p, ctx) {
    const refs = [p.a, p.b, ...(p.chain ?? [])];
    if (refs.some((r) => isSideRef(r) !== isSideRef(p.a)))
      fail('invalid', 'Kóta spojuje dvě úrovně, nebo dva boky prvků');
    const offset = lineOffset(model, p);
    const layer = sectionAnnotationLayer(model, model.sections[p.sectionId], p.annotationLayerId);
    let m = model;
    const created: Id[] = [];
    for (let i = 1; i < refs.length; i++) {
      const d: SectionDimension = {
        id: ctx.newId(),
        sectionId: p.sectionId,
        orientation: isSideRef(p.a) ? 'horizontal' : 'vertical',
        a: refs[i - 1] as SectionDimRef,
        b: refs[i] as SectionDimRef,
        offset,
        annotationLayerId: layer,
        locked: false,
      };
      m = put(m, d);
      created.push(d.id);
    }
    return { model: m, created };
  },
});

export const sectionDimUpdate = defineCommand<{
  dimId: Id;
  offset?: number;
  textShift?: number;
  locked?: boolean;
}>({
  name: 'sectionDim.update',
  label: 'Upravit kótu v řezu',
  description:
    'Posune kótovací čáru (offset v mm) nebo číslo po kótovací čáře (textShift = mm od středu, + doprava a nahoru, ' +
    '0 = zpět doprostřed), nebo zamkne / odemkne kótu. Zamčenou nejde posunout.',
  group: 'Kóta',
  params: S.object(
    { dimId: S.id, offset: S.number('mm'), textShift: S.number('mm od středu'), locked: { type: 'boolean' } },
    ['dimId'],
  ),
  run(model, p) {
    const d = dimOf(model, p.dimId);
    if (d.locked && (p.offset !== undefined || p.textShift !== undefined))
      fail('lock-violation', 'Kóta je zamčená');
    const { textShift: old, ...rest } = d;
    const shift = p.textShift ?? old ?? 0;
    const text = Math.abs(shift) > 1e-6 ? { textShift: shift } : {};
    return {
      model: put(model, { ...rest, ...text, offset: p.offset ?? d.offset, locked: p.locked ?? d.locked }),
    };
  },
});
