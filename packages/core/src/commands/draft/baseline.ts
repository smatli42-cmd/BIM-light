// Příkaz: srovnat texty půdorysu účařím (standard ručního kreslení 2.9, etapa RK7) – totéž, co přichycení při tažení.
import { textBaseline } from '../../drafting/text.ts';
import type { DraftItem } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { aboveLineShift } from '../../snap/text-rows.ts';
import { moveSelection } from '../../transform/registry.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { draftOf } from './shared.ts';

type TextShape = Extract<DraftItem['shape'], { kind: 'text' }>;

function textOf(m: Model, id: Id): TextShape {
  const d = draftOf(m, id);
  if (d.owner.kind !== 'storey' || d.shape.kind !== 'text')
    return fail('invalid', `Položka ${id} není text v půdorysu`);
  return d.shape;
}

/** Výška cíle: účaří jiného textu, nebo vodorovná čára. */
function targetY(m: Model, id: Id, scale: number): number {
  const { shape: s, owner } = draftOf(m, id);
  if (owner.kind !== 'storey') fail('invalid', `Položka ${id} není v půdorysu`);
  if (s.kind === 'text') return textBaseline(textOf(m, id), scale);
  if (s.kind === 'line' && Math.abs(s.a.y - s.b.y) < 0.5) return s.a.y;
  return fail('invalid', 'Účaří jde srovnat k jinému textu nebo k vodorovné čáře');
}

export const draftAlignBaseline = defineCommand<{
  draftIds: Id[];
  toId?: Id;
  y?: number;
  above?: boolean;
  viewId?: Id;
}>({
  name: 'draft.alignBaseline',
  label: 'Srovnat texty účařím',
  description:
    'Posune svisle texty půdorysu draftIds tak, aby jejich účaří (spodek písmen bez dolních tahů) leželo na ' +
    'účaří textu nebo na vodorovné čáře toId, nebo ve výšce y (mm). above = true: text nad čarou s odsazením ' +
    'jako na výkrese. Výška písma je v mm na papíře, proto záleží na měřítku pohledu viewId (chybí = 1:100). ' +
    'Texty různých velikostí se srovnají správně; vodorovná poloha zůstane.',
  group: '2D kresba',
  params: S.object(
    {
      draftIds: { type: 'array', items: S.id, minItems: 1 },
      toId: S.id,
      y: { type: 'number', description: 'výška účaří v půdorysu (mm)' },
      above: { type: 'boolean', description: 'nad čarou s odsazením' },
      viewId: S.id,
    },
    ['draftIds'],
  ),
  run(model, p, ctx) {
    const view = p.viewId === undefined ? null : model.views[p.viewId];
    if (view === undefined) fail('not-found', `Pohled ${p.viewId} neexistuje`);
    const scale = view?.scale ?? 100;
    const line = p.toId
      ? targetY(model, p.toId, scale)
      : (p.y ?? fail('invalid-params', 'Chybí toId nebo y'));
    const m = p.draftIds.reduce((acc, id) => {
      const s = textOf(acc, id);
      const d = line + (p.above ? aboveLineShift(scale, s.height) : 0) - textBaseline(s, scale);
      return id === p.toId || Math.abs(d) < 1e-6
        ? acc
        : moveSelection(acc, { draftIds: [id] }, { x: 0, y: d, z: 0 }, ctx);
    }, model);
    return { model: m };
  },
});
