// Příkaz: kopie skupiny (i vícenásobná, pole) – Propojená sdílí typ, Samostatná dostane nový typ „V1-2“
// (pravidla-interakce: Skupiny prvků 4, 5). Fáze A: posun o vektor; otočení a zrcadlení přes službu K1.
import type { Id } from '../../ids/index.ts';
import { copyGroupContent, shifted } from '../../group/copy.ts';
import type { Group, GroupType } from '../../group/types.ts';
import type { Model } from '../../model/types.ts';
import { MAX_ARRAY_COPIES } from '../edit/copy-array.ts';
import { VECTOR3_SCHEMA } from '../beam/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groupRec, groupTypeOf, nextGroupName, putGroups } from './shared.ts';

interface Params {
  groupId: Id;
  vector: { x: number; y: number; z?: number };
  count?: number;
  mode?: 'spacing' | 'distribute';
  linked?: boolean;
}

export const groupCopy = defineCommand<Params>({
  name: 'group.copy',
  label: 'Kopírovat skupinu',
  description:
    'Zkopíruje skupinu N× (count, výchozí 1) po vektoru {x, y, z?} mm: mode spacing = vektor je rozteč, ' +
    'distribute = vektor k poslední kopii. linked = true (výchozí): Propojená – kopie sdílí typ, změna ' +
    'obsahu jedné instance se přenese do všech; false: Samostatná – nový typ s pořadovým číslem (V1-2…). ' +
    'Vrací id nových skupin.',
  group: 'Skupiny',
  params: S.object(
    {
      groupId: S.id,
      vector: VECTOR3_SCHEMA,
      count: { type: 'integer', minimum: 1, maximum: MAX_ARRAY_COPIES, description: 'počet kopií' },
      mode: S.enumOf(['spacing', 'distribute'], 'spacing = rozteč, distribute = rozdělit vzdálenost'),
      linked: { type: 'boolean', description: 'Propojená (true) / Samostatná (false)' },
    },
    ['groupId', 'vector'],
  ),
  run(model, p, ctx) {
    const src = groupRec(model, p.groupId);
    const count = p.count ?? 1;
    const k = p.mode === 'distribute' ? 1 / count : 1;
    const step = { x: p.vector.x * k, y: p.vector.y * k, z: (p.vector.z ?? 0) * k };
    if (Math.hypot(step.x, step.y, step.z) < 1) fail('invalid', 'Vektor kopie je nulový');
    let m: Model = model;
    const created: Id[] = [];
    for (let i = 1; i <= count; i++) {
      const v = { x: step.x * i, y: step.y * i, z: step.z * i };
      const r = copyGroupContent(m, src.id, v, ctx);
      if (!r.memberIds.length) fail('invalid', 'Skupina nemá prvky, které jde kopírovat');
      const type: GroupType | null =
        p.linked === false
          ? { id: ctx.newId(), name: nextGroupName(r.model, groupTypeOf(model, src).name) }
          : null;
      const g: Group = {
        ...src,
        id: ctx.newId(),
        typeId: type?.id ?? src.typeId,
        placement: shifted(src.placement, v),
        memberIds: r.memberIds,
      };
      m = putGroups(r.model, [g], type ? [type] : []);
      created.push(g.id);
    }
    return { model: m, created };
  },
});
