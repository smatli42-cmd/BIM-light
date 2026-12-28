// Příkazy zábradlí (S3): změna instance (trasa, typ, výška, odsazení, stav) a smazání. Info box a úchopy
// píšou přes railing.update (základ 6).
import type { Id } from '../../ids/index.ts';
import type { Railing, RailingSegment } from '../../railing/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { endShift } from '../../railing/ends.ts';
import { railingGeometry } from '../../railing/geometry.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkHostStorey,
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
    'Změní zábradlí railingId: úseky trasy segments, podlaží (jen volná trasa, jinak podle hostitele), typ, výšku madla (null = podle ČSN 74 3305), ' +
    'odsazení osy od okraje hostitele, spodek volného úseku, stav, přesah madla na začátku / konci ' +
    '(extensionStart / extensionEnd, null = z typu) a prodloužení / zkrácení konců trasy (extendStart / extendEnd).',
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
      extensionStart: p.extensionStart === undefined ? old.extensionStart : p.extensionStart,
      extensionEnd: p.extensionEnd === undefined ? old.extensionEnd : p.extensionEnd,
      extendStart: p.extendStart ?? old.extendStart,
      extendEnd: p.extendEnd ?? old.extendEnd,
    };
    if (p.storeyId && p.storeyId !== old.storeyId) checkHostStorey(model, r);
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

export const railingSetEnd = defineCommand<{ railingId: Id; end: 'start' | 'end'; point: Vec2 }>({
  name: 'railing.setEnd',
  label: 'Konec zábradlí',
  description:
    'Úchop konce zábradlí railingId (Revit tažení konce): bod point v půdorysu určí nový začátek / konec trasy ' +
    '(end). Za koncem trasu prodlouží ve směru krajního úseku (i ve sklonu ramene), před ním ji zkrátí; ' +
    'funguje i u trasy po schodišti a po hraně desky (uloží se extendStart / extendEnd v mm po trase).',
  group: GROUP,
  params: S.object(
    { railingId: S.id, end: S.enumOf(['start', 'end'], 'začátek / konec trasy'), point: S.point },
    ['railingId', 'end', 'point'],
  ),
  run(model, p) {
    const old = railingOf(model, p.railingId);
    const g = railingGeometry(model, old);
    if (typeof g === 'string') fail('invalid', g);
    const d = Math.round(endShift(g.base, p.end, p.point));
    const r: Railing = { ...old, [p.end === 'start' ? 'extendStart' : 'extendEnd']: d };
    checkRailing(model, r);
    return { model: { ...model, railings: { ...model.railings, [r.id]: r } } };
  },
});
