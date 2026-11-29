// Příkazy: záměna typu instance skupiny a kopie na jiná podlaží (skupiny-rozbor 14, 16; Revit výběr typu
// skupiny v Typu – počátek nového na místě starého; Vložit zarovnaně na vybraná podlaží).
import type { Id } from '../../ids/index.ts';
import { propagate } from '../../group/follow.ts';
import { instancesOf } from '../../group/members.ts';
import { copyGroupToStoreys } from '../../group/storeys.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, IDS } from './shared.ts';

export const groupSetType = defineCommand<{ groupId: Id; typeId: Id }>({
  name: 'group.setType',
  label: 'Zaměnit typ skupiny',
  description:
    'Zamění typ instance skupiny (Revit výběr typu skupiny): obsah instance se nahradí obsahem typu typeId ' +
    'umístěným do počátku této instance (stejné umístění a natočení). Instance je pak propojená s typem typeId.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, typeId: S.id }, ['groupId', 'typeId']),
  run(model, p, ctx) {
    const g = groupRec(model, p.groupId);
    if (g.typeId === p.typeId) return { model };
    const source =
      instancesOf(model, p.typeId).find((x) => x.id !== g.id) ??
      fail('not-found', `Typ skupiny ${p.typeId} neexistuje`);
    const { excluded: _e, ...rest } = g;
    return { model: propagate(model, source, { ...rest, typeId: p.typeId }, ctx) };
  },
});

export const groupCopyToStoreys = defineCommand<{ groupId: Id; storeyIds: Id[] }>({
  name: 'group.copyToStoreys',
  label: 'Kopie skupiny na podlaží',
  description:
    'Zkopíruje instanci skupiny na jiná podlaží (Revit Vložit zarovnaně na vybraná podlaží): stejné místo ' +
    'v půdorysu, výšky vůči podlaží stejné; nové instance jsou propojené (stejný typ). Vrací id nových skupin.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id, storeyIds: IDS }, ['groupId', 'storeyIds']),
  run(model, p, ctx) {
    const r = copyGroupToStoreys(model, p.groupId, p.storeyIds, ctx);
    return { model: r.model, created: r.created };
  },
});
