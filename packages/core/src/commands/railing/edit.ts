// Příkazy zábradlí (S3): změna instance (trasa, typ, výška, odsazení, stav) a smazání. Info box a úchopy
// píšou přes railing.update (základ 6).
import type { Id } from '../../ids/index.ts';
import type { Railing, RailingSegment } from '../../railing/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkRailing,
  GROUP,
  RAILING_FIELDS,
  railingOf,
  SEGMENT,
  segmentsFrom,
  type RailingFields,
} from './shared.ts';

interface UpdateParams extends RailingFields {
  railingId: Id;
  storeyId?: Id;
  segments?: RailingSegment[];
}

export const railingUpdate = defineCommand<UpdateParams>({
  name: 'railing.update',
  label: 'Upravit zábradlí',
  description:
    'Změní zábradlí railingId: úseky trasy segments, podlaží, typ, výšku madla (null = podle ČSN 74 3305), ' +
    'odsazení osy od okraje hostitele, spodek volného úseku, stav.',
  group: GROUP,
  params: S.object(
    {
      railingId: S.id,
      storeyId: S.id,
      segments: { type: 'array', items: SEGMENT, minItems: 1 },
      ...RAILING_FIELDS,
    },
    ['railingId'],
  ),
  run(model, p) {
    const old = railingOf(model, p.railingId);
    if (p.typeId && !model.railingTypes?.[p.typeId]) fail('not-found', `Typ zábradlí ${p.typeId} neexistuje`);
    const r: Railing = {
      ...old,
      storeyId: p.storeyId ?? old.storeyId,
      segments: p.segments ? segmentsFrom(p.segments) : old.segments,
      typeId: p.typeId ?? old.typeId,
      offset: p.offset ?? old.offset,
      baseOffset: p.baseOffset ?? old.baseOffset,
      height: p.height === undefined ? old.height : p.height,
      status: p.status ?? old.status,
    };
    checkRailing(model, r);
    return { model: { ...model, railings: { ...model.railings, [r.id]: r } } };
  },
});

export const railingDelete = defineCommand<{ railingIds: Id[] }>({
  name: 'railing.delete',
  label: 'Smazat zábradlí',
  description: 'Smaže zábradlí railingIds (typ zůstane v projektu).',
  group: GROUP,
  params: S.object({ railingIds: { type: 'array', items: S.id, minItems: 1 } }, ['railingIds']),
  run(model, p) {
    p.railingIds.forEach((id) => railingOf(model, id));
    const gone = new Set(p.railingIds);
    const railings = Object.fromEntries(Object.entries(model.railings).filter(([id]) => !gone.has(id)));
    return { model: { ...model, railings } };
  },
});
