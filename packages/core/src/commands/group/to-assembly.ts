// Převést na sestavu (navrh-skupina-sestava 3.2): skupina jen z nábytku zanikne a z jejích kusů vznikne sestava
// se stejným názvem; prvky stojí. Jeden krok Zpět. Propojené instance se převádí každá zvlášť (Rozhodl Code 1:
// sestava nemá propojené kopie – stejné sestavy drží knihovna).
import { wholeKind } from '../../furniture-assembly/whole-kind.ts';
import { groupOf, instancesOf } from '../../group/members.ts';
import type { Id } from '../../ids/index.ts';
import { assemblyCreate } from '../assembly/edit.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, groupTypeOf } from './shared.ts';

export const groupToAssembly = defineCommand<{ groupId: Id }>({
  name: 'group.toAssembly',
  label: 'Převést na sestavu',
  description:
    'Skupinu, jejíž členové jsou jen nábytek (skříně, stoly, volné a pracovní desky), převede na sestavu ' +
    'nábytku se stejným názvem (editor sestavy, společné díly, výkres atypu, knihovna). Skupina zanikne, ' +
    'prvky stojí. Propojená instance se převede sama – propojení zaniká. Vrací id sestavy.',
  group: 'Skupiny',
  params: S.object({ groupId: S.id }, ['groupId']),
  run(model, p, ctx) {
    const g = groupRec(model, p.groupId);
    const name = groupTypeOf(model, g).name;
    if (groupOf(model, g.id))
      fail('invalid', `Skupina „${name}“ je ve skupině – sestava ve skupině zatím nejde`);
    if (g.memberIds.some((id) => model.groups[id]))
      fail('invalid', `Skupina „${name}“ obsahuje vnořenou skupinu – nejdřív ji zruš`);
    const k = wholeKind(model, g.memberIds);
    if (k.kind !== 'assembly') fail('invalid', `Skupinu „${name}“ nejde převést: ${k.reason}`);
    const linked = instancesOf(model, g.typeId).length > 1;
    const groups = Object.fromEntries(Object.entries(model.groups).filter(([id]) => id !== g.id));
    const groupTypes = linked
      ? model.groupTypes
      : Object.fromEntries(Object.entries(model.groupTypes).filter(([id]) => id !== g.typeId));
    const r = assemblyCreate.run(
      { ...model, groups, groupTypes },
      { memberIds: [...k.memberIds], name },
      ctx,
    );
    const notes = linked
      ? ['Propojení skupiny zaniká – stejné sestavy drž přes knihovnu (Aktualizovat).']
      : undefined;
    return { ...r, ...(notes ? { notes } : {}) };
  },
});
